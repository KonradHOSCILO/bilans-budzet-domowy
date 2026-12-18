const test = require("node:test");
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const { BadRequestException } = require("@nestjs/common");
const { parseBankFile, readMbankAmount } = require("../dist/import-parser.js");

const { categoryGroups, suggestedCategory } = require("../dist/categories.js");

const demo = readFileSync(join(__dirname, "../../../examples/mbank-demo.csv"));

test("mBank PDF rozpoznaje walutę w osobnym wierszu i odrzuca brakującą kwotę", () => {
  assert.equal(readMbankAmount(["-12 345,67", "PLN"]), "-12345.67");
  assert.equal(readMbankAmount(["34,90 PLN"]), "34.90");
  assert.throws(() => readMbankAmount(["PLN"]), BadRequestException);
});

const categories = categoryGroups.flatMap((group) =>
  group.children.map((name) => ({ id: name, name, parentId: group.name })),
);

test("mBank odczytuje 21 operacji i podpowiada kategorie z polskimi znakami", async () => {
  const { rows, sourceBank } = await parseBankFile("demo.csv", demo);
  assert.equal(sourceBank, "MBANK");
  assert.equal(rows.length, 21);
  assert.equal(rows[0].amount, "5800.00");
  assert.equal(suggestedCategory(rows[0], categories), "Pensja");
  assert.equal(suggestedCategory(rows[2], categories), "Spożywcze");
  assert.equal(suggestedCategory(rows[11], categories), "Inne kategorie");
  assert.equal(suggestedCategory(rows.at(-1), categories), "Inne przychody");
});

test("Erste rozpoznaje kontrahenta i nie zmienia formatu przez mBank w tytule", async () => {
  const csv = '02-12-2026,03-12-2026,"Karta, mBank",Żabka,PLN,"-11,39",PLN,ID1';
  const { sourceBank, rows } = await parseBankFile("wyciag.csv", Buffer.from(csv));
  assert.equal(sourceBank, "ERSTE");
  assert.equal(rows[0].amount, "-11.39");
  assert.equal(rows[0].bookingDate, "2026-12-03");
  assert.equal(suggestedCategory(rows[0], categories), "Spożywcze");
});

test("eksport HTML mBanku zachowuje opis i kwotę z tabeli", async () => {
  const html =
    "<table><tr><th>Data operacji</th><th>Kategoria</th></tr>" +
    "<tr><td>2026-12-02</td><td>Basen</td><td>Demo</td><td>Sport</td><td>-24,00 PLN</td></tr></table>";
  const { rows, sourceBank } = await parseBankFile("demo.html", Buffer.from(html));
  assert.equal(sourceBank, "MBANK");
  assert.equal(rows[0].description, "Basen");
  assert.equal(rows[0].amount, "-24.00");
});

test("wadliwa data, kwota albo cudzysłów w CSV powoduje błąd walidacji", async () => {
  const header = "#Data operacji;#Opis operacji;#Rachunek;#Kategoria;#Kwota\n";
  for (const row of ["2026-13-01;Test;;;1", "2026-12-01;Test;;", '2026-12-01;"Test;;;1']) {
    await assert.rejects(parseBankFile("demo.csv", Buffer.from(header + row)), BadRequestException);
  }
});

test("import Erste zatrzymuje się przed zapisem niepełnego wyciągu lub obcej waluty", async () => {
  const valid = '02-12-2026,03-12-2026,Karta,Sklep,PLN,"-11,39",PLN,ID1';
  const truncated = "04-12-2026,05-12-2026,Karta";
  await assert.rejects(parseBankFile("test.csv", Buffer.from(valid + "\n" + truncated)), /Niepełny/);
  await assert.rejects(parseBankFile("test.csv", Buffer.from(valid.replaceAll("PLN", "EUR"))), /PLN/);
  await assert.rejects(parseBankFile("test.csv", Buffer.from(valid.replace("-11,39", "0,00"))), /kwota/);
});

test("uszkodzony PDF zgłasza zrozumiały błąd zamiast błędu serwera", async () => {
  await assert.rejects(parseBankFile("test.pdf", Buffer.from("pusty plik")), /Nie można odczytać PDF/);
});
