import { BadRequestException, NotFoundException } from "@nestjs/common";
import { randomUUID } from "node:crypto";
import { categoryGroups } from "./categories";
import { Session } from "./firestore.service";

export type Account = {
  id: string;
  name: string;
  type: string;
  institution: string | null;
  opening: number;
  balance: number;
};
export type Category = {
  id: string;
  name: string;
  color: string;
  parentId: string | null;
  isSystem: boolean;
  archived?: boolean;
};
export type Entry = {
  id: string;
  accountId: string;
  categoryId: string | null;
  cents: number;
  originalDescription: string;
  note: string | null;
  transactionDate: string;
  createdAt: string;
  source: "MANUAL" | "IMPORT";
  fingerprint?: string;
  counterparty?: string;
  bankTransactionId?: string;
  bookingDate?: string;
  bankCategory?: string;
  importId?: string;
};
export type Limit = { id: string; categoryId: string; planned: number; comment: string | null };
export type Wallet = {
  profile: { id: string; firstName: string; lastName: string; email: string; createdAt: string };
  accounts: Account[];
  categories: Category[];
  count: number;
};

// Małe słowniki przechowujemy razem z profilem. Historia rośnie w osobnej kolekcji.
export function newWallet(session: Session): Wallet {
  const names = typeof session.name === "string" ? session.name.trim().split(/\s+/u) : [];
  const profile = {
    id: session.uid,
    firstName: names.shift() || "Użytkownik",
    lastName: names.join(" "),
    email: session.email!,
    createdAt: new Date().toISOString(),
  };
  const categories = categoryGroups.flatMap(({ name, color, children }) => {
    const id = randomUUID();
    return [
      { id, name, color, isSystem: true, parentId: null },
      ...children.map((child) => ({ id: randomUUID(), name: child, color, isSystem: true, parentId: id })),
    ];
  });
  return { profile, categories, accounts: [], count: 0 };
}

export function validDate(value: string) {
  const parsed = new Date(value + "T00:00:00Z");
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(value) ||
    !Number.isFinite(parsed.getTime()) ||
    parsed.toISOString().slice(0, 10) !== value
  ) {
    throw new BadRequestException("Nieprawidłowa data.");
  }
  return value;
}
export function localDate(now = new Date()) {
  return new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Europe/Warsaw",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}
export function monthKey(value: string) {
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(value)) throw new BadRequestException("Nieprawidłowy miesiąc.");
  return value;
}

// Grosze pozostają liczbą całkowitą aż do przygotowania odpowiedzi dla interfejsu.
export function cents(text: string, allowZero = false) {
  const match = /^([+-]?)(\d{1,12})(?:\.(\d{1,2}))?$/.exec(text);
  if (!match) throw new BadRequestException("Nieprawidłowa kwota.");
  const value = Number(match[2]) * 100 + Number((match[3] || "").padEnd(2, "0"));
  if (!allowZero && !value) throw new BadRequestException("Kwota nie może być zerowa.");
  return match[1] === "-" ? -value : value;
}
export function accountOf(wallet: Wallet, id: string) {
  const account = wallet.accounts.find((a) => a.id === id);
  if (!account) throw new NotFoundException("Nie znaleziono rachunku.");
  return account;
}
export function categoryOf(wallet: Wallet, id: string) {
  const category = wallet.categories.find((c) => c.id === id && !c.archived);
  if (!category) throw new NotFoundException("Nie znaleziono kategorii.");
  return category;
}
export function accountView({ opening, balance, ...rest }: Account) {
  return { ...rest, currency: "PLN", openingBalance: opening / 100, currentBalance: balance / 100 };
}
export function categoryView(wallet: Wallet, id: string | null) {
  const category = wallet.categories.find((c) => c.id === id);
  return category
    ? { ...category, parent: wallet.categories.find((c) => c.id === category.parentId) ?? null }
    : null;
}
export function entryView(wallet: Wallet, row: Entry) {
  return {
    ...row,
    amount: row.cents / 100,
    account: accountView(accountOf(wallet, row.accountId)),
    category: categoryView(wallet, row.categoryId),
    currency: "PLN",
    addedTime: row.source === "IMPORT" ? null : row.createdAt,
  };
}
export function changeBalance(wallet: Wallet, row: Entry, sign: 1 | -1) {
  const account = accountOf(wallet, row.accountId);
  account.balance += sign * row.cents;
  if (!Number.isSafeInteger(account.balance)) throw new BadRequestException("Saldo poza zakresem.");
  wallet.count += sign;
}

export function serialize(row: Entry) {
  return { ...row, sortKey: [row.transactionDate, row.createdAt, row.id].join("|") };
}

export function budgetSummary(wallet: Wallet, month: string, limits: Limit[], entries: Entry[]) {
  const expenses = entries.filter((row) => row.cents < 0);
  // Ten sam zakup może mieć limit grupy i podkategorii. W sumie liczymy go raz.
  const covered = new Set<string>();
  const spent = (ids?: Set<string>) =>
    expenses.reduce((sum, row) => sum + (!ids || ids.has(row.categoryId ?? "") ? -row.cents : 0), 0);
  const categories = wallet.categories.filter((c) => !c.archived).map((c) => categoryView(wallet, c.id));
  const rows = limits.map((limit) => {
    const ids = new Set([
      limit.categoryId,
      ...wallet.categories.filter((c) => c.parentId === limit.categoryId).map((c) => c.id),
    ]);
    for (const id of ids) covered.add(id);
    const actual = spent(ids);
    return {
      ...limit,
      category: categoryView(wallet, limit.categoryId),
      planned: limit.planned / 100,
      actual: actual / 100,
      difference: (limit.planned - actual) / 100,
      status: actual < limit.planned ? "W limicie" : actual === limit.planned ? "Wykorzystany" : "Przekroczony",
    };
  });
  return {
    month,
    categories,
    rows,
    plannedTotal: limits.reduce((sum, l) => sum + l.planned, 0) / 100,
    budgetedExpenses: spent(covered) / 100,
    allExpenses: spent() / 100,
  };
}

export function exportCsv(wallet: Wallet, entries: Entry[]) {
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
  const time = new Intl.DateTimeFormat("pl-PL", {
    timeZone: "Europe/Warsaw",
    hour: "2-digit",
    minute: "2-digit",
  });
  function cell(text: string, i: number) {
    const safe = i !== 4 && /^[\s\u0000-\u001f]*[=+@-]/u.test(text) ? "'" + text : text;
    return '"' + safe.replace(/"/g, '""') + '"';
  }
  const lines = entries.map((row) => {
    const { category, account, amount } = entryView(wallet, row);
    const imported = row.source === "IMPORT";
    return [
      row.transactionDate,
      imported ? "" : time.format(new Date(row.createdAt)),
      account.name,
      amount >= 0 ? "Wpływ" : "Wydatek",
      amount.toFixed(2).replace(".", ","),
      "PLN",
      row.originalDescription,
      category?.parent?.name ?? category?.name ?? "",
      category?.parent ? category.name : "",
      row.note ?? "",
      imported ? "Import" : "Ręczna",
    ];
  });
  return "\uFEFF" + [header, ...lines].map((row) => row.map(cell).join(";")).join("\r\n") + "\r\n";
}
