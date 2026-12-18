import { BadRequestException } from "@nestjs/common";
import { createHash, randomUUID } from "node:crypto";
import { CommitImportDto } from "./dto";
import { Wallet, Entry, categoryOf, cents, validDate } from "./finance";

function normalized(s: string) {
  return s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/gu, "")
    .replace(/[^a-z0-9]+/gu, " ")
    .trim();
}

export function importRows(wallet: Wallet, dto: CommitImportDto, existing: Entry[], importId: string) {
  const counts = new Map<string, number>();
  const prepared = dto.rows.map((row): Entry => {
    const value = cents(row.amount);
    const categoryId =
      row.categoryId ?? wallet.categories.find((c) => c.name === "Inne kategorie" && c.isSystem)?.id;
    if (!categoryId) throw new BadRequestException("Nieprawidłowa kategoria.");
    categoryOf(wallet, categoryId);
    const base = [
      row.date,
      value,
      normalized(row.description),
      normalized(row.counterparty ?? ""),
      row.bankTransactionId ?? "",
    ].join("|");
    // Dwa takie same zakupy na jednym wyciągu mają różny numer wystąpienia.
    const ordinal = counts.get(base) ?? 0;
    counts.set(base, ordinal + 1);
    const fingerprint = createHash("sha256")
      .update(base + "|" + ordinal)
      .digest("hex");
    return {
      id: randomUUID(),
      accountId: dto.accountId,
      categoryId,
      cents: value,
      note: null,
      transactionDate: validDate(row.date),
      bookingDate: row.bookingDate ? validDate(row.bookingDate) : undefined,
      originalDescription: row.description.trim(),
      counterparty: row.counterparty,
      bankTransactionId: row.bankTransactionId,
      bankCategory: row.bankCategory,
      source: "IMPORT",
      fingerprint,
      importId,
      createdAt: new Date().toISOString(),
    };
  });
  const incoming = new Set(prepared.map((row) => row.fingerprint));
  const used = new Set<string>();
  return prepared.filter((row) => {
    const duplicate =
      existing.find((t) => t.fingerprint === row.fingerprint) ??
      existing.find((t) => {
        if (
          used.has(t.id) ||
          incoming.has(t.fingerprint) ||
          t.transactionDate !== row.transactionDate ||
          t.cents !== row.cents
        )
          return false;
        if (row.bankTransactionId && t.bankTransactionId)
          return t.bankTransactionId === row.bankTransactionId;
        const a = normalized(t.originalDescription);
        const b = normalized(row.originalDescription);
        return a.length >= 12 && b.length >= 12 && (a.includes(b.slice(0, 32)) || b.includes(a.slice(0, 32)));
      });
    if (duplicate) used.add(duplicate.id);
    return !duplicate;
  });
}
