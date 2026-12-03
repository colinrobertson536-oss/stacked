import type { Book } from "@/lib/library";
import type { BookInsert, GoodreadsParse } from "@/lib/goodreads";
import { cleanDate, parseCsv } from "@/lib/goodreads";

/**
 * Films and TV shows are stored in the books table (no schema change):
 *   genres: "media:movie" | "media:tv", "year:2023", plus genres/moods like books
 *   author: director (film) or network (show) · page_count: runtime in minutes
 *   status: to-read = Watchlist, currently-reading = Watching, read = Watched, dnf = Stopped
 *   date_finished: watched date · ol_key: "wiki:<page>" | "tvmaze:<id>" · goodreads_id: "lb:<uri>" (Letterboxd)
 */
export type MediaKind = "movie" | "tv";

export const MEDIA_STATUSES = [
  { key: "currently-reading", label: "Watching", glyph: "▶︎" },
  { key: "read", label: "Watched", glyph: "✦" },
  { key: "to-read", label: "Watchlist", glyph: "✧" },
  { key: "dnf", label: "Stopped", glyph: "⏹" },
] as const;

export function mediaKind(b: Pick<Book, "genres">): MediaKind | null {
  const t = b.genres.find((x) => x.startsWith("media:"));
  return t === "media:movie" ? "movie" : t === "media:tv" ? "tv" : null;
}

export function mediaYear(b: Pick<Book, "genres">): number | null {
  const t = b.genres.find((x) => x.startsWith("year:"));
  return t ? Number(t.slice(5)) || null : null;
}

export function mediaStatusLabel(key: string): string {
  return MEDIA_STATUSES.find((s) => s.key === key)?.label ?? key;
}

export type MediaResult = {
  kind: MediaKind;
  key: string;
  title: string;
  year: number | null;
  by: string;
  poster: string | null;
  runtime: number | null;
  genres: string[];
  blurb: string;
};

const WIKI = "https://en.wikipedia.org/w/api.php";

/** Films from Wikipedia: title, year and director from the page description, poster from its infobox image. */
export async function searchFilms(query: string, signal?: AbortSignal): Promise<MediaResult[]> {
  const q = query.trim();
  if (q.length < 2) return [];
  const params = new URLSearchParams({
    action: "query",
    format: "json",
    origin: "*",
    generator: "search",
    gsrsearch: `${q} film`,
    gsrlimit: "12",
    prop: "pageimages|description",
    piprop: "thumbnail",
    pithumbsize: "400",
    pilicense: "any",
  });
  const res = await fetch(`${WIKI}?${params}`, signal ? { signal } : {});
  if (!res.ok) throw new Error("The film archive is quiet right now. Try again in a moment.");
  const json = (await res.json()) as {
    query?: {
      pages?: Record<
        string,
        { title: string; index: number; description?: string; thumbnail?: { source: string } }
      >;
    };
  };
  return Object.values(json.query?.pages ?? {})
    .sort((a, b) => a.index - b.index)
    .filter(
      (p) =>
        /\bfilm\b/i.test(p.description ?? "") &&
        !/score|soundtrack|album|song|series|franchise/i.test(p.description ?? ""),
    )
    .map((p) => {
      const d = p.description ?? "";
      const year = Number(d.match(/\b(18|19|20)\d{2}\b/)?.[0]) || null;
      const by = d.match(/(?:directed by|film by|by)\s+(.+)$/i)?.[1]?.trim() ?? "";
      return {
        kind: "movie" as const,
        key: `wiki:${p.title}`,
        title: p.title.replace(/\s*\((?:\d{4}\s+)?(?:[\w-]+\s+)?film\)\s*$/i, ""),
        year,
        by,
        poster: p.thumbnail?.source?.replace(/\?.*$/, "") ?? null,
        runtime: null,
        genres: [],
        blurb: d,
      };
    });
}

type TvMazeShow = {
  id: number;
  name: string;
  premiered: string | null;
  genres: string[];
  averageRuntime: number | null;
  network: { name: string } | null;
  webChannel: { name: string } | null;
  image: { medium: string; original: string } | null;
};

/** TV shows from TVmaze (free, no key). */
export async function searchShows(query: string, signal?: AbortSignal): Promise<MediaResult[]> {
  const q = query.trim();
  if (q.length < 2) return [];
  const res = await fetch(
    `https://api.tvmaze.com/search/shows?q=${encodeURIComponent(q)}`,
    signal ? { signal } : {},
  );
  if (!res.ok) throw new Error("The TV listings are quiet right now. Try again in a moment.");
  const json = (await res.json()) as { show: TvMazeShow }[];
  return json.slice(0, 12).map(({ show: s }) => ({
    kind: "tv" as const,
    key: `tvmaze:${s.id}`,
    title: s.name,
    year: s.premiered ? Number(s.premiered.slice(0, 4)) : null,
    by: s.network?.name ?? s.webChannel?.name ?? "",
    poster: s.image?.medium ?? null,
    runtime: s.averageRuntime,
    genres: s.genres.map((g) => g.toLowerCase()),
    blurb: [
      s.premiered?.slice(0, 4),
      s.network?.name ?? s.webChannel?.name,
      s.genres.slice(0, 2).join(", "),
    ]
      .filter(Boolean)
      .join(" · "),
  }));
}

/** The case new titles get (the last "All DVD / All VHS" choice). Every title stores its own case. */
export function defaultCase(): "dvd" | "vhs" {
  try {
    return localStorage.getItem("grimoire-case") === "vhs" ? "vhs" : "dvd";
  } catch {
    return "dvd";
  }
}

export function mediaToInsert(r: MediaResult, status: string): BookInsert {
  const today = new Date().toISOString().slice(0, 10);
  return {
    title: r.title,
    author: r.by,
    cover_url: r.poster,
    page_count: r.runtime,
    ol_key: r.key,
    status,
    genres: [
      `media:${r.kind}`,
      ...(r.year ? [`year:${r.year}`] : []),
      ...r.genres,
      `look:case=${defaultCase()}`,
    ],
    date_finished: status === "read" ? today : null,
    date_started: status === "currently-reading" ? today : null,
  };
}

/* ---------------- Letterboxd import ---------------- */

type LbRow = {
  name: string;
  year: number | null;
  uri: string;
  date: string | null;
  watched: string | null;
  rating: number | null;
  rewatch: boolean;
  review: string | null;
  tags: string[];
};

function rowsOf(text: string): Record<string, string>[] {
  const grid = parseCsv(text);
  const header = (grid[0] ?? []).map((h) => h.trim());
  return grid
    .slice(1)
    .map((r) => Object.fromEntries(header.map((h, i) => [h, (r[i] ?? "").trim()])));
}

function lbRow(r: Record<string, string>): LbRow | null {
  const name = r["Name"];
  if (!name) return null;
  const rating = Number(r["Rating"]);
  return {
    name,
    year: Number(r["Year"]) || null,
    uri: r["Letterboxd URI"] ?? "",
    date: cleanDate(r["Date"]),
    watched: cleanDate(r["Watched Date"]),
    rating: rating > 0 ? rating : null,
    rewatch: /^yes$/i.test(r["Rewatch"] ?? ""),
    review: r["Review"] || null,
    tags: (r["Tags"] ?? "")
      .split(",")
      .map((t) => t.trim())
      .filter(Boolean),
  };
}

/**
 * Merge a Letterboxd export (watched, diary, ratings, reviews, watchlist CSVs) into one row per film.
 * `files` maps a file name (e.g. "diary.csv") to its text; other files are ignored.
 */
export function mapLetterboxd(files: Record<string, string>): GoodreadsParse {
  const films = new Map<
    string,
    BookInsert & { _reads: number; _year: number | null; _tags: Set<string> }
  >();
  // Diary rows each have their own URI, so match films by title + year.
  const keyOf = (r: LbRow) => `${r.name.toLowerCase()}|${r.year ?? ""}`;
  const get = (r: LbRow) => {
    const k = keyOf(r);
    let f = films.get(k);
    if (!f) {
      f = {
        title: r.name,
        author: "",
        status: "to-read",
        genres: [],
        goodreads_id: `lb:${k}`.slice(0, 250),
        date_added: r.date ? `${r.date}T12:00:00Z` : new Date().toISOString(),
        _reads: 0,
        _year: r.year,
        _tags: new Set(),
      };
      films.set(k, f);
    }
    return f;
  };
  const file = (name: string) =>
    Object.entries(files).find(([n]) => n.toLowerCase().endsWith(name))?.[1];

  for (const r of rowsOf(file("watched.csv") ?? "").map(lbRow)) {
    if (!r) continue;
    const f = get(r);
    f.status = "read";
    f.date_finished ??= r.date;
  }
  for (const r of rowsOf(file("diary.csv") ?? "").map(lbRow)) {
    if (!r) continue;
    const f = get(r);
    f.status = "read";
    const d = r.watched ?? r.date;
    if (d && (!f.date_finished || d > f.date_finished)) f.date_finished = d;
    f._reads += 1;
    if (r.rating) f.rating = r.rating;
    r.tags.forEach((t) => f._tags.add(t));
  }
  for (const r of rowsOf(file("ratings.csv") ?? "").map(lbRow)) {
    if (!r?.rating) continue;
    get(r).rating = r.rating;
  }
  for (const r of rowsOf(file("reviews.csv") ?? "").map(lbRow)) {
    if (!r?.review) continue;
    const f = get(r);
    f.review = r.review.replace(/<br\s*\/?>/gi, "\n").replace(/<[^>]+>/g, "");
    if (r.rating) f.rating = r.rating;
  }
  for (const r of rowsOf(file("watchlist.csv") ?? "").map(lbRow)) {
    if (!r) continue;
    const f = get(r);
    if (f.status !== "read") f.status = "to-read";
  }

  const books: BookInsert[] = [...films.values()].map(({ _reads, _year, _tags, ...f }) => ({
    ...f,
    genres: [
      "media:movie",
      ...(_year ? [`year:${_year}`] : []),
      ...(_reads > 1 ? [`reads:${_reads}`] : []),
      `look:case=${defaultCase()}`,
    ],
    custom_shelves: [..._tags],
  }));
  return {
    books,
    customShelves: [...new Set(books.flatMap((b) => b.custom_shelves ?? []))],
    skipped: 0,
  };
}

export function isLetterboxdFileName(name: string): boolean {
  return /(watched|diary|ratings|reviews|watchlist)\.csv$/i.test(name);
}

/** Read a Letterboxd export ZIP (or loose CSVs) in the browser. */
export async function readLetterboxdFiles(
  list: FileList | File[],
): Promise<Record<string, string>> {
  const out: Record<string, string> = {};
  for (const file of Array.from(list)) {
    if (/\.zip$/i.test(file.name)) {
      const { unzipSync, strFromU8 } = await import("fflate");
      const entries = unzipSync(new Uint8Array(await file.arrayBuffer()), {
        filter: (f) => isLetterboxdFileName(f.name) && !f.name.includes("deleted/"),
      });
      for (const [name, bytes] of Object.entries(entries)) out[name] = strFromU8(bytes);
    } else if (isLetterboxdFileName(file.name)) {
      out[file.name] = await file.text();
    }
  }
  return out;
}

/** Best Wikipedia match for an imported film, preferring the same year. */
export async function lookupFilm(title: string, year: number | null): Promise<MediaResult | null> {
  const hits = await searchFilms(year ? `${title} ${year}` : title);
  return (
    hits.find((h) => year && h.year === year && h.title.toLowerCase() === title.toLowerCase()) ??
    hits.find((h) => year && h.year === year) ??
    hits[0] ??
    null
  );
}
