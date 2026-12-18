import { BadRequestException } from "@nestjs/common";
import { DomUtils, parseDocument } from "htmlparser2";
import pdfParse = require("pdf-parse");

export type ParsedRow = {
  date: string;
  bookingDate?: string;
  description: string;
  amount: string;
  bankCategory?: string;
  counterparty?: string;
  bankTransactionId?: string;
};
export type ParsedImport = {
  sourceBank: "MBANK" | "ERSTE";
  format: "CSV" | "HTML" | "PDF";
  rows: ParsedRow[];
};

function decode(buffer: Buffer) {
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(buffer).replace(/^\uFEFF/u, "");
  } catch {
    return new TextDecoder("windows-1250").decode(buffer);
  }
}

function csvRows(text: string, delimiter: string) {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    if (char === '"') {
      if (quoted && text[i + 1] === '"') {
        field += '"';
        i++;
      } else quoted = !quoted;
    } else if (char === delimiter && !quoted) {
      row.push(field);
      field = "";
    } else if ((char === "\n" || char === "\r") && !quoted) {
      if (char === "\r" && text[i + 1] === "\n") i++;
      row.push(field);
      if (row.some((value) => value.trim())) rows.push(row);
      row = [];
      field = "";
    } else field += char;
  }
  if (quoted) throw new BadRequestException("Niedomknięty cudzysłów w pliku CSV.");
  row.push(field);
  if (row.some((value) => value.trim())) rows.push(row);
  return rows;
}

function dateValue(value: string) {
  const s = value.trim();
  const match = /^(\d{2})-(\d{2})-(\d{4})$/u.exec(s);
  const iso = match ? `${match[3]}-${match[2]}-${match[1]}` : s;
  if (
    !/^\d{4}-\d{2}-\d{2}$/u.test(iso) ||
    !Number.isFinite(Date.parse(iso)) ||
    new Date(`${iso}T00:00:00Z`).toISOString().slice(0, 10) !== iso
  )
    throw new BadRequestException("Nieprawidłowa data w pliku.");
  return iso;
}

function amountValue(value: string) {
  const cleaned = value
    .replace(/(?:PLN|zł)/giu, "")
    .replace(/[\s\u00a0]/gu, "")
    .replace(/,/gu, ".");
  if (!/^[+-]?\d{1,12}(?:\.\d{1,2})?$/u.test(cleaned) || Number(cleaned) === 0)
    throw new BadRequestException("Nieprawidłowa kwota w pliku.");
  return Number(cleaned).toFixed(2);
}

function mbankCsv(text: string): ParsedRow[] {
  const rows = csvRows(text, ";");
  const header = rows.findIndex((r) => r[0]?.includes("Data operacji") && r[4]?.includes("Kwota"));
  if (header < 0) throw new BadRequestException("Nie znaleziono tabeli operacji mBank.");
  return rows
    .slice(header + 1)
    .filter((r) => /^\d{4}-\d{2}-\d{2}$/u.test(r[0]?.trim() ?? ""))
    .map((r) => ({
      date: dateValue(r[0]),
      description: r[1]?.trim() || "Operacja",
      bankCategory: r[3]?.trim(),
      amount: amountValue(r[4] ?? ""),
    }));
}

function ersteCsv(text: string): ParsedRow[] {
  const rows = csvRows(text, ",");
  // W zależności od eksportu waluta znajduje się w nagłówku albo w kolumnie operacji.
  const currency = rows[0]?.[4]?.trim();
  if (currency && /^[A-Z]{3}$/u.test(currency) && currency !== "PLN")
    throw new BadRequestException("Wybierz wyciąg z rachunku prowadzonego w PLN.");
  return rows
    .filter((r) => /^\d{2}-\d{2}-\d{4}$/u.test(r[0]?.trim() ?? ""))
    .map((r) => {
      if (r.length < 7) throw new BadRequestException("Niepełny wiersz w pliku CSV Erste.");
      const accountCurrency = r[6].trim();
      if (/^[A-Z]{3}$/u.test(accountCurrency) && accountCurrency !== "PLN")
        throw new BadRequestException("Wybierz wyciąg z rachunku prowadzonego w PLN.");
      return {
        date: dateValue(r[0]),
        bookingDate: dateValue(r[1]),
        description: r[2]?.trim() || "Operacja",
        counterparty: r[3]?.trim() || undefined,
        amount: amountValue(r[5]),
        bankTransactionId: r[7]?.trim() || undefined,
      };
    });
}

function mbankHtml(text: string): ParsedRow[] {
  // Potrzebujemy tylko tekstu komórek, bez uruchamiania skryptów i otwierania linków.
  // W eksportach mBanku znak końca wiersza w CSV odpowiada <br> w HTML.
  const document = parseDocument(text.replace(/<br\b[^>]*>/giu, " "));
  const tables = DomUtils.findAll((element) => element.name === "table", document.children);
  const table = tables.reverse().find((element) => {
    const header = DomUtils.textContent(element);
    return header.includes("Data operacji") && header.includes("Kategoria");
  });
  if (!table) throw new BadRequestException("Nie znaleziono tabeli operacji mBank.");
  return DomUtils.findAll((element) => element.name === "tr", table.children)
    .map((tr) =>
      DomUtils.findAll((element) => element.name === "td" || element.name === "th", tr.children)
        .map((cell) => DomUtils.textContent(cell).replace(/\s+/gu, " ").trim()),
    )
    .filter((r) => r.length >= 5 && /^\d{4}-\d{2}-\d{2}$/u.test(r[0]))
    .map((r) => ({
      date: dateValue(r[0]),
      description: r[1] || "Operacja",
      bankCategory: r[3],
      amount: amountValue(r[4]),
    }));
}

function pdfLines(text: string) {
  return text
    .replace(/\u00a0/gu, " ")
    .split(/\r?\n/gu)
    .map((line) => line.trim())
    .filter(Boolean);
}
const pdfAmount = /^[+-]?\d[\d\s]*,\d{2}\s*PLN$/iu;

export function readMbankAmount(parts: string[]) {
  for (const [index, part] of parts.entries()) {
    if (pdfAmount.test(part)) return amountValue(part);
    if (parts[index + 1] === "PLN" && pdfAmount.test(part + " PLN")) return amountValue(part);
  }
  throw new BadRequestException("Nie udało się odczytać kwoty w PDF mBanku. Użyj eksportu CSV.");
}

async function mbankPdfByPosition(buffer: Buffer): Promise<ParsedRow[]> {
  const rows: ParsedRow[] = [];
  await pdfParse(buffer, {
    pagerender: async (page: {
      getTextContent: () => Promise<{ items: Array<{ str: string; transform: number[] }> }>;
    }) => {
      const content = await page.getTextContent();
      let current: Array<{ x: number; text: string }> = [];
      const flush = () => {
        if (!current.length) return;
        const date = current.find(
          (item) => item.x >= 45 && item.x < 75 && /^\d{4}-\d{2}-\d{2}$/u.test(item.text),
        )?.text;
        const values = current.filter((item) => item.x >= 475 && item.text).map((item) => item.text);
        if (date)
          rows.push({
            date: dateValue(date),
            amount: readMbankAmount(values),
            description:
              current
                .filter((item) => item.x >= 95 && item.x < 360)
                .map((item) => item.text)
                .join(" ")
                .trim()
                .slice(0, 500) || "Operacja",
            bankCategory: current
              .filter((item) => item.x >= 425 && item.x < 500 && !pdfAmount.test(item.text))
              .map((item) => item.text)
              .join(" ")
              .trim(),
          });
      };
      for (const item of content.items) {
        const x = Math.round(item.transform[4]);
        const value = item.str.trim();
        const startsRow = x >= 45 && x < 75 && /^\d{4}-\d{2}-\d{2}$/u.test(value);
        if (startsRow) {
          flush();
          current = [];
        }
        if (current.length || startsRow) current.push({ x, text: value });
      }
      flush();
      return "";
    },
  });
  return rows;
}

function erstePdf(text: string): ParsedRow[] {
  const lines = pdfLines(text);
  const rows: ParsedRow[] = [];
  for (let i = 0; i < lines.length; i++) {
    if (lines[i] !== "Data operacji" || !/^\d{4}-\d{2}-\d{2}$/u.test(lines[i + 1] ?? "")) continue;
    const next = lines.findIndex((line, offset) => offset > i && line === "Data operacji");
    const block = lines.slice(i, next < 0 ? lines.length : next);
    const amount = [...block].reverse().find((line) => pdfAmount.test(line));
    const title = block.find((line) => line.startsWith("Tytuł:"));
    if (!amount || !title)
      throw new BadRequestException("Nie udało się odczytać całej operacji z PDF Erste. Użyj eksportu CSV.");
    rows.push({
      date: dateValue(block[1]),
      bookingDate: block[3] && /^\d{4}-\d{2}-\d{2}$/u.test(block[3]) ? block[3] : undefined,
      description: title.slice(6).trim().slice(0, 500) || "Operacja",
      amount: amountValue(amount),
    });
  }
  return rows;
}

async function parsePdf(buffer: Buffer): Promise<ParsedImport> {
  try {
    const text = (await pdfParse(buffer)).text;
    // Nazwa mBank może się pojawić w tytule przelewu w wyciągu Erste.
    const ersteLayout = /Data operacji\s+\d{4}-\d{2}-\d{2}/u.test(text) && /Tytuł:/u.test(text);
    if (!ersteLayout && /mbank/iu.test(text)) {
      return { sourceBank: "MBANK", format: "PDF", rows: await mbankPdfByPosition(buffer) };
    }
    return { sourceBank: "ERSTE", format: "PDF", rows: erstePdf(text) };
  } catch (error) {
    if (error instanceof BadRequestException) throw error;
    throw new BadRequestException("Nie można odczytać PDF. Wybierz wyciąg tekstowy bez hasła lub plik CSV.");
  }
}

function parseTextFile(buffer: Buffer, html: boolean): ParsedImport {
  const text = decode(buffer);
  if (html) return { sourceBank: "MBANK", format: "HTML", rows: mbankHtml(text) };
  if (/#?Data operacji\s*;#?Opis operacji/iu.test(text))
    return { sourceBank: "MBANK", format: "CSV", rows: mbankCsv(text) };
  return { sourceBank: "ERSTE", format: "CSV", rows: ersteCsv(text) };
}

export async function parseBankFile(fileName: string, buffer: Buffer): Promise<ParsedImport> {
  const ext = fileName.toLowerCase().split(".").pop();
  if (!buffer.length || buffer.length > 3_000_000 || !["csv", "html", "htm", "pdf"].includes(ext ?? ""))
    throw new BadRequestException("Wybierz plik CSV, HTML lub PDF do 3 MB.");
  const parsed = ext === "pdf" ? await parsePdf(buffer) : parseTextFile(buffer, ext !== "csv");
  const { rows } = parsed;
  if (!rows.length)
    throw new BadRequestException("Nie znaleziono operacji w pliku. Sprawdź format eksportu.");
  if (rows.length > 500)
    throw new BadRequestException("Jeden import może zawierać maksymalnie 500 operacji.");
  if (rows.some((row) =>
    row.description.length > 500 ||
    (row.counterparty?.length ?? 0) > 255 ||
    (row.bankCategory?.length ?? 0) > 100 ||
    (row.bankTransactionId?.length ?? 0) > 150
  )) {
    throw new BadRequestException("Jedno z pól wyciągu jest zbyt długie. Sprawdź plik przed importem.");
  }
  return parsed;
}
