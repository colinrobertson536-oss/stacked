import { get, set } from "idb-keyval";
import type { Database } from "@/lib/db/types";

/**
 * The library lives in this browser's IndexedDB: no server, no account. This is a small
 * stand-in for a database client that supports just the calls the app makes
 * (select / insert / update / upsert / delete with eq, in, order, limit, range, single).
 */

type Tables = Database["public"]["Tables"];
export type TableName =
  "books" | "custom_shelves" | "quotes" | "reading_sessions" | "decorations" | "reader_settings";
type Row<K extends TableName> = Tables[K]["Row"];
type Ins<K extends TableName> = Tables[K]["Insert"];
type Upd<K extends TableName> = Tables[K]["Update"];
type Err = { message: string } | null;
type Result<D> = { data: D; error: Err };

export const LOCAL_USER_ID = "local-reader";
const STORE_KEY = "grimoire-local-db";
const TABLES: TableName[] = [
  "books",
  "custom_shelves",
  "quotes",
  "reading_sessions",
  "decorations",
  "reader_settings",
];

type AnyRow = Record<string, unknown>;
type Dump = { version: 1; tables: Record<string, AnyRow[]> };

const uuid = () => crypto.randomUUID();
const now = () => new Date().toISOString();
const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

/** What the database filled in for columns a caller left out. */
const DEFAULTS: Record<TableName, () => AnyRow> = {
  books: () => ({
    id: uuid(),
    user_id: LOCAL_USER_ID,
    author: "",
    status: "to-read",
    current_page: 0,
    date_added: now(),
    genres: [],
    custom_shelves: [],
    favorite: false,
    created_at: now(),
    isbn: null,
    isbn13: null,
    cover_url: null,
    ol_key: null,
    rating: null,
    review: null,
    page_count: null,
    date_started: null,
    date_finished: null,
    series_name: null,
    series_number: null,
    goodreads_id: null,
  }),
  custom_shelves: () => ({ id: uuid(), user_id: LOCAL_USER_ID, created_at: now() }),
  quotes: () => ({ id: uuid(), user_id: LOCAL_USER_ID, page: null, created_at: now() }),
  reading_sessions: () => ({
    id: uuid(),
    user_id: LOCAL_USER_ID,
    book_id: null,
    session_date: today(),
    duration_seconds: 0,
    pages_read: 0,
    created_at: now(),
  }),
  decorations: () => ({ id: uuid(), user_id: LOCAL_USER_ID, created_at: now() }),
  reader_settings: () => ({
    user_id: LOCAL_USER_ID,
    yearly_goal: 30,
    love_notes: {},
    seen_milestones: [],
    updated_at: now(),
  }),
};

const empty = (): Record<string, AnyRow[]> => Object.fromEntries(TABLES.map((t) => [t, []]));
let data: Record<string, AnyRow[]> = empty();
let loaded: Promise<void> | null = null;
let saveTimer: ReturnType<typeof setTimeout> | undefined;
const hasIdb = () => typeof indexedDB !== "undefined";

function load(): Promise<void> {
  loaded ??= (async () => {
    if (!hasIdb()) return;
    // Ask the browser not to clear this library when the device runs low on space.
    void navigator.storage?.persist?.().catch(() => {});
    const dump = await get<Dump>(STORE_KEY).catch(() => undefined);
    if (dump?.tables) data = { ...empty(), ...dump.tables };
  })();
  return loaded;
}

async function saveNow() {
  saveTimer = undefined;
  if (!hasIdb()) return;
  await set(STORE_KEY, { version: 1, tables: data } satisfies Dump);
}
function scheduleSave() {
  saveTimer ??= setTimeout(() => void saveNow(), 250);
}
if (typeof window !== "undefined") {
  const flush = () => {
    if (saveTimer) {
      clearTimeout(saveTimer);
      void saveNow();
    }
  };
  window.addEventListener("pagehide", flush);
  document.addEventListener(
    "visibilitychange",
    () => document.visibilityState === "hidden" && flush(),
  );
}

type Filter = (r: AnyRow) => boolean;
type Mode = "many" | "single" | "maybe";

class Query<K extends TableName, D> implements PromiseLike<Result<D>> {
  private op: "select" | "insert" | "update" | "upsert" | "delete" = "select";
  private payload: AnyRow[] = [];
  private patch: AnyRow = {};
  private filters: Filter[] = [];
  private sorts: { col: string; asc: boolean }[] = [];
  private cap: number | null = null;
  private span: [number, number] | null = null;
  private mode: Mode = "many";
  private returning = true;
  private conflict: string[] = [];
  private ignoreDup = false;

  constructor(private table: K) {}

  select(_columns = "*"): Query<K, Row<K>[]> {
    if (this.op !== "select") this.returning = true;
    return this as unknown as Query<K, Row<K>[]>;
  }
  insert(rows: Ins<K> | Ins<K>[]): Query<K, null> {
    this.op = "insert";
    this.returning = false;
    this.payload = (Array.isArray(rows) ? rows : [rows]) as AnyRow[];
    return this as unknown as Query<K, null>;
  }
  upsert(
    rows: Ins<K> | Ins<K>[],
    opts: { onConflict?: string; ignoreDuplicates?: boolean } = {},
  ): Query<K, null> {
    this.op = "upsert";
    this.returning = false;
    this.payload = (Array.isArray(rows) ? rows : [rows]) as AnyRow[];
    this.conflict = (opts.onConflict ?? "")
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    this.ignoreDup = !!opts.ignoreDuplicates;
    return this as unknown as Query<K, null>;
  }
  update(patch: Upd<K>): Query<K, null> {
    this.op = "update";
    this.returning = false;
    this.patch = patch as AnyRow;
    return this as unknown as Query<K, null>;
  }
  delete(): Query<K, null> {
    this.op = "delete";
    this.returning = false;
    return this as unknown as Query<K, null>;
  }

  eq(col: string, value: unknown) {
    this.filters.push((r) => r[col] === value);
    return this;
  }
  in(col: string, values: unknown[]) {
    this.filters.push((r) => values.includes(r[col]));
    return this;
  }
  order(col: string, opts: { ascending?: boolean } = {}) {
    this.sorts.push({ col, asc: opts.ascending !== false });
    return this;
  }
  limit(n: number) {
    this.cap = n;
    return this;
  }
  range(from: number, to: number) {
    this.span = [from, to];
    return this;
  }
  single(): Query<K, Row<K>> {
    this.mode = "single";
    return this as unknown as Query<K, Row<K>>;
  }
  maybeSingle(): Query<K, Row<K> | null> {
    this.mode = "maybe";
    return this as unknown as Query<K, Row<K> | null>;
  }

  then<A = Result<D>, B = never>(
    onfulfilled?: ((value: Result<D>) => A | PromiseLike<A>) | null,
    onrejected?: ((reason: unknown) => B | PromiseLike<B>) | null,
  ): PromiseLike<A | B> {
    return this.run().then(onfulfilled, onrejected);
  }

  private async run(): Promise<Result<D>> {
    await load();
    try {
      return this.exec();
    } catch (e) {
      return { data: null as D, error: { message: e instanceof Error ? e.message : String(e) } };
    }
  }

  private exec(): Result<D> {
    const rows = (data[this.table] ??= []);
    const key = this.table === "reader_settings" ? ["user_id"] : ["id"];
    const same = (a: AnyRow, b: AnyRow, cols: string[]) =>
      cols.every((c) => a[c] != null && a[c] === b[c]);
    let touched: AnyRow[] = [];

    if (this.op === "insert") {
      for (const p of this.payload) {
        const row = { ...DEFAULTS[this.table](), ...p };
        if (this.table === "books" && !row["title"]) throw new Error("A book needs a title.");
        if (
          this.table === "books" &&
          row["goodreads_id"] &&
          rows.some((r) => same(r, row, ["goodreads_id"]))
        )
          throw new Error("That book is already in your library.");
        if (this.table === "custom_shelves" && rows.some((r) => r["name"] === row["name"]))
          throw new Error("You already have a shelf with that name.");
        if (this.table === "reader_settings" && rows.some((r) => r["user_id"] === row["user_id"]))
          throw new Error("Settings already exist.");
        rows.push(row);
        touched.push(row);
      }
    } else if (this.op === "upsert") {
      const cols = this.conflict.length ? this.conflict.filter((c) => c !== "user_id") : key;
      for (const p of this.payload) {
        const hit = rows.find((r) =>
          same(r, { ...DEFAULTS[this.table](), ...p }, cols.length ? cols : key),
        );
        if (hit) {
          if (!this.ignoreDup) Object.assign(hit, p);
          touched.push(hit);
        } else {
          const row = { ...DEFAULTS[this.table](), ...p };
          rows.push(row);
          touched.push(row);
        }
      }
    } else {
      const hits = rows.filter((r) => this.filters.every((f) => f(r)));
      if (this.op === "update") {
        for (const r of hits) Object.assign(r, this.patch);
        touched = hits;
      } else if (this.op === "delete") {
        const gone = new Set(hits);
        data[this.table] = rows.filter((r) => !gone.has(r));
        if (this.table === "books") {
          const ids = new Set(hits.map((h) => h["id"]));
          data["quotes"] = (data["quotes"] ?? []).filter((q) => !ids.has(q["book_id"]));
          for (const s of data["reading_sessions"] ?? [])
            if (ids.has(s["book_id"])) s["book_id"] = null;
        }
        touched = hits;
      } else {
        touched = hits;
      }
    }
    if (this.op !== "select") scheduleSave();

    let out = touched;
    if (this.op === "select" || this.returning) {
      for (const { col, asc } of [...this.sorts].reverse()) {
        out = [...out].sort((a, b) => {
          const x = a[col];
          const y = b[col];
          if (x === y) return 0;
          if (x == null) return asc ? 1 : -1;
          if (y == null) return asc ? -1 : 1;
          return (x < y ? -1 : 1) * (asc ? 1 : -1);
        });
      }
      if (this.span) out = out.slice(this.span[0], this.span[1] + 1);
      if (this.cap != null) out = out.slice(0, this.cap);
      out = out.map((r) => ({ ...r }));
    } else {
      return { data: null as D, error: null };
    }
    if (this.mode === "single") {
      if (out.length !== 1) return { data: null as D, error: { message: "Expected one row." } };
      return { data: out[0] as D, error: null };
    }
    if (this.mode === "maybe") return { data: (out[0] ?? null) as D, error: null };
    return { data: out as D, error: null };
  }
}

export const db = {
  from<K extends TableName>(table: K): Query<K, Row<K>[]> {
    return new Query<K, Row<K>[]>(table);
  },
};

/** Everything in the library, as one JSON file the person can keep as a backup. */
export async function exportLibrary(): Promise<string> {
  await load();
  const spines = await exportSpines();
  return JSON.stringify({ version: 1, exportedAt: now(), tables: data, spines } satisfies Dump & {
    exportedAt: string;
    spines: Record<string, string>;
  });
}

export async function importLibrary(json: string): Promise<number> {
  const dump = JSON.parse(json) as Dump & { spines?: Record<string, string> };
  if (dump.version !== 1 || typeof dump.tables !== "object")
    throw new Error("That isn't a library backup file.");
  await load();
  data = { ...empty(), ...dump.tables };
  await saveNow();
  await importSpines(dump.spines ?? {});
  return (data["books"] ?? []).length;
}

// ---------- spine photos (private images kept next to the data) ----------

const SPINES = "grimoire-local-spines";
type SpineMap = Record<string, Blob>;
export async function putSpine(path: string, blob: Blob) {
  const all = (await get<SpineMap>(SPINES)) ?? {};
  all[path] = blob;
  await set(SPINES, all);
}
export async function getSpine(path: string): Promise<Blob | null> {
  return ((await get<SpineMap>(SPINES)) ?? {})[path] ?? null;
}
export async function removeSpine(path: string) {
  const all = (await get<SpineMap>(SPINES)) ?? {};
  delete all[path];
  await set(SPINES, all);
}
const toDataUrl = (b: Blob) =>
  new Promise<string>((res, rej) => {
    const r = new FileReader();
    r.onload = () => res(String(r.result));
    r.onerror = () => rej(r.error);
    r.readAsDataURL(b);
  });
async function exportSpines(): Promise<Record<string, string>> {
  const all = (await get<SpineMap>(SPINES)) ?? {};
  const out: Record<string, string> = {};
  for (const [p, b] of Object.entries(all)) out[p] = await toDataUrl(b);
  return out;
}
async function importSpines(map: Record<string, string>) {
  const all: SpineMap = {};
  for (const [p, url] of Object.entries(map)) all[p] = await (await fetch(url)).blob();
  await set(SPINES, all);
}
