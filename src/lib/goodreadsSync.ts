import { useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { db } from "@/lib/db/client";
import {
  FEED_SHELVES,
  PER_PAGE,
  fetchGoodreadsShelf,
  type FeedBook,
  type FeedShelf,
} from "@/lib/goodreadsFeed";
import { coverForIsbn, splitSeries, type BookInsert } from "@/lib/goodreads";
import { fetchLibrary, type Book } from "@/lib/library";
import { mediaKind } from "@/lib/media";

/** Which Goodreads profile this device keeps in sync, and when it last did. */
const KEY = "grimoire-goodreads-link";
/** Set when she unlinks, so the automatic link isn't put back. */
const DECLINED = "grimoire-goodreads-unlinked";
export const GOODREADS_EVENT = "grimoire-goodreads-change";
type Link = { userId: string; lastSync: number | null; error?: string };

export function goodreadsLink(): Link | null {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? "null") as Link | null;
  } catch {
    return null;
  }
}
export function setGoodreadsLink(link: Link | null) {
  queueMicrotask(() => window.dispatchEvent(new Event(GOODREADS_EVENT)));
  if (link) {
    localStorage.setItem(KEY, JSON.stringify(link));
    localStorage.removeItem(DECLINED);
  } else {
    localStorage.removeItem(KEY);
    localStorage.setItem(DECLINED, "1");
  }
}

const RANK: Record<string, number> = { "to-read": 0, "currently-reading": 1, read: 2 };
const norm = (s: string) =>
  s
    .toLowerCase()
    .replace(/\(.*?\)/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
const matchKey = (title: string, author: string) =>
  `${norm(title)}|${norm(author).split(" ").pop() ?? ""}`;

async function readShelf(userId: string, shelf: FeedShelf): Promise<FeedBook[]> {
  const out: FeedBook[] = [];
  for (let page = 1; page <= 30; page++) {
    const books = await fetchGoodreadsShelf({ data: { userId, shelf, page } });
    out.push(...books);
    if (books.length < PER_PAGE) break;
  }
  return out;
}

export type SyncResult = { added: number; updated: number; total: number };

/**
 * Bring her Goodreads shelves in: new books are added (they land on a fresh shelf, so her
 * arrangement stays put), and books she already has only move forward (want to read →
 * reading → read) or gain a rating. Nothing she changed in the app is overwritten.
 */
export async function syncGoodreads(userId: string): Promise<SyncResult> {
  const feeds = await Promise.all(
    FEED_SHELVES.map(async (shelf) => ({ shelf, books: await readShelf(userId, shelf) })),
  );
  const mine: Book[] = (await fetchLibrary()).filter((b) => !mediaKind(b));
  const byGr = new Map(mine.filter((b) => b.goodreads_id).map((b) => [b.goodreads_id!, b]));
  const byName = new Map(mine.map((b) => [matchKey(b.title, b.author), b]));

  const inserts: BookInsert[] = [];
  const updates: { id: string; patch: Partial<Book> }[] = [];
  const seen = new Set<string>();
  // Read first, so a book on two feeds gets its furthest status.
  for (const { shelf, books } of [...feeds].sort((a, b) => RANK[b.shelf]! - RANK[a.shelf]!)) {
    for (const g of books) {
      if (seen.has(g.goodreadsId)) continue;
      seen.add(g.goodreadsId);
      const { title, series_name, series_number } = splitSeries(g.title);
      const have = byGr.get(g.goodreadsId) ?? byName.get(matchKey(title, g.author));
      if (!have) {
        inserts.push({
          title,
          author: g.author,
          isbn: g.isbn,
          cover_url: coverForIsbn(g.isbn) ?? g.image,
          rating: g.rating,
          page_count: g.pages,
          current_page: shelf === "read" && g.pages ? g.pages : 0,
          status: shelf,
          date_finished: shelf === "read" ? g.readAt : null,
          date_added: g.addedAt ?? new Date().toISOString(),
          review: g.review,
          series_name,
          series_number,
          goodreads_id: g.goodreadsId,
        });
        continue;
      }
      const patch: Partial<Book> = {};
      if (!have.goodreads_id) patch.goodreads_id = g.goodreadsId;
      const rankNow = RANK[have.status] ?? -1;
      if (rankNow >= 0 && RANK[shelf]! > rankNow) {
        patch.status = shelf;
        if (shelf === "read") {
          patch.date_finished =
            have.date_finished ?? g.readAt ?? new Date().toISOString().slice(0, 10);
          if (have.page_count) patch.current_page = have.page_count;
        }
        if (shelf === "currently-reading" && !have.date_started)
          patch.date_started = new Date().toISOString().slice(0, 10);
      }
      if (g.rating && have.rating == null) patch.rating = g.rating;
      if (Object.keys(patch).length) updates.push({ id: have.id, patch });
    }
  }

  for (let i = 0; i < inserts.length; i += 100) {
    const { error } = await db.from("books").insert(inserts.slice(i, i + 100));
    if (error) throw error;
  }
  for (const u of updates) {
    const { error } = await db.from("books").update(u.patch).eq("id", u.id);
    if (error) throw error;
  }
  return { added: inserts.length, updated: updates.length, total: seen.size };
}

export function describeSync(r: SyncResult): string {
  if (!r.added && !r.updated) return "Already up to date with Goodreads ✦";
  const parts = [
    r.added && `${r.added} new ${r.added === 1 ? "book" : "books"}`,
    r.updated && `${r.updated} updated`,
  ].filter(Boolean);
  return `From Goodreads: ${parts.join(", ")} ✨`;
}

let running = false;
/** Quietly sync when the app opens (at most every half hour) if a Goodreads profile is linked. */
export function useGoodreadsAutoSync() {
  const qc = useQueryClient();
  useEffect(() => {
    void (async () => {
      const link = goodreadsLink();
      if (!link || running || !navigator.onLine) return;
      if (link.lastSync && Date.now() - link.lastSync < 30 * 60 * 1000) return;
      running = true;
      syncGoodreads(link.userId)
        .then((r) => {
          setGoodreadsLink({ userId: link.userId, lastSync: Date.now() });
          if (r.added || r.updated) {
            qc.invalidateQueries({ queryKey: ["books"] });
            toast(describeSync(r));
          }
        })
        .catch((e: unknown) => {
          // Keep the reason so the Import page can show it; try again next time the app opens.
          setGoodreadsLink({
            ...link,
            error: e instanceof Error ? e.message : "Couldn't reach Goodreads",
          });
        })
        .finally(() => {
          running = false;
        });
    })();
  }, [qc]);
}
