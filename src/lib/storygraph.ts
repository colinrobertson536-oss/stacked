import {
  cleanDate,
  cleanIsbn,
  coverForIsbn,
  parseCsv,
  type BookInsert,
  type GoodreadsParse,
} from "@/lib/goodreads";
import { MOODS, writeTraits } from "@/lib/tags";

/** True when a CSV header row looks like a StoryGraph export. */
export function isStoryGraphHeader(header: string[]): boolean {
  const h = header.map((x) => x.trim());
  return h.includes("Read Status") && (h.includes("Moods") || h.includes("ISBN/UID"));
}

const STATUS: Record<string, string> = {
  read: "read",
  "currently-reading": "currently-reading",
  "to-read": "to-read",
  "did-not-finish": "dnf",
  paused: "currently-reading",
};

function formatOf(raw: string): string | null {
  const f = raw.toLowerCase();
  if (f.includes("audio")) return "audio";
  if (f.includes("digital") || f.includes("ebook") || f.includes("kindle")) return "ebook";
  if (f.includes("paperback") || f.includes("hardcover") || f.includes("physical"))
    return "physical";
  return null;
}

/** Stable per-book key so re-importing the same StoryGraph file updates instead of duplicating. */
function sgKey(isbn: string | null, title: string, author: string): string {
  if (isbn) return `sg:${isbn}`;
  return `sg:${`${title}|${author}`.toLowerCase().replace(/[^\p{L}\p{N}|]+/gu, "")}`.slice(0, 200);
}

export function mapStoryGraphCsv(text: string): GoodreadsParse {
  const grid = parseCsv(text);
  const header = (grid[0] ?? []).map((h) => h.trim());
  const col = (name: string) => header.indexOf(name);
  /** Case-insensitive prefix match, so small header wording changes still import. */
  const colLike = (prefix: string) =>
    header.findIndex((h) => h.toLowerCase().startsWith(prefix.toLowerCase()));
  const idx = {
    title: col("Title"),
    authors: col("Authors"),
    isbn: col("ISBN/UID"),
    format: col("Format"),
    status: col("Read Status"),
    added: col("Date Added"),
    lastRead: col("Last Date Read"),
    readCount: col("Read Count"),
    moods: col("Moods"),
    pace: col("Pace"),
    rating: col("Star Rating"),
    review: col("Review"),
    tags: col("Tags"),
    owned: col("Owned?"),
    datesRead: colLike("Dates Read"),
    drive: colLike("Character- or Plot"),
    dev: colLike("Strong Character"),
    loveable: colLike("Loveable"),
    diverse: colLike("Diverse"),
    flawed: colLike("Flawed"),
    warnings: colLike("Content Warnings"),
  };
  if (idx.title < 0)
    throw new Error("This doesn't look like a StoryGraph export (no Title column).");
  const get = (r: string[], i: number) => (i >= 0 ? (r[i] ?? "").trim() : "");
  const moodKeys = new Set<string>(MOODS.map((m) => m.key));
  const books: BookInsert[] = [];
  const shelves = new Set<string>();
  let skipped = 0;

  for (const r of grid.slice(1)) {
    const title = get(r, idx.title);
    if (!title) {
      skipped++;
      continue;
    }
    const author = get(r, idx.authors).split(",")[0]?.trim() ?? "";
    const rawIsbn = cleanIsbn(get(r, idx.isbn));
    const isbn = rawIsbn && /^\d{9}[\dX](\d{3})?$/.test(rawIsbn) ? rawIsbn : null;
    const status = STATUS[get(r, idx.status).toLowerCase()] ?? "to-read";
    const moods = get(r, idx.moods)
      .split(",")
      .map((m) => m.trim().toLowerCase())
      .filter((m) => moodKeys.has(m));
    const pace = get(r, idx.pace).toLowerCase();
    const tags = get(r, idx.tags)
      .split(",")
      .map((t) => t.trim())
      .filter(Boolean);
    tags.forEach((t) => shelves.add(t));
    const rating = Number(get(r, idx.rating));
    const added = cleanDate(get(r, idx.added));
    const lastRead = cleanDate(get(r, idx.lastRead));
    const firstStart = cleanDate(get(r, idx.datesRead).match(/\d{4}[/-]\d{1,2}[/-]\d{1,2}/)?.[0]);
    const yesNo = (i: number) => {
      const v = get(r, i).toLowerCase();
      return v.startsWith("yes") ? "yes" : v.startsWith("no") ? "no" : v ? "mixed" : null;
    };
    const sgTags: string[] = [];
    const drive = get(r, idx.drive).toLowerCase();
    if (drive)
      sgTags.push(
        `sg:drive=${drive.includes("character") && drive.includes("plot") ? "mix" : drive.includes("character") ? "character" : drive.includes("plot") ? "plot" : "mix"}`,
      );
    (
      [
        ["dev", idx.dev],
        ["loveable", idx.loveable],
        ["diverse", idx.diverse],
        ["flawed", idx.flawed],
      ] as const
    ).forEach(([k, i]) => {
      const v = yesNo(i);
      if (v) sgTags.push(`sg:${k}=${v}`);
    });
    get(r, idx.warnings)
      .split(/[,;]/)
      .map((w) =>
        w
          .replace(/\(.*?\)/g, "")
          .trim()
          .toLowerCase(),
      )
      .filter((w) => w && w.length < 40)
      .slice(0, 20)
      .forEach((w) => sgTags.push(`cw:${w}`));
    books.push({
      title,
      author,
      isbn: isbn && isbn.length === 10 ? isbn : null,
      isbn13: isbn && isbn.length === 13 ? isbn : null,
      cover_url: coverForIsbn(isbn),
      status,
      rating: rating > 0 ? Math.round(rating * 2) / 2 : null,
      review: get(r, idx.review) || null,
      date_finished: status === "read" ? lastRead : null,
      date_started: firstStart,
      date_added: added ? `${added}T12:00:00Z` : new Date().toISOString(),
      custom_shelves: tags,
      genres: writeTraits({
        moods,
        pace: ["slow", "medium", "fast"].includes(pace) ? pace : null,
        type: null,
        genres: [],
        format: formatOf(get(r, idx.format)),
        owned: /^(yes|true)$/i.test(get(r, idx.owned)),
        reads: Number(get(r, idx.readCount)) || 0,
        extra: sgTags,
      }),
      goodreads_id: sgKey(isbn, title, author),
    });
  }
  return { books, customShelves: [...shelves], skipped };
}
