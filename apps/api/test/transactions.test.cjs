const test = require("node:test");
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const { randomUUID } = require("node:crypto");
const { AppService } = require("../dist/app.service");
const { VersionConflict, FirestoreService } = require("../dist/firestore.service");
const { cents, localDate } = require("../dist/finance");

const demo = readFileSync(join(__dirname, "../../../examples/mbank-demo.csv")).toString("base64");
const identity = (id = randomUUID()) => ({
  uid: id,
  name: "Anna Testowa",
  email: "test@example.invalid",
  email_verified: true,
});
const manual = (accountId, amount = "13.15") => ({
  accountId,
  amount,
  description: "Test",
  direction: "EXPENSE",
  date: "2026-12-01",
});

// Zamiennik pamięci do testów bez sieci, z kontrolą wersji tak jak przy zapisie w Firestore.
class Memory {
  docs = new Map();
  forUser({ uid }) {
    const key = (path) => uid + "/" + path;
    return {
      get: async (path) => structuredClone(this.docs.get(key(path)) || null),
      transactions: async ({ from, until, limit, offset = 0 } = {}) =>
        Array.from(this.docs)
          .filter(([k]) => k.startsWith(key("transactions/")))
          .map(([, row]) => structuredClone(row.value))
          .filter((t) => (!from || t.sortKey >= from) && (!until || t.sortKey < until))
          .sort((a, b) => b.sortKey.localeCompare(a.sortKey))
          .slice(offset, limit == null ? undefined : offset + limit),
      commit: async (changes) => {
        for (const c of changes)
          if (this.docs.get(key(c.path))?.version !== c.version) throw new VersionConflict();
        for (const c of changes) {
          if (c.data) this.docs.set(key(c.path), { version: randomUUID(), value: structuredClone(c.data) });
          else this.docs.delete(key(c.path));
        }
      },
    };
  }
}

async function setup(store = new Memory(), user = identity()) {
  const app = new AppService(store);
  const a = await app.createAccount(user, { name: "Test", type: "BANK", openingBalance: "0" });
  return { app, user, id: a.id, store };
}

test("profil, domyślne kategorie i odrębne konta", async () => {
  const { app, user, id } = await setup();
  const other = identity();
  assert.equal((await app.listAccounts(other)).length, 0);
  await assert.rejects(app.createTransaction(other, manual(id)), /rachunku/);
  const profile = await app.updateProfile(user, { firstName: "Ala", lastName: "Test" });
  assert.equal(profile.firstName, "Ala");
  assert.equal((await app.ensureUser(user)).firstName, "Ala");
  const groups = await app.listCategories(user);
  await assert.rejects(app.deleteCategory(user, groups[0].id), /bazowej/);
  const c = await app.createCategory(user, { name: "Moja kategoria", color: "#123456" });
  await app.deleteCategory(user, c.id);
  assert.equal((await app.listCategories(user)).length, groups.length);
});

test("dwa identyczne zakupy pozostają, a ponowne importy nie tworzą kopii", async () => {
  const { app, user, id } = await setup();
  const data = await app.previewImport(user, "demo.csv", demo);
  const original = { ...data, accountId: id };
  assert.equal((await app.listTransactions(user)).total, 0);
  assert.equal((await app.commitImport(user, original)).imported, 21);
  assert.equal((await app.commitImport(user, original)).alreadyImported, true);
  const overlap = await app.commitImport(user, {
    ...original,
    fileHash: "2".repeat(64),
    rows: data.rows.slice(3, 5),
  });
  assert.equal(overlap.duplicates, 2);
  assert.equal((await app.listTransactions(user, "2")).items.length, 1);
  assert.equal((await app.listTransactions(user, "1")).items.length, 20);
  assert.equal((await app.dashboard(user)).balance, 2979.1);
});

test("budżet grupy i podkategorii, aktualizacja oraz usunięcie limitu", async () => {
  const { app, user, id } = await setup();
  await app.commitImport(user, { ...(await app.previewImport(user, "demo.csv", demo)), accountId: id });
  const categories = await app.listCategories(user);
  const limit = {
    month: "2026-12",
    categoryId: categories.find((c) => c.name === "Żywność").id,
    plannedAmount: "200",
  };
  const first = await app.upsertBudget(user, limit);
  const budget = await app.getBudget(user, limit.month);
  assert.equal(budget.rows[0].actual, 203.5);
  assert.equal(budget.rows[0].difference, -3.5);
  await app.upsertBudget(user, { ...limit, plannedAmount: "210" });
  await app.upsertBudget(user, { ...limit, categoryId: categories.find((c) => c.name === "Spożywcze").id });
  assert.equal((await app.getBudget(user, limit.month)).budgetedExpenses, 203.5);
  await app.deleteBudget(user, first.id);
  assert.equal((await app.getBudget(user, limit.month)).rows.length, 1);
});

test("edycja i usunięcie wpisu ręcznego przelicza saldo i chroni właściciela", async () => {
  const { app, user, id } = await setup();
  const t = await app.createTransaction(user, manual(id));
  await assert.rejects(app.updateTransaction(identity(), t.id, manual(id)), /transakcji/);
  await assert.rejects(app.deleteTransaction(identity(), t.id), /transakcji/);
  const result = await app.updateTransaction(user, t.id, manual(id, "25.39"));
  assert.equal(result.source, "MANUAL");
  assert.equal((await app.listAccounts(user))[0].currentBalance, -25.39);
  await app.deleteTransaction(user, t.id);
  assert.equal((await app.dashboard(user)).balance, 0);
});

test("po imporcie blokuje zmianę kwoty, daty i usunięcie, zachowuje poprawkę nazwy", async () => {
  const { app, user, id } = await setup();
  const data = await app.previewImport(user, "demo.csv", demo);
  await app.commitImport(user, { ...data, rows: data.rows.slice(1, 2), accountId: id });
  const row = (await app.listTransactions(user)).items[0];
  assert.equal(row.addedTime, null);
  await assert.rejects(app.updateTransaction(user, row.id, manual(id)), /kwoty/);
  await assert.rejects(app.deleteTransaction(user, row.id), /transakcji/);
  const updated = await app.updateTransaction(user, row.id, manual(id, "1800.00"));
  assert.equal(updated.originalDescription, "Test");
  assert.equal(updated.source, "IMPORT");
});

test("eksport chroni pola tekstowe przed formułami arkusza", async () => {
  const { app, user, id } = await setup();
  await app.createTransaction(user, { ...manual(id), description: "=2+2", note: "@SUM(1)" });
  const text = await app.exportTransactions(user);
  assert.ok(text.startsWith("\uFEFF"));
  assert.ok(text.includes("'=2+2") && text.includes("'@SUM(1)") && text.includes("-13,15"));
  assert.ok(!(await app.exportTransactions(identity())).includes("=2+2"));
});

test("data warszawska i dokładne kwoty w groszach", () => {
  assert.equal(localDate(new Date("2026-11-30T23:15:00Z")), "2026-12-01");
  assert.equal(cents("0.29") + cents("0.01"), 30);
});

test("zapis tworzy jeden wpis, a odczyty i eksport pozostawiają saldo i historię bez zmian", async () => {
  const { app, user, id, store } = await setup();
  const entry = await app.createTransaction(user, { ...manual(id), date: "2020-01-31" });
  assert.equal(entry.amount, -13.15);
  assert.equal(entry.source, "MANUAL");
  assert.equal(entry.transactionDate, "2020-01-31");
  const saved = structuredClone(store.docs);
  const [accounts, dashboard, history] = await Promise.all([
    app.listAccounts(user),
    app.dashboard(user),
    app.listTransactions(user),
    app.getBudget(user, "2020-01"),
    app.exportTransactions(user),
  ]);
  assert.equal(accounts[0].currentBalance, -13.15);
  assert.equal(dashboard.balance, -13.15);
  assert.equal(history.total, 1);
  assert.equal(history.items[0].id, entry.id);
  assert.deepEqual(store.docs, saved);
});

test("Erste bez kategorii banku, cztery operacje i saldo 3100 zł", async () => {
  const { app, user, id } = await setup();
  const file = readFileSync(join(__dirname, "../../../examples/erste-demo.csv"));
  const data = await app.previewImport(user, "erste-demo.csv", file.toString("base64"));
  assert.equal(data.sourceBank, "ERSTE");
  const categories = await app.listCategories(user);
  assert.deepEqual(
    data.rows.map((row) => categories.find((category) => category.id === row.categoryId)?.name),
    ["Pensja", "Spożywcze", "Subskrypcje", "Inne kategorie"],
  );
  const result = await app.commitImport(user, { ...data, accountId: id });
  assert.equal(result.imported, 4);
  assert.equal((await app.dashboard(user)).balance, 3100);
});

test("mBank rozpoznaje ten sam zakup w CSV i HTML w obu kolejnościach", async () => {
  const csv = "#Data operacji;#Opis operacji;#Rachunek;#Kategoria;#Kwota\n" +
    '2026-12-01;"Sklep\nSport";Test;Sport;-24,00 PLN';
  const html = "<table><tr><th>Data operacji</th><th>Kategoria</th></tr>" +
    "<tr><td>2026-12-01</td><td>Sklep<br/>Sport</td><td>Test</td><td>Sport</td><td>-24,00 PLN</td></tr></table>";
  for (const files of [[["csv", csv], ["html", html]], [["html", html], ["csv", csv]]]) {
    const { app, user, id } = await setup();
    const counts = [];
    for (const [format, text] of files) {
      const data = await app.previewImport(user, "test." + format, Buffer.from(text).toString("base64"));
      if (format === "html") assert.equal(data.rows[0].description, "Sklep Sport");
      counts.push((await app.commitImport(user, { ...data, accountId: id })).imported);
    }
    assert.deepEqual(counts, [1, 0]);
    assert.equal((await app.dashboard(user)).balance, -24);
  }
});

test("podobne tytuły i identyczna kwota nie wystarczą do pominięcia drugiego zakupu", async () => {
  const { app, user, id } = await setup();
  const preview = await app.previewImport(user, "test.csv", demo);
  const save = (hash, description) => app.commitImport(user, {
    ...preview, accountId: id, fileHash: hash.repeat(64),
    rows: [{ date: "2026-12-02", amount: "-15.00", description }],
  });
  const title = "Płatność kartą w sklepie w Warszawie numer ";
  assert.equal((await save("1", title + "15")).imported, 1);
  assert.equal((await save("2", title + "16")).imported, 1);
  assert.equal((await save("3", title.replace("w sklepie", "wsklepie") + "16")).duplicates, 1);
  assert.equal((await app.dashboard(user)).balance, -30);
});

test("edycja notatki zachowuje usuniętą kategorię, która jest niedostępna dla nowych wpisów", async () => {
  const { app, user, id } = await setup();
  const category = await app.createCategory(user, { name: "Kursy", color: "#123456" });
  const data = { ...manual(id), categoryId: category.id };
  const entry = await app.createTransaction(user, data);
  await app.deleteCategory(user, category.id);
  const changed = await app.updateTransaction(user, entry.id, { ...data, note: "Opłacono" });
  assert.equal(changed.category.name, "Kursy");
  await assert.rejects(app.createTransaction(user, data), /kategorii/);
  const cleared = await app.updateTransaction(user, entry.id, manual(id));
  assert.equal(cleared.category, null);
});

test("limit uwzględnia ostatni grosz i odróżnia pełne wykorzystanie od przekroczenia", async () => {
  const { app, user, id } = await setup();
  const categoryId = (await app.listCategories(user))[0].id;
  const month = "2026-12";
  await app.upsertBudget(user, { month, categoryId, plannedAmount: "100" });
  for (const [amount, expected] of [["99.99", "W limicie"], ["0.01", "Wykorzystany"], ["0.01", "Przekroczony"]]) {
    await app.createTransaction(user, { ...manual(id, amount), categoryId });
    assert.equal((await app.getBudget(user, month)).rows[0].status, expected);
  }
});

test("API odrzuca same spacje w danych profilu, nazwie rachunku, kategorii i operacji", async () => {
  const { ValidationPipe } = require("@nestjs/common");
  const { CreateAccountDto, CreateCategoryDto, CreateTransactionDto, UpdateProfileDto } = require("../dist/dto");
  const pipe = new ValidationPipe({ whitelist: true, transform: true, forbidNonWhitelisted: true });
  for (const [metatype, body] of [
    [CreateAccountDto, { name: "   ", type: "BANK", openingBalance: "0" }],
    [CreateCategoryDto, { name: "  ", color: "#123456" }],
    [CreateTransactionDto, { ...manual(randomUUID()), description: "  " }],
    [UpdateProfileDto, { firstName: "  ", lastName: "Test" }],
  ]) {
    await assert.rejects(pipe.transform(body, { type: "body", metatype }), (err) =>
      err.getStatus() === 400 && err.getResponse().message.some((msg) => msg.startsWith("Wpisz ")));
  }
});

test("import bez wskazanej kategorii rozróżnia wpływ i wydatek", async () => {
  const { app, user, id } = await setup();
  const preview = await app.previewImport(user, "test.csv", demo);
  const rows = ["10.00", "-10.00"].map((amount) => ({
    date: "2026-12-01", amount, description: "Test bez kategorii",
  }));
  await app.commitImport(user, { ...preview, rows, accountId: id });
  const data = await app.listTransactions(user);
  assert.equal(data.items.find((row) => row.amount > 0).category.name, "Inne przychody");
  assert.equal(data.items.find((row) => row.amount < 0).category.name, "Inne kategorie");
});

module.exports = { setup, manual, demo, identity };
