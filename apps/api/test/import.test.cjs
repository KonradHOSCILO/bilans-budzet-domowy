const test = require("node:test");
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const { BadRequestException } = require("@nestjs/common");
const { parseBankFile, readMbankAmount } = require("../dist/import-parser.js");
const { AppService } = require("../dist/app.service.js");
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

test("dwa identyczne zakupy w jednym pliku pozostają, kolejny wyciąg ich nie powiela", async () => {
  const saved = [];
  const database = {
    account: { findFirst: async () => ({ id: "konto" }) },
    category: { findMany: async () => categories },
    importJob: { findUnique: async () => null, create: async () => ({ id: "job" }), update: async () => {} },
    importRow: { create: async () => ({ id: "row" }), update: async () => {} },
    transaction: {
      findMany: async () => saved.slice(),
      create: async ({ data }) => saved.push({ ...data, id: String(saved.length) }),
    },
    $transaction: async (run) => run(database),
  };
  const service = new AppService(database);
  service.ensureUser = async () => ({ id: "test" });
  const { rows } = await parseBankFile("demo.csv", demo);
  const dto = { accountId: "konto", rows: rows.slice(3, 5), fileHash: "1" };
  assert.equal((await service.commitImport({}, dto)).imported, 2);
  assert.notEqual(saved[0].fingerprint, saved[1].fingerprint);
  const next = await service.commitImport({}, { ...dto, fileHash: "2", rows: rows.slice(3, 6) });
  assert.equal(next.duplicates, 2);
  assert.equal(next.imported, 1);
  assert.equal(saved.length, 3);
});
