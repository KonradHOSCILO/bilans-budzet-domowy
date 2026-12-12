import { BadRequestException } from "@nestjs/common";
import { load } from "cheerio";
import pdfParse = require("pdf-parse");

export type ParsedRow = { date: string; bookingDate?: string; description: string; amount: string; bankCategory?: string; counterparty?: string; bankTransactionId?: string };
export type ParsedImport = { sourceBank: "MBANK" | "ERSTE"; format: "CSV" | "HTML" | "PDF"; rows: ParsedRow[] };

function decode(buffer: Buffer) {
  try { return new TextDecoder("utf-8", { fatal: true }).decode(buffer).replace(/^\uFEFF/u, ""); }
  catch { return new TextDecoder("windows-1250").decode(buffer); }
}

function csvRows(text: string, delimiter: string) {
  const rows: string[][] = []; let row: string[] = []; let field = ""; let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    if (char === '"') { if (quoted && text[i + 1] === '"') { field += '"'; i++; } else quoted = !quoted; }
    else if (char === delimiter && !quoted) { row.push(field); field = ""; }
    else if ((char === "\n" || char === "\r") && !quoted) {
      if (char === "\r" && text[i + 1] === "\n") i++;
      row.push(field); if (row.some((value) => value.trim())) rows.push(row); row = []; field = "";
    } else field += char;
  }
  row.push(field); if (row.some((value) => value.trim())) rows.push(row);
  return rows;
}

function dateValue(value: string) {
  const s = value.trim(); const match = /^(\d{2})-(\d{2})-(\d{4})$/u.exec(s);
  const iso = match ? `${match[3]}-${match[2]}-${match[1]}` : s;
  if (!/^\d{4}-\d{2}-\d{2}$/u.test(iso) || new Date(`${iso}T00:00:00Z`).toISOString().slice(0, 10) !== iso) throw new BadRequestException("Nieprawidłowa data w pliku.");
  return iso;
}

function amountValue(value: string) {
  const cleaned = value.replace(/(?:PLN|zł)/giu, "").replace(/[\s\u00a0]/gu, "").replace(/,/gu, ".");
  if (!/^[+-]?\d+(?:\.\d{1,2})?$/u.test(cleaned)) throw new BadRequestException("Nieprawidłowa kwota w pliku.");
  return Number(cleaned).toFixed(2);
}

function mbankCsv(text: string): ParsedRow[] {
  const rows = csvRows(text, ";");
  const header = rows.findIndex((r) => r[0]?.includes("Data operacji") && r[4]?.includes("Kwota"));
  if (header < 0) throw new BadRequestException("Nie znaleziono tabeli operacji mBank.");
  return rows.slice(header + 1).filter((r) => /^\d{4}-\d{2}-\d{2}$/u.test(r[0]?.trim() ?? "")).map((r) => ({ date: dateValue(r[0]), description: r[1]?.trim() || "Operacja", bankCategory: r[3]?.trim(), amount: amountValue(r[4]) }));
}

function ersteCsv(text: string): ParsedRow[] {
  return csvRows(text, ",").filter((r) => /^\d{2}-\d{2}-\d{4}$/u.test(r[0]?.trim() ?? "") && r.length >= 7).map((r) => ({
    date: dateValue(r[0]), bookingDate: dateValue(r[1]), description: r[2]?.trim() || "Operacja", counterparty: r[3]?.trim() || undefined,
    amount: amountValue(r[5]), bankTransactionId: r[7]?.trim() || undefined,
  }));
}

function mbankHtml(text: string): ParsedRow[] {
  const $ = load(text); const table = $("table").filter((_, element) => $(element).text().includes("Data operacji") && $(element).text().includes("Kategoria")).last();
  if (!table.length) throw new BadRequestException("Nie znaleziono tabeli operacji mBank.");
  return table.find("tr").toArray().map((tr) => $(tr).find("td,th").toArray().map((cell) => $(cell).text().replace(/\s+/gu, " ").trim()))
    .filter((r) => r.length >= 5 && /^\d{4}-\d{2}-\d{2}$/u.test(r[0])).map((r) => ({ date: dateValue(r[0]), description: r[1] || "Operacja", bankCategory: r[3], amount: amountValue(r[4]) }));
}

function pdfLines(text: string) { return text.replace(/\u00a0/gu, " ").split(/\r?\n/gu).map((line) => line.trim()).filter(Boolean); }
const pdfAmount = /^[+-]?\d[\d\s]*,\d{2}\s*PLN$/iu;
function mbankPdf(text: string): ParsedRow[] {
  const lines = pdfLines(text); const start = lines.findIndex((line, i) => line === "Data operacji" && lines.slice(i + 1, i + 5).includes("Kwota"));
  if (start < 0) throw new BadRequestException("Nie znaleziono tabeli operacji mBank w PDF.");
  const rows: ParsedRow[] = []; let block: string[] = [];
  const flush = () => { const amountIndex = block.findIndex((line) => pdfAmount.test(line)); if (block.length && amountIndex > 1) rows.push({ date: dateValue(block[0]), description: block.slice(1, Math.max(2, amountIndex - 3)).join(" ").slice(0, 500), bankCategory: block[amountIndex - 1], amount: amountValue(block[amountIndex]) }); };
  for (const line of lines.slice(start + 5)) {
    if (/^\d{4}-\d{2}-\d{2}$/u.test(line)) { flush(); block = [line]; }
    else if (block.length) block.push(line);
  }
  flush(); return rows;
}

async function mbankPdfByPosition(buffer: Buffer): Promise<ParsedRow[]> {
  const rows: ParsedRow[] = [];
  await pdfParse(buffer, { pagerender: async (page: { getTextContent: () => Promise<{ items: Array<{ str: string; transform: number[] }> }> }) => {
    const content = await page.getTextContent(); let current: Array<{ x: number; text: string }> = [];
    const flush = () => {
      if (!current.length) return;
      const date = current.find((item) => item.x >= 45 && item.x < 75 && /^\d{4}-\d{2}-\d{2}$/u.test(item.text))?.text;
      const amount = current.find((item) => item.x >= 475 && pdfAmount.test(item.text))?.text;
      if (date && amount) rows.push({ date: dateValue(date), amount: amountValue(amount),
        description: current.filter((item) => item.x >= 95 && item.x < 360).map((item) => item.text).join(" ").trim().slice(0, 500) || "Operacja",
        bankCategory: current.filter((item) => item.x >= 425 && item.x < 500 && !pdfAmount.test(item.text)).map((item) => item.text).join(" ").trim(),
      });
    };
    for (const item of content.items) {
      const x = Math.round(item.transform[4]); const value = item.str.trim();
      if (x >= 45 && x < 75 && /^\d{4}-\d{2}-\d{2}$/u.test(value)) { flush(); current = []; }
      if (current.length || (x >= 45 && x < 75 && /^\d{4}-\d{2}-\d{2}$/u.test(value))) current.push({ x, text: value });
    }
    flush(); return "";
  } });
  return rows;
}

function erstePdf(text: string): ParsedRow[] {
  const lines = pdfLines(text); const rows: ParsedRow[] = [];
  for (let i = 0; i < lines.length; i++) {
    if (lines[i] !== "Data operacji" || !/^\d{4}-\d{2}-\d{2}$/u.test(lines[i + 1] ?? "")) continue;
    const next = lines.findIndex((line, offset) => offset > i && line === "Data operacji"); const block = lines.slice(i, next < 0 ? lines.length : next);
    const amount = [...block].reverse().find((line) => pdfAmount.test(line));
    const title = block.find((line) => line.startsWith("Tytuł:"));
    if (!amount || !title) continue;
    rows.push({ date: dateValue(block[1]), bookingDate: block[3] && /^\d{4}-\d{2}-\d{2}$/u.test(block[3]) ? block[3] : undefined, description: title.slice(6).trim().slice(0, 500), amount: amountValue(amount) });
  }
  return rows;
}

export async function parseBankFile(fileName: string, buffer: Buffer): Promise<ParsedImport> {
  const ext = fileName.toLowerCase().split(".").pop();
  if (!buffer.length || buffer.length > 3_000_000 || !["csv", "html", "htm", "pdf"].includes(ext ?? "")) throw new BadRequestException("Wybierz plik CSV, HTML lub PDF do 3 MB.");
  const format = ext === "csv" ? "CSV" : ext === "pdf" ? "PDF" : "HTML";
  const text = format === "PDF" ? (await pdfParse(buffer)).text : decode(buffer);
  const bank: "MBANK" | "ERSTE" = /mbank|data operacji;#opis operacji|<html[^>]+ns1=/iu.test(text) ? "MBANK" : "ERSTE";
  const rows = format === "CSV" ? (bank === "MBANK" ? mbankCsv(text) : ersteCsv(text)) : format === "HTML" ? mbankHtml(text) : bank === "MBANK" ? await mbankPdfByPosition(buffer) : erstePdf(text);
  if (!rows.length) throw new BadRequestException("Nie znaleziono operacji w pliku. Sprawdź format eksportu.");
  if (rows.length > 500) throw new BadRequestException("Jeden import może zawierać maksymalnie 500 operacji.");
  return { sourceBank: bank, format, rows };
}
