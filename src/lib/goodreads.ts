import type { Database } from "@/lib/db/types";

export type BookInsert = Database["public"]["Tables"]["books"]["Insert"];

/** RFC4180-ish CSV parser: quoted fields, escaped quotes, embedded newlines. */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let inQuotes = false;
  const src = text.replace(/^\uFEFF/, "");
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (inQuotes) {
      if (c === '"') {
        if (src[i + 1] === '"') {
          field += '"';
          i++;
        } else inQuotes = false;
      } else field += c;
    } else if (c === '"') inQuotes = true;
    else if (c === ",") {
      row.push(field);
      field = "";
    } else if (c === "\n" || c === "\r") {
      if (c === "\r" && src[i + 1] === "\n") i++;
      row.push(field);
      field = "";
      if (row.some((f) => f !== "")) rows.push(row);
      row = [];
    } else field += c;
  }
  row.push(field);
  if (row.some((f) => f !== "")) rows.push(row);
  return rows;
}

/** Goodreads wraps ISBNs as ="0123456789". */
export function cleanIsbn(raw: string | undefined): string | null {
  if (!raw) return null;
  const v = raw.replace(/[="\s]/g, "");
  return v.length > 0 ? v : null;
}

/** "2023/05/14" -> "2023-05-14" */
export function cleanDate(raw: string | undefined): string | null {
  if (!raw) return null;
  const m = raw.trim().match(/^(\d{4})[/-](\d{1,2})[/-](\d{1,2})/);
  if (!m) return null;
  return `${m[1]}-${m[2]!.padStart(2, "0")}-${m[3]!.padStart(2, "0")}`;
}

/** "The Name of the Wind (The Kingkiller Chronicle, #1)" -> title + series */
export function splitSeries(rawTitle: string): {
  title: string;
  series_name: string | null;
  series_number: number | null;
} {
  const m = rawTitle.match(/^(.*?)\s*\(([^()]+?),?\s*#(\d+(?:\.\d+)?)[^()]*\)\s*$/);
  if (!m) return { title: rawTitle.trim(), series_name: null, series_number: null };
  return { title: m[1]!.trim(), series_name: m[2]!.trim(), series_number: Number(m[3]) };
}

const STANDARD = new Set(["read", "currently-reading", "to-read"]);
const DNF_NAMES = new Set(["dnf", "did-not-finish", "abandoned", "did-not-finish-dnf"]);

export function shelfToStatus(exclusive: string): string {
  const s = exclusive.trim().toLowerCase();
  if (STANDARD.has(s)) return s;
  if (DNF_NAMES.has(s)) return "dnf";
  return "to-read";
}

export function coverForIsbn(isbn: string | null): string | null {
  return isbn ? `https://covers.openlibrary.org/b/isbn/${isbn}-M.jpg?default=false` : null;
}

export type GoodreadsParse = { books: BookInsert[]; customShelves: string[]; skipped: number };

export function mapGoodreadsCsv(text: string): GoodreadsParse {
  const grid = parseCsv(text);
  const header = (grid[0] ?? []).map((h) => h.trim());
  const col = (name: string) => header.indexOf(name);
  const idx = {
    id: col("Book Id"),
    title: col("Title"),
    author: col("Author"),
    isbn: col("ISBN"),
    isbn13: col("ISBN13"),
    rating: col("My Rating"),
    pages: col("Number of Pages"),
    dateRead: col("Date Read"),
    dateAdded: col("Date Added"),
    exclusive: col("Exclusive Shelf"),
    shelves: col("Bookshelves"),
    review: col("My Review"),
  };
  if (idx.title < 0)
    throw new Error("This doesn't look like a Goodreads export (no Title column).");
  const get = (r: string[], i: number) => (i >= 0 ? (r[i] ?? "").trim() : "");
  const books: BookInsert[] = [];
  const shelves = new Set<string>();
  let skipped = 0;
  for (const r of grid.slice(1)) {
    const rawTitle = get(r, idx.title);
    if (!rawTitle) {
      skipped++;
      continue;
    }
    const exclusive = get(r, idx.exclusive) || "to-read";
    const status = shelfToStatus(exclusive);
    const custom = get(r, idx.shelves)
      .split(",")
      .map((s) => s.trim())
      .filter((s) => s && !STANDARD.has(s.toLowerCase()) && !DNF_NAMES.has(s.toLowerCase()));
    if (
      !STANDARD.has(exclusive.toLowerCase()) &&
      !DNF_NAMES.has(exclusive.toLowerCase()) &&
      !custom.includes(exclusive)
    ) {
      custom.push(exclusive);
    }
    custom.forEach((s) => shelves.add(s));
    const isbn = cleanIsbn(get(r, idx.isbn));
    const isbn13 = cleanIsbn(get(r, idx.isbn13));
    const ratingNum = Number(get(r, idx.rating));
    const pages = Number(get(r, idx.pages));
    const dateRead = cleanDate(get(r, idx.dateRead));
    const dateAdded = cleanDate(get(r, idx.dateAdded));
    const { title, series_name, series_number } = splitSeries(rawTitle);
    const review = get(r, idx.review).replace(/<br\s*\/?>/gi, "\n");
    const goodreadsId = get(r, idx.id);
    books.push({
      title,
      author: get(r, idx.author),
      isbn,
      isbn13,
      cover_url: coverForIsbn(isbn13 ?? isbn),
      rating: ratingNum > 0 ? ratingNum : null,
      page_count: pages > 0 ? pages : null,
      current_page: status === "read" && pages > 0 ? pages : 0,
      status,
      date_finished: status === "read" ? dateRead : null,
      date_added: dateAdded ? `${dateAdded}T12:00:00Z` : new Date().toISOString(),
      review: review || null,
      series_name,
      series_number,
      custom_shelves: custom,
      goodreads_id: goodreadsId || null,
    });
  }
  return { books, customShelves: [...shelves], skipped };
}
