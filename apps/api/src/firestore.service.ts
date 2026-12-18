import {
  BadRequestException,
  Injectable,
  ServiceUnavailableException,
  UnauthorizedException,
} from "@nestjs/common";
import { DecodedIdToken } from "firebase-admin/auth";

// Ten sam token jest sprawdzany przez NestJS i przez reguły Firestore.
// Nie używamy klucza serwisowego, który dawałby dostęp do wszystkich użytkowników.
export type Session = DecodedIdToken & { idToken: string };
export type Snapshot<T> = { value: T; version: string };
export type Change = { path: string; data?: object; version?: string };
export type Range = { from?: string; until?: string; offset?: number; limit?: number };
export class VersionConflict extends Error {}

type Fields = Record<string, Value>;
type Value =
  | { stringValue: string }
  | { booleanValue: boolean }
  | { integerValue: string }
  | { nullValue: null }
  | { mapValue: { fields?: Fields } }
  | { arrayValue: { values?: Value[] } };
type Document = { fields: Fields; updateTime: string };

function fieldsOf(data: object): Fields {
  return Object.fromEntries(
    Object.entries(data)
      .filter(([, value]) => value !== undefined)
      .map(([key, value]) => [key, encode(value)]),
  );
}
function encode(value: unknown): Value {
  if (value === null) return { nullValue: null };
  if (typeof value === "boolean") return { booleanValue: value };
  if (typeof value === "string") return { stringValue: value };
  if (typeof value === "number" && Number.isSafeInteger(value)) return { integerValue: String(value) };
  if (Array.isArray(value)) return { arrayValue: { values: value.map(encode) } };
  if (typeof value === "object") return { mapValue: { fields: fieldsOf(value) } };
  throw new BadRequestException("Nieprawidłowa wartość pola.");
}
function decode(value: Value): unknown {
  if ("stringValue" in value) return value.stringValue;
  if ("integerValue" in value) return Number(value.integerValue);
  if ("booleanValue" in value) return value.booleanValue;
  if ("mapValue" in value) return unpack(value.mapValue.fields ?? {});
  if ("arrayValue" in value) return (value.arrayValue.values ?? []).map(decode);
  return null;
}
function unpack(fields: Fields) {
  return Object.fromEntries(Object.entries(fields).map(([k, v]) => [k, decode(v)]));
}

export function projectId() {
  const id = process.env.FIREBASE_PROJECT_ID;
  if (!id || !/^[a-z][a-z0-9-]{4,29}$/.test(id)) throw new Error("Brak identyfikatora projektu Firebase.");
  return id;
}

@Injectable()
export class FirestoreService {
  forUser(session: Session) {
    return new UserDocuments(session);
  }
}

export class UserDocuments {
  private readonly base: string;
  private readonly host: string;
  private readonly root: string;
  constructor(private readonly session: Session) {
    const id = projectId();
    if (!/^[\w-]{1,128}$/.test(session.uid)) throw new UnauthorizedException();
    this.base = "projects/" + id + "/databases/(default)/documents";
    this.root = "/users/" + session.uid;
    const emulator = process.env.FIRESTORE_EMULATOR_HOST;
    if (emulator && (!/^127\.0\.0\.1:\d+$/.test(emulator) || !id.startsWith("demo-"))) {
      throw new Error("Emulator wymaga lokalnego projektu demo.");
    }
    this.host = emulator ? "http://" + emulator : "https://firestore.googleapis.com";
  }

  private path(path: string) {
    if (path && !/^(transactions|months|imports)\/[a-zA-Z0-9_-]+$/.test(path)) {
      throw new BadRequestException("Nieprawidłowy identyfikator.");
    }
    return this.root + (path ? "/" + path : "");
  }

  private async request<T>(suffix: string, body?: object, optional = false): Promise<T | null> {
    const response = await fetch(this.host + "/v1/" + this.base + suffix, {
      method: body ? "POST" : "GET",
      headers: { Authorization: "Bearer " + this.session.idToken, "Content-Type": "application/json" },
      body: body ? JSON.stringify(body) : undefined,
      redirect: "error",
      signal: AbortSignal.timeout(30000),
    }).catch(() => {
      throw new ServiceUnavailableException("Brak połączenia z Firestore.");
    });
    if (response.status === 404 && optional) return null;
    if (!response.ok) {
      const status = (await response.json().catch(() => null))?.error?.status;
      if (
        response.status === 409 ||
        (suffix === ":commit" && ["FAILED_PRECONDITION", "NOT_FOUND"].includes(status))
      ) {
        throw new VersionConflict();
      }
      if ([401, 403].includes(response.status))
        throw new UnauthorizedException("Brak dostępu do danych. Zaloguj się ponownie.");
      throw new ServiceUnavailableException("Firestore nie wykonał operacji (" + response.status + ").");
    }
    return (await response.json()) as T;
  }

  async get<T>(path: string): Promise<Snapshot<T> | null> {
    const doc = await this.request<Document>(this.path(path), undefined, true);
    return doc ? { value: unpack(doc.fields) as T, version: doc.updateTime } : null;
  }

  // Jeden indeks pola sortKey obsługuje daty, kolejność i strony historii.
  async transactions<T>({ from, until, offset, limit }: Range = {}): Promise<T[]> {
    const filters = [
      [from, "GREATER_THAN_OR_EQUAL"],
      [until, "LESS_THAN"],
    ]
      .filter(([date]) => date)
      .map(([date, op]) => ({
        fieldFilter: { field: { fieldPath: "sortKey" }, op, value: { stringValue: date } },
      }));
    const where = filters.length > 1 ? { compositeFilter: { op: "AND", filters } } : filters[0];
    const records = await this.request<Array<{ document?: Document }>>(this.root + ":runQuery", {
      structuredQuery: {
        from: [{ collectionId: "transactions" }],
        where,
        offset,
        limit,
        orderBy: [{ field: { fieldPath: "sortKey" }, direction: "DESCENDING" }],
      },
    });
    return (records ?? []).flatMap((row) => (row.document ? [unpack(row.document.fields) as T] : []));
  }

  // Nowy dokument musi być nieobecny, a aktualizowany musi mieć odczytaną wersję.
  async commit(changes: Change[]) {
    const writes = changes.map(({ path, data, version }) => {
      const name = this.base + this.path(path);
      const currentDocument = version ? { updateTime: version } : { exists: false };
      return data
        ? { update: { name, fields: fieldsOf(data) }, currentDocument }
        : { delete: name, currentDocument };
    });
    await this.request(":commit", { writes });
  }
}
