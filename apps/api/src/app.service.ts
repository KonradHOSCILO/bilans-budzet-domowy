import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from "@nestjs/common";
import { Prisma, User } from "@prisma/client";
import { createHash, randomUUID, timingSafeEqual } from "node:crypto";
import { DecodedIdToken } from "firebase-admin/auth";
import { PrismaService } from "./prisma.service";
import {
  CreateAccountDto,
  CreateCategoryDto,
  CreateTransactionDto,
  CommitImportDto,
  UpdateProfileDto,
  UpdateRecurringTransactionDto,
  UpdateTransactionDto,
  UpsertBudgetDto,
} from "./dto";
import { parseBankFile } from "./import-parser";
import { categoryGroups, suggestedCategory } from "./categories";

// Zachowujemy normalizację używaną w odciskach wcześniejszych importów.
function normalize(value: string) {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/gu, "")
    .replace(/[^a-z0-9]+/gu, " ")
    .trim();
}
function namesFromToken(token: DecodedIdToken) {
  const parts = typeof token.name === "string" ? token.name.trim().split(/\s+/u) : [];
  return { firstName: parts.shift() || "Użytkownik", lastName: parts.join(" ") };
}

function money(value: Prisma.Decimal | null | undefined) {
  return Number(value?.toString() ?? 0);
}

function dateOnly(value: string) {
  const parsed = new Date(`${value}T00:00:00.000Z`);
  if (
    !/^\d{4}-\d{2}-\d{2}$/u.test(value) ||
    Number.isNaN(parsed.getTime()) ||
    parsed.toISOString().slice(0, 10) !== value
  ) {
    throw new BadRequestException("Nieprawidłowa data transakcji.");
  }
  return parsed;
}

function csvCell(value: string, protectFormula = true) {
  const safe = protectFormula && /^[\s\u0000-\u001f]*[=+\-@]/u.test(value) ? `'${value}` : value;
  return `"${safe.replace(/"/gu, '""')}"`;
}

function monthStart(value: string) {
  if (!/^\d{4}-\d{2}$/u.test(value)) throw new BadRequestException("Nieprawidłowy miesiąc.");
  const [year, month] = value.split("-").map(Number);
  if (month < 1 || month > 12) throw new BadRequestException("Nieprawidłowy miesiąc.");
  return new Date(Date.UTC(year, month - 1, 1));
}

function nextMonthStart(value: Date) {
  return new Date(Date.UTC(value.getUTCFullYear(), value.getUTCMonth() + 1, 1));
}

function nextMonthlyDate(value: Date, dayOfMonth: number) {
  const year = value.getUTCFullYear();
  const month = value.getUTCMonth() + 1;
  const lastDay = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  return new Date(Date.UTC(year, month, Math.min(dayOfMonth, lastDay)));
}

function transactionFingerprint(parts: Array<string | number>) {
  return createHash("sha256")
    .update(`${parts.join(":")}:${randomUUID()}`)
    .digest("hex");
}

@Injectable()
export class AppService {
  constructor(private readonly prisma: PrismaService) {}

  private async seedCategories(userId: string) {
    const hasChildren = await this.prisma.category.count({ where: { userId, parentId: { not: null } } });
    for (const group of hasChildren > 0 ? categoryGroups.slice(-1) : categoryGroups) {
      let parent = await this.prisma.category.findFirst({ where: { userId, name: group.name } });
      parent ??= await this.prisma.category.create({
        data: { userId, name: group.name, color: group.color, isSystem: true },
      });
      await this.prisma.category.createMany({
        data: group.children.map((name) => ({
          userId,
          parentId: parent.id,
          name,
          color: group.color,
          isSystem: true,
        })),
        skipDuplicates: true,
      });
    }
  }

  async ensureUser(token: DecodedIdToken): Promise<User> {
    const email = token.email;
    if (!email) throw new BadRequestException("Konto nie ma adresu e-mail.");
    const user = await this.prisma.user.upsert({
      where: { firebaseUid: token.uid },
      create: { firebaseUid: token.uid, email, emailVerifiedAt: new Date(), ...namesFromToken(token) },
      update: { email, emailVerifiedAt: new Date() },
    });
    await this.seedCategories(user.id);
    return user;
  }

  async updateProfile(token: DecodedIdToken, dto: UpdateProfileDto) {
    const user = await this.ensureUser(token);
    return this.prisma.user.update({
      where: { id: user.id },
      data: { firstName: dto.firstName.trim(), lastName: dto.lastName.trim() },
    });
  }

  async listAccounts(token: DecodedIdToken) {
    const user = await this.ensureUser(token);
    const accounts = await this.prisma.account.findMany({
      where: { userId: user.id, archivedAt: null },
      orderBy: { createdAt: "asc" },
    });
    return Promise.all(
      accounts.map(async (account) => {
        const total = await this.prisma.transaction.aggregate({
          where: { accountId: account.id },
          _sum: { amount: true },
        });
        return {
          ...account,
          openingBalance: money(account.openingBalance),
          currentBalance: money(account.openingBalance) + money(total._sum.amount),
        };
      }),
    );
  }

  async createAccount(token: DecodedIdToken, dto: CreateAccountDto) {
    const user = await this.ensureUser(token);
    return this.prisma.account.create({
      data: {
        userId: user.id,
        name: dto.name.trim(),
        type: dto.type,
        institution: dto.institution?.trim() || null,
        openingBalance: new Prisma.Decimal(dto.openingBalance),
        currency: "PLN",
      },
    });
  }

  async listCategories(token: DecodedIdToken) {
    const user = await this.ensureUser(token);
    return this.prisma.category.findMany({
      where: { userId: user.id, archivedAt: null },
      include: { parent: true },
      orderBy: [{ parentId: "asc" }, { name: "asc" }],
    });
  }

  async createCategory(token: DecodedIdToken, dto: CreateCategoryDto) {
    const user = await this.ensureUser(token);
    if (dto.parentId) {
      const parent = await this.prisma.category.findFirst({
        where: { id: dto.parentId, userId: user.id, archivedAt: null, parentId: null },
      });
      if (!parent) throw new NotFoundException("Nie znaleziono grupy kategorii.");
    }
    return this.prisma.category.create({
      data: { userId: user.id, name: dto.name.trim(), color: dto.color, parentId: dto.parentId || null },
      include: { parent: true },
    });
  }

  async deleteCategory(token: DecodedIdToken, id: string) {
    const user = await this.ensureUser(token);
    const category = await this.prisma.category.findFirst({
      where: { id, userId: user.id, archivedAt: null },
    });
    if (!category) throw new NotFoundException("Nie znaleziono kategorii.");
    if (category.isSystem) throw new ForbiddenException("Kategorii bazowej nie można usunąć.");
    const children = await this.prisma.category.count({ where: { parentId: id, archivedAt: null } });
    if (children) throw new BadRequestException("Najpierw usuń podkategorie tej grupy.");
    await this.prisma.category.update({ where: { id }, data: { archivedAt: new Date() } });
    return { deleted: true };
  }

  async previewImport(token: DecodedIdToken, fileName: string, contentBase64: string) {
    const user = await this.ensureUser(token);
    if (!/^[A-Za-z0-9+/=]+$/u.test(contentBase64) || contentBase64.length > 4_100_000)
      throw new BadRequestException("Nieprawidłowy plik.");
    const buffer = Buffer.from(contentBase64, "base64");
    const parsed = await parseBankFile(fileName, buffer);
    const categories = await this.prisma.category.findMany({
      where: { userId: user.id, archivedAt: null },
      select: { id: true, name: true, parentId: true },
    });
    return {
      ...parsed,
      fileName,
      fileHash: createHash("sha256").update(buffer).digest("hex"),
      rows: parsed.rows.map((row) => ({ ...row, categoryId: suggestedCategory(row, categories) })),
    };
  }

  async commitImport(token: DecodedIdToken, dto: CommitImportDto) {
    const user = await this.ensureUser(token);
    const account = await this.prisma.account.findFirst({
      where: { id: dto.accountId, userId: user.id, archivedAt: null },
    });
    if (!account) throw new NotFoundException("Nie znaleziono rachunku.");
    if (!dto.rows.length) throw new BadRequestException("Lista operacji jest pusta.");
    const categories = await this.prisma.category.findMany({
      where: { userId: user.id, archivedAt: null },
      select: { id: true, name: true },
    });
    const allowed = new Set(categories.map((category) => category.id));
    const fallback = categories.find((category) => category.name === "Inne kategorie")?.id;
    if (!fallback || dto.rows.some((row) => row.categoryId && !allowed.has(row.categoryId)))
      throw new BadRequestException("Nieprawidłowa kategoria w imporcie.");
    const existing = await this.prisma.importJob.findUnique({
      where: { accountId_fileHash: { accountId: account.id, fileHash: dto.fileHash } },
    });
    if (existing?.status === "COMMITTED")
      return { imported: 0, duplicates: dto.rows.length, alreadyImported: true };
    const counts = new Map<string, number>();
    const prepared = dto.rows.map((row) => {
      const date = dateOnly(row.date);
      if (date.toISOString().slice(0, 10) !== row.date)
        throw new BadRequestException("Nieprawidłowa data operacji.");
      const amount = new Prisma.Decimal(row.amount);
      if (amount.isZero()) throw new BadRequestException("Kwota operacji nie może wynosić zero.");
      const base = [
        row.date,
        amount.toFixed(2),
        normalize(row.description),
        normalize(row.counterparty ?? ""),
        row.bankTransactionId ?? "",
      ].join("|");
      const ordinal = counts.get(base) ?? 0;
      counts.set(base, ordinal + 1);
      return {
        row,
        date,
        amount,
        fingerprint: createHash("sha256").update(`${base}|${ordinal}`).digest("hex"),
      };
    });
    return this.prisma.$transaction(
      async (database) => {
        const job =
          existing ??
          (await database.importJob.create({
            data: {
              accountId: account.id,
              fileHash: dto.fileHash,
              originalFileName: dto.fileName,
              format: dto.format,
              sourceBank: dto.sourceBank,
              parserVersion: "1",
              status: "REVIEW",
              totalRows: prepared.length,
            },
          }));
        let imported = 0;
        let duplicates = 0;
        const candidates = await database.transaction.findMany({
          where: {
            accountId: account.id,
            source: "IMPORT",
            transactionDate: { in: prepared.map((item) => item.date) },
          },
          select: {
            id: true,
            transactionDate: true,
            amount: true,
            fingerprint: true,
            originalDescription: true,
            bankTransactionId: true,
          },
        });
        const incoming = new Set(prepared.map((item) => item.fingerprint));
        const matchedExisting = new Set<string>();
        for (const [index, item] of prepared.entries()) {
          const { row, date, amount, fingerprint } = item;
          const description = normalize(row.description);
          const duplicate =
            candidates.find((candidate) => candidate.fingerprint === fingerprint) ??
            candidates.find((candidate) => {
              if (
                matchedExisting.has(candidate.id) ||
                incoming.has(candidate.fingerprint) ||
                candidate.transactionDate.getTime() !== date.getTime() ||
                !candidate.amount.equals(amount)
              )
                return false;
              if (row.bankTransactionId && candidate.bankTransactionId)
                return row.bankTransactionId === candidate.bankTransactionId;
              const other = normalize(candidate.originalDescription);
              return (
                description.length >= 12 &&
                other.length >= 12 &&
                (other.includes(description.slice(0, 32)) || description.includes(other.slice(0, 32)))
              );
            });
          const importRow = await database.importRow.create({
            data: {
              importJobId: job.id,
              rowNumber: index + 1,
              status: duplicate ? "DUPLICATE" : "READY",
              fingerprint,
              rawData: { bankCategory: row.bankCategory ?? null },
            },
          });
          if (duplicate) {
            matchedExisting.add(duplicate.id);
            duplicates++;
            continue;
          }
          await database.transaction.create({
            data: {
              accountId: account.id,
              importRowId: importRow.id,
              categoryId: row.categoryId || fallback,
              source: "IMPORT",
              transactionDate: date,
              bookingDate: row.bookingDate ? dateOnly(row.bookingDate) : null,
              amount,
              originalDescription: row.description.trim(),
              normalizedDescription: normalize(row.description),
              counterparty: row.counterparty?.trim() || null,
              bankTransactionId: row.bankTransactionId?.trim() || null,
              fingerprint,
              categoryEdited: Boolean(row.categoryId),
            },
          });
          await database.importRow.update({ where: { id: importRow.id }, data: { status: "IMPORTED" } });
          imported++;
        }
        await database.importJob.update({
          where: { id: job.id },
          data: {
            status: "COMMITTED",
            importedRows: imported,
            duplicateRows: duplicates,
            completedAt: new Date(),
          },
        });
        return { imported, duplicates, alreadyImported: false };
      },
      { timeout: 60_000 },
    );
  }

  private serializeTransaction<T extends { amount: Prisma.Decimal; source: string; createdAt: Date }>(
    transaction: T,
  ) {
    return {
      ...transaction,
      amount: money(transaction.amount),
      addedTime: transaction.source === "IMPORT" ? null : transaction.createdAt.toISOString(),
    };
  }

  private async materializeDueRecurring(userId: string) {
    const now = new Date();
    const today = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
    const rules = await this.prisma.recurringTransaction.findMany({
      where: { userId, active: true, nextOccurrence: { lte: today } },
      include: { account: true },
    });
    for (const rule of rules) {
      let occurrence = rule.nextOccurrence;
      let guard = 0;
      while (occurrence <= today && guard < 120) {
        try {
          await this.prisma.transaction.create({
            data: {
              accountId: rule.accountId,
              categoryId: rule.categoryId,
              source: "MANUAL",
              transactionDate: occurrence,
              amount: rule.amount,
              currency: rule.account.currency,
              originalDescription: rule.description,
              normalizedDescription: rule.description.toLocaleLowerCase("pl-PL"),
              fingerprint: transactionFingerprint([userId, rule.id, occurrence.toISOString()]),
              note: rule.note,
              categoryEdited: Boolean(rule.categoryId),
              recurringTransactionId: rule.id,
              occurrenceDate: occurrence,
            },
          });
        } catch (error) {
          if (!(error instanceof Prisma.PrismaClientKnownRequestError) || error.code !== "P2002") throw error;
        }
        occurrence = nextMonthlyDate(occurrence, rule.dayOfMonth);
        guard += 1;
      }
      await this.prisma.recurringTransaction.update({
        where: { id: rule.id },
        data: { nextOccurrence: occurrence },
      });
    }
  }

  async materializeAllRecurring(providedSecret?: string) {
    const configuredSecret = process.env.CRON_SECRET;
    if (!configuredSecret || !providedSecret) throw new ForbiddenException("Brak dostępu.");
    const configured = Buffer.from(configuredSecret);
    const provided = Buffer.from(providedSecret);
    if (configured.length !== provided.length || !timingSafeEqual(configured, provided))
      throw new ForbiddenException("Brak dostępu.");
    const users = await this.prisma.user.findMany({ select: { id: true } });
    for (const user of users) await this.materializeDueRecurring(user.id);
    return { processedUsers: users.length };
  }

  async listTransactions(token: DecodedIdToken, pageValue?: string) {
    const user = await this.ensureUser(token);
    await this.materializeDueRecurring(user.id);
    if (pageValue && !/^[1-9]\d{0,6}$/u.test(pageValue))
      throw new BadRequestException("Nieprawidłowy numer strony.");
    const requestedPage = Number(pageValue ?? "1");
    const pageSize = 20;
    const where: Prisma.TransactionWhereInput = { account: { userId: user.id } };
    const total = await this.prisma.transaction.count({ where });
    const totalPages = Math.max(1, Math.ceil(total / pageSize));
    const page = Math.min(requestedPage, totalPages);
    const transactions = await this.prisma.transaction.findMany({
      where,
      include: { account: true, category: { include: { parent: true } } },
      orderBy: [{ transactionDate: "desc" }, { createdAt: "desc" }, { id: "desc" }],
      skip: (page - 1) * pageSize,
      take: pageSize,
    });
    return {
      items: transactions.map((transaction) => this.serializeTransaction(transaction)),
      page,
      pageSize,
      total,
      totalPages,
    };
  }

  async exportTransactions(token: DecodedIdToken) {
    const user = await this.ensureUser(token);
    await this.materializeDueRecurring(user.id);
    const transactions = await this.prisma.transaction.findMany({
      where: { account: { userId: user.id } },
      include: { account: true, category: { include: { parent: true } } },
      orderBy: [{ transactionDate: "desc" }, { createdAt: "desc" }, { id: "desc" }],
    });
    const header = [
      "Data",
      "Godzina dodania (PL)",
      "Rachunek",
      "Rodzaj",
      "Kwota",
      "Waluta",
      "Nazwa",
      "Kategoria",
      "Podkategoria",
      "Notatka",
      "Źródło",
    ];
    const localTime = new Intl.DateTimeFormat("pl-PL", {
      timeZone: "Europe/Warsaw",
      hour: "2-digit",
      minute: "2-digit",
    });
    const lines = transactions.map((transaction) => {
      const values = [
        transaction.transactionDate.toISOString().slice(0, 10),
        transaction.source === "IMPORT" ? "" : localTime.format(transaction.createdAt),
        transaction.account.name,
        transaction.amount.gte(0) ? "Wpływ" : "Wydatek",
        transaction.amount.toFixed(2).replace(".", ","),
        transaction.currency,
        transaction.originalDescription,
        transaction.category?.parent?.name ?? transaction.category?.name ?? "",
        transaction.category?.parent ? transaction.category.name : "",
        transaction.note ?? "",
        transaction.source === "IMPORT" ? "Import" : "Ręczna",
      ];
      return values.map((value, index) => csvCell(value, index !== 4)).join(";");
    });
    return `\uFEFF${[header.map((value) => csvCell(value)).join(";"), ...lines].join("\r\n")}\r\n`;
  }

  async createTransaction(token: DecodedIdToken, dto: CreateTransactionDto) {
    const user = await this.ensureUser(token);
    const account = await this.prisma.account.findFirst({
      where: { id: dto.accountId, userId: user.id, archivedAt: null },
    });
    if (!account) throw new NotFoundException("Nie znaleziono rachunku.");
    if (dto.categoryId) {
      const category = await this.prisma.category.findFirst({
        where: { id: dto.categoryId, userId: user.id, archivedAt: null },
      });
      if (!category) throw new NotFoundException("Nie znaleziono kategorii.");
    }
    const absolute = new Prisma.Decimal(dto.amount);
    if (absolute.lte(0)) throw new BadRequestException("Kwota musi być większa od zera.");
    const amount = dto.direction === "EXPENSE" ? absolute.negated() : absolute;
    const description = dto.description.trim();
    const startDate = dateOnly(dto.date);
    const now = new Date();
    const today = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
    const transaction = await this.prisma.$transaction(async (database) => {
      const recurring = dto.recurringMonthly
        ? await database.recurringTransaction.create({
            data: {
              userId: user.id,
              accountId: account.id,
              categoryId: dto.categoryId || null,
              amount,
              description,
              note: dto.note?.trim() || null,
              startDate,
              dayOfMonth: startDate.getUTCDate(),
              nextOccurrence:
                startDate > today ? startDate : nextMonthlyDate(startDate, startDate.getUTCDate()),
            },
          })
        : null;
      if (recurring && startDate > today) return null;
      return database.transaction.create({
        data: {
          accountId: account.id,
          categoryId: dto.categoryId || null,
          source: "MANUAL",
          transactionDate: startDate,
          amount,
          currency: account.currency,
          originalDescription: description,
          normalizedDescription: description.toLocaleLowerCase("pl-PL"),
          fingerprint: transactionFingerprint([
            user.id,
            account.id,
            dto.date,
            amount.toString(),
            description,
          ]),
          note: dto.note?.trim() || null,
          categoryEdited: Boolean(dto.categoryId),
          recurringTransactionId: recurring?.id,
          occurrenceDate: recurring ? startDate : null,
        },
        include: { account: true, category: { include: { parent: true } } },
      });
    });
    if (!transaction) return { scheduled: true };
    return this.serializeTransaction(transaction);
  }

  async updateTransaction(token: DecodedIdToken, id: string, dto: UpdateTransactionDto) {
    const user = await this.ensureUser(token);
    const transaction = await this.prisma.transaction.findFirst({
      where: { id, account: { userId: user.id } },
    });
    if (!transaction) throw new NotFoundException("Nie znaleziono transakcji.");
    const account = await this.prisma.account.findFirst({
      where: { id: dto.accountId, userId: user.id, archivedAt: null },
    });
    if (!account) throw new NotFoundException("Nie znaleziono rachunku.");
    if (dto.categoryId) {
      const category = await this.prisma.category.findFirst({
        where: { id: dto.categoryId, userId: user.id, archivedAt: null },
      });
      if (!category) throw new NotFoundException("Nie znaleziono kategorii.");
    }
    const absolute = new Prisma.Decimal(dto.amount);
    if (absolute.lte(0)) throw new BadRequestException("Kwota musi być większa od zera.");
    const amount = dto.direction === "EXPENSE" ? absolute.negated() : absolute;
    const transactionDate = dateOnly(dto.date);
    if (
      transaction.source === "IMPORT" &&
      (transaction.accountId !== account.id ||
        !transaction.amount.eq(amount) ||
        transaction.transactionDate.getTime() !== transactionDate.getTime())
    ) {
      throw new BadRequestException("W transakcji importowanej nie można zmieniać rachunku, daty ani kwoty.");
    }
    const description = dto.description.trim();
    const updated = await this.prisma.transaction.update({
      where: { id: transaction.id },
      data: {
        accountId: account.id,
        categoryId: dto.categoryId || null,
        transactionDate,
        amount,
        currency: account.currency,
        originalDescription: description,
        normalizedDescription: description.toLocaleLowerCase("pl-PL"),
        note: dto.note?.trim() || null,
        categoryEdited: true,
      },
      include: { account: true, category: { include: { parent: true } } },
    });
    return this.serializeTransaction(updated);
  }

  async deleteTransaction(token: DecodedIdToken, id: string) {
    const user = await this.ensureUser(token);
    const transaction = await this.prisma.transaction.findFirst({
      where: { id, account: { userId: user.id }, source: "MANUAL" },
    });
    if (!transaction) throw new NotFoundException("Nie znaleziono ręcznej transakcji.");
    await this.prisma.transaction.delete({ where: { id } });
    return { deleted: true };
  }

  async listRecurringTransactions(token: DecodedIdToken) {
    const user = await this.ensureUser(token);
    await this.materializeDueRecurring(user.id);
    const rules = await this.prisma.recurringTransaction.findMany({
      where: { userId: user.id },
      include: { account: true, category: { include: { parent: true } } },
      orderBy: [{ active: "desc" }, { nextOccurrence: "asc" }],
    });
    return rules.map((rule) => ({ ...rule, amount: money(rule.amount) }));
  }

  async updateRecurringTransaction(token: DecodedIdToken, id: string, dto: UpdateRecurringTransactionDto) {
    const user = await this.ensureUser(token);
    const rule = await this.prisma.recurringTransaction.findFirst({ where: { id, userId: user.id } });
    if (!rule) throw new NotFoundException("Nie znaleziono transakcji cyklicznej.");
    return this.prisma.recurringTransaction.update({ where: { id }, data: { active: dto.active } });
  }

  async deleteRecurringTransaction(token: DecodedIdToken, id: string) {
    const user = await this.ensureUser(token);
    const result = await this.prisma.recurringTransaction.deleteMany({ where: { id, userId: user.id } });
    if (result.count === 0) throw new NotFoundException("Nie znaleziono transakcji cyklicznej.");
    return { deleted: true };
  }

  async getBudget(token: DecodedIdToken, month: string) {
    const user = await this.ensureUser(token);
    await this.materializeDueRecurring(user.id);
    const start = monthStart(month);
    const end = nextMonthStart(start);
    const [categories, budgetMonth, expenses] = await Promise.all([
      this.prisma.category.findMany({
        where: { userId: user.id, archivedAt: null },
        include: { parent: true },
        orderBy: [{ parentId: "asc" }, { name: "asc" }],
      }),
      this.prisma.budgetMonth.findUnique({
        where: { userId_month: { userId: user.id, month: start } },
        include: { limits: { include: { category: { include: { parent: true } } } } },
      }),
      this.prisma.transaction.findMany({
        where: { account: { userId: user.id }, transactionDate: { gte: start, lt: end }, amount: { lt: 0 } },
        select: { categoryId: true, amount: true },
      }),
    ]);
    const children = new Map<string, string[]>();
    for (const category of categories)
      if (category.parentId)
        children.set(category.parentId, [...(children.get(category.parentId) ?? []), category.id]);
    const descendantIds = (categoryId: string): string[] => [
      categoryId,
      ...(children.get(categoryId) ?? []).flatMap(descendantIds),
    ];
    const actualFor = (categoryId: string) => {
      const ids = new Set(descendantIds(categoryId));
      return expenses
        .filter((transaction) => transaction.categoryId && ids.has(transaction.categoryId))
        .reduce((sum, transaction) => sum + Math.abs(money(transaction.amount)), 0);
    };
    const rows = (budgetMonth?.limits ?? []).map((limit) => {
      const planned = money(limit.plannedAmount);
      const actual = actualFor(limit.categoryId);
      return {
        id: limit.id,
        category: limit.category,
        planned,
        actual,
        difference: planned - actual,
        status: actual <= planned ? "W limicie" : "Przekroczony",
        comment: limit.comment,
      };
    });
    const budgetedCategoryIds = new Set(rows.flatMap((row) => descendantIds(row.category.id)));
    const allExpenses = expenses.reduce((sum, transaction) => sum + Math.abs(money(transaction.amount)), 0);
    const budgetedExpenses = expenses
      .filter((transaction) => transaction.categoryId && budgetedCategoryIds.has(transaction.categoryId))
      .reduce((sum, transaction) => sum + Math.abs(money(transaction.amount)), 0);
    return {
      month,
      categories,
      rows,
      plannedTotal: rows.reduce((sum, row) => sum + row.planned, 0),
      budgetedExpenses,
      allExpenses,
    };
  }

  async upsertBudget(token: DecodedIdToken, dto: UpsertBudgetDto) {
    const user = await this.ensureUser(token);
    const category = await this.prisma.category.findFirst({
      where: { id: dto.categoryId, userId: user.id, archivedAt: null },
    });
    if (!category) throw new NotFoundException("Nie znaleziono kategorii.");
    const plannedAmount = new Prisma.Decimal(dto.plannedAmount);
    if (plannedAmount.lte(0)) throw new BadRequestException("Planowana kwota musi być większa od zera.");
    const month = monthStart(dto.month);
    const budgetMonth = await this.prisma.budgetMonth.upsert({
      where: { userId_month: { userId: user.id, month } },
      create: { userId: user.id, month },
      update: {},
    });
    return this.prisma.budgetLimit.upsert({
      where: { budgetMonthId_categoryId: { budgetMonthId: budgetMonth.id, categoryId: category.id } },
      create: {
        budgetMonthId: budgetMonth.id,
        categoryId: category.id,
        plannedAmount,
        comment: dto.comment?.trim() || null,
      },
      update: { plannedAmount, comment: dto.comment?.trim() || null },
    });
  }

  async deleteBudget(token: DecodedIdToken, id: string) {
    const user = await this.ensureUser(token);
    const result = await this.prisma.budgetLimit.deleteMany({
      where: { id, budgetMonth: { userId: user.id } },
    });
    if (result.count === 0) throw new NotFoundException("Nie znaleziono budżetu.");
    return { deleted: true };
  }

  async dashboard(token: DecodedIdToken) {
    const user = await this.ensureUser(token);
    await this.materializeDueRecurring(user.id);
    const now = new Date();
    const start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
    const end = nextMonthStart(start);
    const accountWhere = { account: { userId: user.id } };
    const [accounts, allTransactions, income, expenses, recent] = await this.prisma.$transaction([
      this.prisma.account.findMany({ where: { userId: user.id, archivedAt: null } }),
      this.prisma.transaction.aggregate({ where: accountWhere, _sum: { amount: true } }),
      this.prisma.transaction.aggregate({
        where: { ...accountWhere, transactionDate: { gte: start, lt: end }, amount: { gt: 0 } },
        _sum: { amount: true },
      }),
      this.prisma.transaction.aggregate({
        where: { ...accountWhere, transactionDate: { gte: start, lt: end }, amount: { lt: 0 } },
        _sum: { amount: true },
      }),
      this.prisma.transaction.findMany({
        where: accountWhere,
        include: { account: true, category: { include: { parent: true } } },
        orderBy: [{ transactionDate: "desc" }, { createdAt: "desc" }],
        take: 5,
      }),
    ]);
    const openingBalance = accounts.reduce((sum, account) => sum + money(account.openingBalance), 0);
    return {
      accountCount: accounts.length,
      balance: openingBalance + money(allTransactions._sum.amount),
      income: money(income._sum.amount),
      expenses: Math.abs(money(expenses._sum.amount)),
      savings: money(income._sum.amount) - Math.abs(money(expenses._sum.amount)),
      recent: recent.map((transaction) => this.serializeTransaction(transaction)),
    };
  }
}
