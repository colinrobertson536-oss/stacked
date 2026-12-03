import { genresFromSubjects, writeTraits } from "@/lib/tags";
import type { BookInsert } from "@/lib/goodreads";

export type OLResult = {
  key: string;
  title: string;
  author: string;
  isbn: string | null;
  isbn13: string | null;
  cover_url: string | null;
  page_count: number | null;
  year: number | null;
  subjects: string[];
};

type OLDoc = {
  key: string;
  title?: string;
  author_name?: string[];
  isbn?: string[];
  cover_i?: number;
  number_of_pages_median?: number;
  first_publish_year?: number;
  subject?: string[];
};

const FIELDS =
  "key,title,author_name,isbn,cover_i,number_of_pages_median,first_publish_year,subject";

async function olQuery(param: string, signal?: AbortSignal): Promise<OLDoc[]> {
  const res = await fetch(
    `https://openlibrary.org/search.json?${param}&fields=${FIELDS}&limit=20`,
    signal ? { signal } : {},
  );
  if (!res.ok) throw new Error("The library spirits are quiet right now. Try again in a moment.");
  return ((await res.json()) as { docs: OLDoc[] }).docs;
}

/** Pull an ISBN or a searchable phrase out of a pasted Amazon / Apple Books / Goodreads / Bookshop link. */
export function queryFromLink(raw: string): string | null {
  let url: URL;
  try {
    url = new URL(raw.trim());
  } catch {
    return null;
  }
  const path = decodeURIComponent(url.pathname);
  const isbn13 = path.match(/97[89]\d{10}/)?.[0];
  if (isbn13) return isbn13;
  const asin = path.match(/\/(?:dp|gp\/product|product)\/(\d{9}[\dX])(?:[/?]|$)/i)?.[1];
  if (asin) return asin;
  const slug =
    path.match(/\/book\/show\/\d+[.-]([^/?]+)/)?.[1] ?? // goodreads
    path.match(/\/book\/([^/]+)\/id\d+/)?.[1] ?? // apple books
    path.match(/\/([^/]+)\/(?:dp|gp)\//)?.[1] ?? // amazon title slug
    path
      .split("/")
      .filter(Boolean)
      .sort((a, b) => b.length - a.length)[0];
  if (!slug) return null;
  const words = slug
    .replace(/[-_+.]+/g, " ")
    .replace(/\b\d+\b/g, "")
    .trim();
  return words.length > 2 ? words : null;
}

export async function searchOpenLibrary(query: string, signal?: AbortSignal): Promise<OLResult[]> {
  let q = query.trim();
  if (q.length < 2) return [];
  if (/^https?:\/\//i.test(q)) q = queryFromLink(q) ?? q;
  const digits = q.replace(/[-\s]/g, "");
  const isIsbn = /^\d{9}[\dXx](\d{3})?$/.test(digits);
  let docs = await olQuery(isIsbn ? `isbn=${digits}` : `q=${encodeURIComponent(q)}`, signal);
  if (docs.length === 0 && !isIsbn) {
    // Typo-tolerant retry: fuzzy-match each word (e.g. "harry poter" → "harry potter").
    const fuzzy = q
      .split(/\s+/)
      .filter((w) => w.length > 2)
      .map((w) => `${w.replace(/[^\p{L}\p{N}]/gu, "")}~1`)
      .join(" ");
    if (fuzzy) docs = await olQuery(`q=${encodeURIComponent(fuzzy)}`, signal);
  }
  return docs
    .filter((d) => d.title)
    .map((d) => {
      const isbn13 = d.isbn?.find((i) => i.length === 13) ?? null;
      const isbn = d.isbn?.find((i) => i.length === 10) ?? null;
      return {
        key: d.key,
        title: d.title ?? "",
        author: d.author_name?.slice(0, 2).join(", ") ?? "",
        isbn,
        isbn13,
        cover_url: d.cover_i ? `https://covers.openlibrary.org/b/id/${d.cover_i}-M.jpg` : null,
        page_count: d.number_of_pages_median ?? null,
        year: d.first_publish_year ?? null,
        subjects: (d.subject ?? []).slice(0, 40),
      };
    });
}

export function olToInsert(r: OLResult, status: string): BookInsert {
  const { genres, type } = genresFromSubjects(r.subjects);
  return {
    title: r.title,
    author: r.author,
    isbn: r.isbn,
    isbn13: r.isbn13,
    cover_url: r.cover_url,
    ol_key: r.key,
    page_count: r.page_count,
    status,
    genres: writeTraits({ moods: [], pace: null, type, genres }),
    date_started: status === "currently-reading" ? new Date().toISOString().slice(0, 10) : null,
  };
}
