import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { createHash, randomUUID } from "node:crypto";
import { Change, FirestoreService, Session, UserDocuments, VersionConflict } from "./firestore.service";
import {
  accountOf,
  accountView,
  budgetSummary,
  categoryOf,
  categoryView,
  cents,
  changeBalance,
  Entry,
  entryView,
  exportCsv,
  Limit,
  localDate,
  monthKey,
  newWallet,
  serialize,
  validDate,
  Wallet,
} from "./finance";
import {
  CreateAccountDto,
  CreateCategoryDto,
  CreateTransactionDto,
  CommitImportDto,
  UpdateProfileDto,
  UpdateTransactionDto,
  UpsertBudgetDto,
} from "./dto";
import { parseBankFile } from "./import-parser";
import { suggestedCategory } from "./categories";
import { importRows } from "./import-rows";

type Context = { wallet: Wallet; db: UserDocuments; changes: Change[] };
type Month = { limits: Limit[] };

function transactionPath(id: string) {
  return "transactions/" + id;
}
function add(ctx: Context, row: Entry) {
  changeBalance(ctx.wallet, row, 1);
  ctx.changes.push({ path: transactionPath(row.id), data: serialize(row) });
}
function transactionFields(wallet: Wallet, dto: CreateTransactionDto, original?: Entry) {
  const accountId = accountOf(wallet, dto.accountId).id;
  const categoryId = dto.categoryId || null;
  // Edycja notatki nie powinna usuwać dawnej kategorii z historii.
  if (categoryId && categoryId !== original?.categoryId) categoryOf(wallet, categoryId);
  const value = cents(dto.amount);
  if (value <= 0) throw new BadRequestException("Kwota musi być dodatnia.");
  return {
    accountId,
    categoryId,
    transactionDate: validDate(dto.date),
    cents: dto.direction === "EXPENSE" ? -value : value,
    originalDescription: dto.description.trim(),
    note: dto.note?.trim() || null,
  };
}

@Injectable()
export class AppService {
  constructor(private readonly firestore: FirestoreService) {}

  // Warunek wersji profilu zabezpiecza przed równoczesnym zapisem z dwóch kart.
  // Konflikt oznacza ponowny odczyt danych i przeliczenie całej operacji.
  private async run<T>(
    session: Session,
    write: boolean,
    action: (ctx: Context) => Promise<T> | T,
  ): Promise<T> {
    const db = this.firestore.forUser(session);
    for (let attempt = 0; attempt < 6; attempt++) {
      const current = await db.get<Wallet>("");
      const wallet = current?.value ?? newWallet(session);
      const syncEmail = wallet.profile.email !== session.email;
      wallet.profile.email = session.email!;
      const ctx: Context = { wallet, db, changes: [] };
      try {
        const result = await action(ctx);
        if (!current || syncEmail || write || ctx.changes.length) {
          ctx.changes.push({ path: "", data: wallet, version: current?.version });
          await db.commit(ctx.changes);
        }
        return result;
      } catch (error) {
        if (!(error instanceof VersionConflict)) throw error;
      }
    }
    throw new ConflictException("Dane zmieniły się w trakcie zapisu. Odśwież stronę.");
  }

  ensureUser(session: Session) {
    return this.run(session, false, ({ wallet }) => wallet.profile);
  }
  updateProfile(session: Session, dto: UpdateProfileDto) {
    return this.run(session, true, ({ wallet }) => {
      wallet.profile.firstName = dto.firstName.trim();
      wallet.profile.lastName = dto.lastName.trim();
      return wallet.profile;
    });
  }
  listAccounts(session: Session) {
    return this.run(session, false, ({ wallet }) => wallet.accounts.map(accountView));
  }
  createAccount(session: Session, dto: CreateAccountDto) {
    return this.run(session, true, ({ wallet }) => {
      const opening = cents(dto.openingBalance, true);
      const account = {
        id: randomUUID(),
        name: dto.name.trim(),
        type: dto.type,
        institution: dto.institution?.trim() || null,
        opening,
        balance: opening,
      };
      wallet.accounts.push(account);
      return accountView(account);
    });
  }
  listCategories(session: Session) {
    return this.run(session, false, ({ wallet }) =>
      wallet.categories.filter((c) => !c.archived).map((c) => categoryView(wallet, c.id)),
    );
  }
  createCategory(session: Session, dto: CreateCategoryDto) {
    return this.run(session, true, ({ wallet }) => {
      if (dto.parentId && categoryOf(wallet, dto.parentId).parentId)
        throw new BadRequestException("Wybierz grupę główną.");
      const name = dto.name.trim();
      if (
        !name ||
        wallet.categories.some(
          (c) => !c.archived && c.name.toLocaleLowerCase("pl") === name.toLocaleLowerCase("pl"),
        )
      ) {
        throw new BadRequestException("Wpisz inną nazwę kategorii.");
      }
      const category = {
        id: randomUUID(),
        name,
        parentId: dto.parentId || null,
        color: dto.color,
        isSystem: false,
      };
      wallet.categories.push(category);
      return categoryView(wallet, category.id);
    });
  }
  deleteCategory(session: Session, id: string) {
    return this.run(session, true, ({ wallet }) => {
      const category = categoryOf(wallet, id);
      if (category.isSystem) throw new ForbiddenException("Kategorii bazowej nie można usunąć.");
      if (wallet.categories.some((c) => !c.archived && c.parentId === id))
        throw new BadRequestException("Najpierw usuń podkategorie.");
      category.archived = true;
      return { deleted: true };
    });
  }

  async previewImport(session: Session, fileName: string, contentBase64: string) {
    if (!/^[A-Za-z0-9+/=]+$/u.test(contentBase64) || contentBase64.length > 4_100_000) {
      throw new BadRequestException("Nieprawidłowy plik.");
    }
    const buffer = Buffer.from(contentBase64, "base64");
    const parsed = await parseBankFile(fileName, buffer);
    return this.run(session, false, ({ wallet }) => {
      const categories = wallet.categories.filter((c) => !c.archived);
      return {
        ...parsed,
        fileName,
        fileHash: createHash("sha256").update(buffer).digest("hex"),
        rows: parsed.rows.map((row) => ({ ...row, categoryId: suggestedCategory(row, categories) })),
      };
    });
  }
  commitImport(session: Session, dto: CommitImportDto) {
    return this.run(session, false, async (ctx) => {
      const { db, wallet, changes } = ctx;
      const accountId = accountOf(wallet, dto.accountId).id;
      if (!dto.rows.length || dto.rows.length > 500)
        throw new BadRequestException("Nieprawidłowa liczba operacji.");
      // Plik identyfikujemy w obrębie rachunku. Nakładające się wyciągi
      // porównujemy potem wiersz po wierszu w funkcji importRows.
      const importId = accountId + "_" + dto.fileHash;
      const path = "imports/" + importId;
      if (await db.get(path)) return { imported: 0, duplicates: dto.rows.length, alreadyImported: true };
      const dates = dto.rows.map((row) => validDate(row.date)).sort();
      const existing = (await db.transactions<Entry>({ from: dates[0], until: dates.at(-1) + "~" })).filter(
        (t) => t.source === "IMPORT" && t.accountId === accountId,
      );
      const rows = importRows(wallet, dto, existing, importId);
      for (const row of rows) add(ctx, row);
      const stats = { imported: rows.length, duplicates: dto.rows.length - rows.length };
      changes.push({
        path,
        data: {
          accountId,
          fileHash: dto.fileHash,
          fileName: dto.fileName,
          bank: dto.sourceBank,
          format: dto.format,
          createdAt: new Date().toISOString(),
          ...stats,
        },
      });
      return { ...stats, alreadyImported: false };
    });
  }

  listTransactions(session: Session, pageValue?: string) {
    if (pageValue && !/^[1-9]\d{0,6}$/u.test(pageValue))
      throw new BadRequestException("Nieprawidłowy numer strony.");
    return this.run(
      session,
      false,
      async ({ db, wallet }) => {
        const pageSize = 20;
        const totalPages = Math.max(1, Math.ceil(wallet.count / pageSize));
        const page = Math.min(Number(pageValue || 1), totalPages);
        const rows = await db.transactions<Entry>({ offset: (page - 1) * pageSize, limit: pageSize });
        return {
          items: rows.map((r) => entryView(wallet, r)),
          page,
          pageSize,
          total: wallet.count,
          totalPages,
        };
      },
    );
  }
  exportTransactions(session: Session) {
    return this.run(
      session,
      false,
      async ({ wallet, db }) => exportCsv(wallet, await db.transactions<Entry>()),
    );
  }
  createTransaction(session: Session, dto: CreateTransactionDto) {
    return this.run(session, true, (ctx) => {
      const row: Entry = {
        ...transactionFields(ctx.wallet, dto),
        id: randomUUID(),
        createdAt: new Date().toISOString(),
        source: "MANUAL",
      };
      add(ctx, row);
      return entryView(ctx.wallet, row);
    });
  }
  updateTransaction(session: Session, id: string, dto: UpdateTransactionDto) {
    return this.run(session, true, async ({ db, wallet, changes }) => {
      const path = transactionPath(id);
      const old = await db.get<Entry>(path);
      if (!old) throw new NotFoundException("Nie znaleziono transakcji.");
      const row = old.value;
      const fields = transactionFields(wallet, dto, row);
      if (
        row.source === "IMPORT" &&
        (row.cents !== fields.cents ||
          row.accountId !== fields.accountId ||
          row.transactionDate !== fields.transactionDate)
      ) {
        throw new BadRequestException(
          "W transakcji importowanej nie można zmieniać rachunku, daty ani kwoty.",
        );
      }
      const updated = { ...row, ...fields };
      changeBalance(wallet, row, -1);
      changeBalance(wallet, updated, 1);
      changes.push({ path, version: old.version, data: serialize(updated) });
      return entryView(wallet, updated);
    });
  }
  deleteTransaction(session: Session, id: string) {
    return this.run(session, true, async ({ db, wallet, changes }) => {
      const path = transactionPath(id);
      const old = await db.get<Entry>(path);
      if (old?.value.source !== "MANUAL") throw new NotFoundException("Nie znaleziono ręcznej transakcji.");
      changeBalance(wallet, old.value, -1);
      changes.push({ path, version: old.version });
      return { deleted: true };
    });
  }
  getBudget(session: Session, month: string) {
    monthKey(month);
    return this.run(
      session,
      false,
      async ({ wallet, db }) => {
        const [plan, entries] = await Promise.all([
          db.get<Month>("months/" + month),
          db.transactions<Entry>({ from: month + "-01", until: month + "-32" }),
        ]);
        return budgetSummary(wallet, month, plan?.value.limits ?? [], entries);
      },
    );
  }
  upsertBudget(session: Session, dto: UpsertBudgetDto) {
    return this.run(session, true, async ({ wallet, db, changes }) => {
      categoryOf(wallet, dto.categoryId);
      const path = "months/" + monthKey(dto.month);
      const plan = await db.get<Month>(path);
      const limits = plan?.value.limits ?? [];
      const id = dto.month + "_" + dto.categoryId;
      const planned = cents(dto.plannedAmount);
      if (planned <= 0) throw new BadRequestException("Limit musi być dodatni.");
      const limit = { id, categoryId: dto.categoryId, planned, comment: dto.comment?.trim() || null };
      changes.push({
        path,
        version: plan?.version,
        data: { limits: [...limits.filter((l) => l.id !== id), limit] },
      });
      return { ...limit, plannedAmount: planned / 100 };
    });
  }
  deleteBudget(session: Session, id: string) {
    return this.run(session, true, async ({ db, changes }) => {
      const path = "months/" + monthKey(id.slice(0, 7));
      const plan = await db.get<Month>(path);
      if (!plan?.value.limits.some((l) => l.id === id)) throw new NotFoundException("Nie znaleziono limitu.");
      changes.push({
        path,
        version: plan.version,
        data: { limits: plan.value.limits.filter((l) => l.id !== id) },
      });
      return { deleted: true };
    });
  }
  dashboard(session: Session) {
    return this.run(
      session,
      false,
      async ({ db, wallet }) => {
        const month = localDate().slice(0, 7);
        const [entries, recent] = await Promise.all([
          db.transactions<Entry>({ from: month + "-01", until: month + "-32" }),
          db.transactions<Entry>({ limit: 5 }),
        ]);
        const income = entries.reduce((s, t) => s + Math.max(0, t.cents), 0);
        const expenses = entries.reduce((s, t) => s + Math.max(0, -t.cents), 0);
        return {
          accountCount: wallet.accounts.length,
          balance: wallet.accounts.reduce((s, a) => s + a.balance, 0) / 100,
          income: income / 100,
          expenses: expenses / 100,
          savings: (income - expenses) / 100,
          recent: recent.map((r) => entryView(wallet, r)),
        };
      },
    );
  }
}
