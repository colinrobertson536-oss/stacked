import type { Book } from "@/lib/library";
import type { OLResult } from "@/lib/openlibrary";
import { readTraits } from "@/lib/tags";

/** A book suggestion on a Discover card. `because` names the loved book that led to it. */
export type Pick = OLResult & {
  rating: number | null;
  ratingCount: number;
  workKey: string;
  because?: string;
};

const GENRE_SUBJECT: Record<string, string> = {
  fantasy: "fantasy",
  romance: "romance",
  romantasy: 'subject:"fantasy" subject:"romance"',
  thriller: "thriller",
  mystery: "mystery",
  horror: "horror",
  "sci-fi": "science fiction",
  contemporary: "contemporary fiction",
  historical: "historical fiction",
  literary: "literary fiction",
  "young adult": "young adult fiction",
  classics: "classic literature",
  memoir: "biography",
  "self-help": "self-help",
  poetry: "poetry",
};

export const MOOD_SUBJECT: Record<string, string> = {
  adventurous: "adventure",
  challenging: "literary fiction",
  dark: 'subject:"fantasy" subject:"dark"',
  emotional: "love stories",
  funny: "humor",
  hopeful: "friendship",
  informative: "history",
  inspiring: "inspirational",
  lighthearted: "humorous fiction",
  mysterious: "mystery",
  reflective: "philosophy",
  relaxing: "cozy mystery",
  romantic: "romance",
  sad: "grief",
  tense: "suspense",
};

const DEFAULT_SEEDS = ['subject:"fantasy" subject:"romance"', "magic", "romance", "dark fantasy"];

function top<T>(xs: T[], n: number): T[] {
  const m = new Map<T, number>();
  xs.forEach((x) => m.set(x, (m.get(x) ?? 0) + 1));
  return [...m.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, n)
    .map(([k]) => k);
}

/** Subjects to search for, from what she reads and how it felt. */
export function tasteSeeds(books: Book[]): string[] {
  const liked = books.filter(
    (b) => b.status === "read" && (b.rating === null || Number(b.rating) >= 3.5),
  );
  const pool = liked.length ? liked : books;
  const traits = pool.map((b) => readTraits(b.genres));
  const genres = top(
    traits.flatMap((t) => t.genres).filter((g) => GENRE_SUBJECT[g]),
    3,
  ).map((g) => GENRE_SUBJECT[g]!);
  const moods = top(
    traits.flatMap((t) => t.moods).filter((m) => MOOD_SUBJECT[m]),
    2,
  ).map((m) => MOOD_SUBJECT[m]!);
  const seeds = [...new Set([...genres, ...moods])];
  return seeds.length ? seeds : DEFAULT_SEEDS;
}

export function favoriteAuthors(books: Book[]): string[] {
  const liked = books.filter(
    (b) => b.status === "read" && (b.rating === null || Number(b.rating) >= 4),
  );
  return top(liked.map((b) => b.author.split(",")[0]!.trim()).filter(Boolean), 5);
}

const FIELDS =
  "key,title,author_name,isbn,cover_i,number_of_pages_median,first_publish_year,subject,ratings_average,ratings_count";

type Doc = {
  key: string;
  title?: string;
  author_name?: string[];
  isbn?: string[];
  cover_i?: number;
  number_of_pages_median?: number;
  first_publish_year?: number;
  subject?: string[];
  ratings_average?: number;
  ratings_count?: number;
};

function toPick(d: Doc): Pick | null {
  if (!d.title || !d.cover_i) return null;
  return {
    key: d.key,
    workKey: d.key,
    title: d.title,
    author: d.author_name?.slice(0, 2).join(", ") ?? "",
    isbn: d.isbn?.find((i) => i.length === 10) ?? null,
    isbn13: d.isbn?.find((i) => i.length === 13) ?? null,
    cover_url: `https://covers.openlibrary.org/b/id/${d.cover_i}-L.jpg`,
    page_count: d.number_of_pages_median ?? null,
    year: d.first_publish_year ?? null,
    subjects: (d.subject ?? []).slice(0, 40),
    rating: d.ratings_average ? Math.round(d.ratings_average * 10) / 10 : null,
    ratingCount: d.ratings_count ?? 0,
  };
}

async function search(q: string, page: number, minRatings: number): Promise<Pick[]> {
  // Only well-loved English editions; Open Library's "top rated" otherwise surfaces obscure titles.
  const full = `${q} ratings_count:[${minRatings} TO *] language:eng`;
  const url = `https://openlibrary.org/search.json?q=${encodeURIComponent(full)}&sort=rating&fields=${FIELDS}&limit=40&page=${page}`;
  const res = await fetch(url);
  if (!res.ok) return [];
  const json = (await res.json()) as { docs: Doc[] };
  return json.docs.map(toPick).filter((p): p is Pick => !!p);
}

export function normalizeTitle(t: string) {
  return t
    .toLowerCase()
    .replace(/\(.*?\)|\[.*?\]/g, "")
    .replace(/[:;].*$/, "")
    .replace(/^(the|a|an)\s+/, "")
    .replace(/[^\p{L}\p{N}]+/gu, "");
}

/** A shuffled, well-rated deck for the given seeds, skipping books she already has or passed on. */
export async function buildDeck(opts: {
  subjects?: string[];
  authors?: string[];
  page: number;
  exclude: Set<string>;
  skipped: Set<string>;
}): Promise<Pick[]> {
  const subjectQ = (s: string) => (s.includes(":") ? s : `subject:"${s}"`);
  const queries = [
    ...(opts.subjects ?? []).map((s) => ({ q: subjectQ(s), min: 40 })),
    ...(opts.authors ?? []).map((a) => ({ q: `author:"${a}"`, min: 3 })),
  ].slice(0, 5);
  const results = (
    await Promise.all(queries.map(({ q, min }) => search(q, opts.page, min)))
  ).flat();
  const seen = new Set<string>();
  const minCount = 0;
  const deck = results.filter((p) => {
    const t = normalizeTitle(p.title);
    if (
      seen.has(p.key) ||
      opts.exclude.has(t) ||
      opts.skipped.has(p.key) ||
      p.ratingCount < minCount
    )
      return false;
    seen.add(p.key);
    return true;
  });
  // Interleave seeds and mix lightly so the deck feels varied but stays strong.
  return deck
    .map((p) => ({ p, s: (p.rating ?? 3.5) + Math.random() * 1.2 }))
    .sort((a, b) => b.s - a.s)
    .map((x) => x.p);
}

const descCache = new Map<string, string>();
/** The work's description from Open Library (first couple of sentences). */
export async function describe(workKey: string): Promise<string> {
  if (descCache.has(workKey)) return descCache.get(workKey)!;
  try {
    const res = await fetch(`https://openlibrary.org${workKey}.json`);
    const json = (await res.json()) as { description?: string | { value: string } };
    const raw =
      typeof json.description === "string" ? json.description : (json.description?.value ?? "");
    const clean = raw
      .replace(/\r/g, "")
      .split(/\n-{3,}|\n\n\(|\n\n\[/)[0]!
      .replace(/\[(.*?)\]\(.*?\)/g, "$1")
      .trim();
    descCache.set(workKey, clean);
    return clean;
  } catch {
    return "";
  }
}

const SKIP_KEY = "grimoire-discover-skipped";
export function loadSkipped(): Set<string> {
  try {
    return new Set(JSON.parse(localStorage.getItem(SKIP_KEY) ?? "[]") as string[]);
  } catch {
    return new Set();
  }
}
export function saveSkipped(s: Set<string>) {
  localStorage.setItem(SKIP_KEY, JSON.stringify([...s].slice(-2000)));
}

/* ---------------- "Because you loved …" from her own (e.g. Goodreads-imported) favorites ---------------- */

const BROAD = new Set([
  "fiction",
  "fantasy",
  "romance",
  "historical fiction",
  "general",
  "literary",
  "historical",
  "young adult fiction",
  "juvenile fiction",
  "science fiction",
  "thriller",
  "mystery",
]);
const NOISE =
  /^(nyt:|new york times|accessible book|protected daisy|in library|large type|open library|reading level|award|staff picks|lending library|american literature|english literature|fiction, general|fiction in english)/i;

/** The two most telling subjects of a work: specific ones first (e.g. "Mythology", "Retellings"), then a broad one. */
export function keySubjects(subjects: string[], title: string): string[] {
  const t = title.toLowerCase();
  const clean = subjects.filter(
    (s) =>
      s.length < 32 &&
      !NOISE.test(s) &&
      !/[0-9/]|--|\(|:/.test(s) &&
      !s.toLowerCase().includes(t) &&
      !t.includes(s.toLowerCase()),
  );
  const specific = clean.filter((s) => !BROAD.has(s.toLowerCase()) && !/^fiction/i.test(s));
  const broad = clean.filter((s) => BROAD.has(s.toLowerCase()) && s.toLowerCase() !== "fiction");
  return [...specific.slice(0, 2), ...broad].slice(0, 2);
}

/** Her best-loved books: highest rated reads first, most recent breaking ties. */
export function lovedBooks(books: Book[], n = 6): Book[] {
  return books
    .filter((b) => b.status === "read" && (b.rating === null ? b.favorite : Number(b.rating) >= 4))
    .sort(
      (a, b) =>
        Number(b.rating ?? 4) - Number(a.rating ?? 4) ||
        (b.date_finished ?? "").localeCompare(a.date_finished ?? ""),
    )
    .slice(0, n);
}

const SUBJ_KEY = "grimoire-discover-subjects";
function subjCache(): Record<string, string[]> {
  try {
    return JSON.parse(localStorage.getItem(SUBJ_KEY) ?? "{}") as Record<string, string[]>;
  } catch {
    return {};
  }
}

async function subjectsFor(b: Book): Promise<string[]> {
  const cache = subjCache();
  if (cache[b.id]) return cache[b.id]!;
  const q = `title:"${b.title.replace(/"/g, "")}"${b.author ? ` author:"${b.author.split(",")[0]!.replace(/"/g, "")}"` : ""}`;
  try {
    const res = await fetch(
      `https://openlibrary.org/search.json?q=${encodeURIComponent(q)}&fields=subject&limit=1`,
    );
    const json = (await res.json()) as { docs: { subject?: string[] }[] };
    const subs = keySubjects(json.docs[0]?.subject ?? [], b.title);
    localStorage.setItem(SUBJ_KEY, JSON.stringify({ ...cache, [b.id]: subs }));
    return subs;
  } catch {
    return [];
  }
}

/** Cards inspired by each loved book, labeled with the book that inspired them. */
export async function becauseYouLoved(
  books: Book[],
  page: number,
  exclude: Set<string>,
  skipped: Set<string>,
): Promise<Pick[]> {
  const loved = lovedBooks(books);
  const groups = await Promise.all(
    loved.map(async (b) => {
      const subs = await subjectsFor(b);
      if (!subs.length) return [];
      const q = subs.map((s) => `subject:"${s}"`).join(" ");
      const picks = await search(q, page, 30);
      return picks.slice(0, 12).map((p) => ({ ...p, because: b.title }));
    }),
  );
  // Round-robin so each loved book gets a turn near the top of the deck.
  const out: Pick[] = [];
  const seen = new Set<string>();
  for (let i = 0; i < 12; i++)
    for (const g of groups) {
      const p = g[i];
      if (!p || seen.has(p.key) || exclude.has(normalizeTitle(p.title)) || skipped.has(p.key))
        continue;
      seen.add(p.key);
      out.push(p);
    }
  return out;
}
