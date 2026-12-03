import { createServerFn } from "@tanstack/react-start";
import { isNative } from "@/lib/native";

/**
 * Goodreads has no API any more, but every public profile has an RSS feed per shelf.
 * Browsers can't read it directly (no CORS), so the server fetches it and returns the books.
 */

export const FEED_SHELVES = ["currently-reading", "read", "to-read"] as const;
export type FeedShelf = (typeof FEED_SHELVES)[number];

export type FeedBook = {
  goodreadsId: string;
  title: string;
  author: string;
  isbn: string | null;
  image: string | null;
  pages: number | null;
  rating: number | null;
  readAt: string | null; // YYYY-MM-DD
  addedAt: string | null; // ISO
  review: string | null;
};

export const PER_PAGE = 100;

function decode(s: string): string {
  return s
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, n: string) => String.fromCodePoint(Number(n)))
    .replace(/&amp;/g, "&")
    .trim();
}

function field(item: string, tag: string): string {
  const m = item.match(new RegExp(`<${tag}(?:\\s[^>]*)?>([\\s\\S]*?)</${tag}>`));
  return m ? decode(m[1]!) : "";
}

function day(raw: string): string | null {
  if (!raw) return null;
  const d = new Date(raw);
  return Number.isNaN(d.getTime()) ? null : d.toISOString().slice(0, 10);
}

/** Pull the books out of one page of a Goodreads shelf feed. */
export function parseFeed(xml: string): FeedBook[] {
  const items = xml.match(/<item>[\s\S]*?<\/item>/g) ?? [];
  return items
    .map((item) => {
      const rating = Number(field(item, "user_rating"));
      const pages = Number(field(item, "num_pages"));
      const image = field(item, "book_large_image_url") || field(item, "book_image_url");
      const added = field(item, "user_date_added");
      const review = field(item, "user_review")
        .replace(/<br\s*\/?>/gi, "\n")
        .replace(/<[^>]+>/g, "");
      return {
        goodreadsId: field(item, "book_id"),
        title: field(item, "title"),
        author: field(item, "author_name"),
        isbn: field(item, "isbn") || null,
        image: image && !/nophoto/i.test(image) ? image.replace(/^http:/, "https:") : null,
        pages: pages > 0 ? pages : null,
        rating: rating > 0 ? rating : null,
        readAt: day(field(item, "user_read_at")),
        addedAt:
          added && !Number.isNaN(new Date(added).getTime()) ? new Date(added).toISOString() : null,
        review: review.trim() || null,
      };
    })
    .filter((b) => b.goodreadsId && b.title);
}

/** "https://www.goodreads.com/user/show/12345-sam" (or the number itself) -> "12345" */
export function goodreadsUserId(input: string): string | null {
  const s = input.trim();
  if (/^\d{1,12}$/.test(s)) return s;
  const m = s.match(
    /goodreads\.com\/(?:[a-z]{2}\/)?(?:user\/show|review\/list|review\/list_rss|user_challenges)\/(\d{1,12})/i,
  );
  return m ? m[1]! : null;
}

export const fetchGoodreadsShelf = createServerFn({ method: "GET" })
  .inputValidator((d: { userId: string; shelf: FeedShelf; page: number }) => {
    if (!/^\d{1,12}$/.test(d.userId)) throw new Error("That isn't a Goodreads profile number.");
    if (!FEED_SHELVES.includes(d.shelf)) throw new Error("Unknown shelf.");
    const page = Math.trunc(d.page);
    if (!(page >= 1 && page <= 30)) throw new Error("Bad page.");
    return { userId: d.userId, shelf: d.shelf, page };
  })
  .handler(async ({ data }) => {
    return loadFeed(data.userId, data.shelf, data.page);
  });

const PRIVATE_MESSAGE =
  "Goodreads won't share these shelves yet. In Goodreads, go to Settings → Privacy → Who can view my profile, choose Anyone, then try again. (If that's already set, check the profile link.)";

/** Download one page of a shelf's feed and read the books out of it. */
async function loadFeed(userId: string, shelf: FeedShelf, page: number): Promise<FeedBook[]> {
  const url = `https://www.goodreads.com/review/list_rss/${userId}?shelf=${shelf}&per_page=${PER_PAGE}&page=${page}`;
  const res = await fetch(url, {
    headers: {
      "User-Agent": "Mozilla/5.0 (compatible; reading-tracker)",
      Accept: "application/rss+xml, application/xml",
    },
  });
  const text = await res.text();
  if (!res.ok || !text.includes("<rss")) throw new Error(PRIVATE_MESSAGE);
  return parseFeed(text);
}

/**
 * Read a shelf page. The web and desktop versions ask their own server (browsers can't read
 * Goodreads directly); the iPhone app has no server, and its network calls aren't limited that way.
 */
export function readGoodreadsShelf(userId: string, shelf: FeedShelf, page: number): Promise<FeedBook[]> {
  return isNative() ? loadFeed(userId, shelf, page) : fetchGoodreadsShelf({ data: { userId, shelf, page } });
}
