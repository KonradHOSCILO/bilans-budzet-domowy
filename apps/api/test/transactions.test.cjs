const test = require("node:test");
const assert = require("node:assert/strict");
const { BadRequestException, NotFoundException } = require("@nestjs/common");
const { Prisma } = require("@prisma/client");
const { AppService } = require("../dist/app.service.js");

function serviceWith(prisma) {
  const service = new AppService(prisma);
  service.ensureUser = async () => ({ id: "user-1" });
  return service;
}

test("dodanie wydatku tworzy jeden wpis z podaną datą i ujemną kwotą", async () => {
  const writes = [];
  const service = serviceWith({
    account: { findFirst: async () => ({ id: "a1", currency: "PLN" }) },
    transaction: {
      create: async ({ data }) => {
        writes.push(data);
        return { ...data, id: "t1", createdAt: new Date() };
      },
    },
  });
  const result = await service.createTransaction({}, {
    accountId: "a1",
    direction: "EXPENSE",
    amount: "12.35",
    date: "2026-01-31",
    description: "Bilet",
  });
  assert.equal(writes.length, 1);
  assert.equal(result.source, "MANUAL");
  assert.equal(result.amount, -12.35);
  assert.equal(result.transactionDate.toISOString().slice(0, 10), "2026-01-31");
});

test("historia stronicuje wyłącznie transakcje użytkownika", async () => {
  let query;
  const service = serviceWith({
    transaction: {
      count: async ({ where }) => {
        assert.equal(where.account.userId, "user-1");
        return 45;
      },
      findMany: async (options) => {
        query = options;
        return [];
      },
    },
  });
  const result = await service.listTransactions({}, "2");
  assert.deepEqual(
    { page: result.page, total: result.total, totalPages: result.totalPages },
    { page: 2, total: 45, totalPages: 3 },
  );
  assert.equal(query.skip, 20);
  assert.equal(query.take, 20);
  assert.equal(query.where.account.userId, "user-1");
});

test("nie pozwala edytować transakcji innego użytkownika", async () => {
  let updated = false;
  const service = serviceWith({
    transaction: {
      findFirst: async ({ where }) => {
        assert.equal(where.account.userId, "user-1");
        return null;
      },
      update: async () => {
        updated = true;
      },
    },
  });
  await assert.rejects(service.updateTransaction({}, "foreign", {}), NotFoundException);
  assert.equal(updated, false);
});

test("importowana transakcja zachowuje kwotę potrzebną do wykrywania duplikatów", async () => {
  let updated = false;
  const service = serviceWith({
    transaction: {
      findFirst: async () => ({
        id: "t1",
        source: "IMPORT",
        accountId: "a1",
        amount: new Prisma.Decimal("10"),
        transactionDate: new Date("2026-11-11T00:00:00Z"),
      }),
      update: async () => {
        updated = true;
      },
    },
    account: { findFirst: async () => ({ id: "a1", currency: "PLN" }) },
  });
  const dto = {
    accountId: "a1",
    direction: "EXPENSE",
    amount: "11.00",
    date: "2026-11-11",
    description: "Zakup",
  };
  await assert.rejects(service.updateTransaction({}, "t1", dto), BadRequestException);
  assert.equal(updated, false);
});

test("edycja ręcznej transakcji zapisuje nowe pola bez zmiany jej źródła", async () => {
  let saved;
  const service = serviceWith({
    transaction: {
      findFirst: async () => ({ id: "t1", source: "MANUAL" }),
      update: async (options) => {
        saved = options;
        return {
          ...options.data,
          amount: options.data.amount,
          source: "MANUAL",
          createdAt: new Date("2026-11-11T10:00:00Z"),
        };
      },
    },
    account: { findFirst: async () => ({ id: "a1", currency: "PLN" }) },
  });
  const dto = {
    accountId: "a1",
    direction: "EXPENSE",
    amount: "14.50",
    date: "2026-11-10",
    description: "Nowa nazwa",
    note: "Notatka",
  };
  const result = await service.updateTransaction({}, "t1", dto);
  assert.equal(saved.data.amount.toString(), "-14.5");
  assert.equal(saved.data.originalDescription, "Nowa nazwa");
  assert.equal(saved.data.categoryEdited, true);
  assert.equal(result.source, "MANUAL");
});

test("eksport CSV obejmuje dane użytkownika i neutralizuje formuły arkusza", async () => {
  let where;
  const service = serviceWith({
    transaction: {
      findMany: async (options) => {
        where = options.where;
        return [
          {
            transactionDate: new Date("2026-11-11T00:00:00Z"),
            createdAt: new Date("2026-11-11T10:00:00Z"),
            source: "MANUAL",
            account: { name: "Rachunek" },
            amount: new Prisma.Decimal("-12.50"),
            currency: "PLN",
            originalDescription: "=2+2",
            category: null,
            note: "@SUM(1)",
          },
        ];
      },
    },
  });
  const csv = await service.exportTransactions({});
  assert.equal(where.account.userId, "user-1");
  assert.ok(csv.startsWith("\uFEFF"));
  assert.match(csv, /"'=2\+2"/u);
  assert.match(csv, /"'@SUM\(1\)"/u);
  assert.match(csv, /"-12,50"/u);
});
