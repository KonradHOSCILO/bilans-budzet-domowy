const assert = require("node:assert/strict");
const { createMockUserToken } = require("@firebase/util");
const { randomUUID } = require("node:crypto");
const { readFileSync } = require("node:fs");
process.env.FIREBASE_PROJECT_ID = "demo-bilans";
process.env.FIRESTORE_EMULATOR_HOST = "127.0.0.1:18686";
const { AppService } = require("../apps/api/dist/app.service");
const { FirestoreService } = require("../apps/api/dist/firestore.service");
function session(verified = true) {
  const uid = randomUUID(),
    email = "test@example.invalid";
  const claims = { email, email_verified: verified, sub: uid };
  return { uid, email, idToken: createMockUserToken(claims, "demo-bilans") };
}
async function run() {
  const store = new FirestoreService();
  const app = new AppService(store);
  const u = session(),
    other = session();
  const doc = await app.ensureUser(u);
  assert.equal(doc.id, u.uid);
  await assert.rejects(app.ensureUser(session(false)), /Brak dostępu/);
  await assert.rejects(store.forUser({ ...other, uid: u.uid }).get(""), /Brak dostępu/);
  const acct = await app.createAccount(u, { name: "Test", type: "BANK", openingBalance: "0" });
  const accountId = acct.id;
  const cat = (await app.listCategories(u)).find((c) => c.name === "Żywność");
  const data = await app.previewImport(
    u,
    "demo.csv",
    readFileSync("examples/mbank-demo.csv").toString("base64"),
  );
  const dto = { ...data, accountId };
  const results = await Promise.all([app.commitImport(u, dto), app.commitImport(u, dto)]);
  assert.equal(results[0].imported + results[1].imported, 21);
  const page = await app.listTransactions(u, "2");
  assert.equal(page.items.length, 1);
  const first = page.items[0];
  const corrected = await app.updateTransaction(u, first.id, {
    direction: first.amount > 0 ? "INCOME" : "EXPENSE",
    date: first.transactionDate,
    amount: String(Math.abs(first.amount)),
    accountId,
    description: "Korekta",
    categoryId: first.categoryId,
  });
  assert.equal(corrected.originalDescription, "Korekta");
  assert.equal((await app.dashboard(u)).balance, 2979.1);
  const plan = await app.upsertBudget(u, { month: "2026-12", categoryId: cat.id, plannedAmount: "200" });
  assert.equal((await app.getBudget(u, "2026-12")).rows[0].difference, -3.5);
  await app.deleteBudget(u, plan.id);
  const entry = await app.createTransaction(u, {
    accountId,
    date: "2026-12-30",
    direction: "EXPENSE",
    amount: "4.55",
    description: "A",
  });
  await app.deleteTransaction(u, entry.id);
  await app.createTransaction(u, {
    accountId,
    date: "2026-09-01",
    direction: "EXPENSE",
    amount: "4.55",
    description: "Bilet",
  });
  const results2 = await Promise.all([app.dashboard(u), app.listTransactions(u), app.listAccounts(u)]);
  assert.equal(results2[0].balance, results2[2][0].currentBalance);
  assert.equal(results2[0].balance, 2974.55);
  assert.equal(results2[1].total, 22);
  const n = await app.listTransactions(u);
  assert.equal(n.total, results2[1].total);
  assert.equal((await app.listTransactions(other)).total, 0);
  await assert.rejects(store.forUser({ ...other, uid: u.uid }).transactions(), /Brak dostępu/);
  await assert.rejects(
    store.forUser({ ...other, uid: u.uid }).commit([{ path: "months/2026-05", data: { limits: [] } }]),
    /Brak dostępu/,
  );
  const large = {
    ...dto,
    fileHash: "b".repeat(64),
    rows: Array.from({ length: 500 }, (_, i) => ({
      amount: "-1.10",
      date: "2026-08-03",
      description: "Bilet " + i,
    })),
  };
  assert.equal((await app.commitImport(u, large)).imported, 500);
  console.log(
    "OK. Izolacja użytkowników, reguły, 21+500 operacji, korekta, budżet, ręczny wpis, równoległy zapis i historia.",
  );
}
run().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
