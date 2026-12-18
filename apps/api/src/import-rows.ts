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

// PDF i HTML mogą dzielić wyrazy w innych miejscach niż CSV.
function comparable(text: string) {
  return text.toLowerCase().normalize("NFC").replace(/\s+/gu, "");
}

function sameOperation(a: Entry, b: Entry) {
  if (a.transactionDate !== b.transactionDate || a.cents !== b.cents) return false;
  if (a.bankTransactionId && b.bankTransactionId) return a.bankTransactionId === b.bankTransactionId;
  if (a.counterparty && b.counterparty && comparable(a.counterparty) !== comparable(b.counterparty))
    return false;
  const title = comparable(a.originalDescription);
  return title !== "operacja" && title !== "" && title === comparable(b.originalDescription);
}

export function importRows(wallet: Wallet, dto: CommitImportDto, existing: Entry[], importId: string) {
  const counts = new Map<string, number>();
  const prepared = dto.rows.map((row): Entry => {
    const value = cents(row.amount);
    const fallback = value > 0 ? "Inne przychody" : "Inne kategorie";
    const categoryId = row.categoryId ?? wallet.categories.find((c) => c.name === fallback && c.isSystem)?.id;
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
  // Najpierw rezerwujemy dokładne trafienia, potem porównujemy pozostałe wpisy.
  const fingerprints = new Set(existing.map((t) => t.fingerprint).filter(Boolean));
  const incoming = new Set(prepared.map((row) => row.fingerprint));
  const unmatched = existing.filter((t) => !t.fingerprint || !incoming.has(t.fingerprint));
  const used = new Set<string>();
  return prepared.filter((row) => {
    if (fingerprints.has(row.fingerprint)) return false;
    const duplicate = unmatched.find((t) => !used.has(t.id) && sameOperation(t, row));
    if (duplicate) used.add(duplicate.id);
    return !duplicate;
  });
}
