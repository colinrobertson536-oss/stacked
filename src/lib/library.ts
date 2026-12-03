import { useQuery, useQueryClient } from "@tanstack/react-query";
import { LOCAL_USER_ID, db } from "@/lib/db/client";
import type { Database } from "@/lib/db/types";

type T = Database["public"]["Tables"];
export type Book = T["books"]["Row"];
export type BookUpdate = T["books"]["Update"];
export type Quote = T["quotes"]["Row"];
export type ReadingSession = T["reading_sessions"]["Row"];
export type Decoration = T["decorations"]["Row"];
export type CustomShelf = T["custom_shelves"]["Row"];

export const STATUSES = [
  { key: "currently-reading", label: "Currently Reading", glyph: "☾" },
  { key: "read", label: "Read", glyph: "✦" },
  { key: "to-read", label: "Want to Read", glyph: "✧" },
  { key: "dnf", label: "DNF", glyph: "⚸" },
] as const;

export function statusLabel(key: string): string {
  return STATUSES.find((s) => s.key === key)?.label ?? key;
}

export const DECORATIONS = [
  { kind: "crystal", emoji: "🔮", label: "Crystal ball" },
  { kind: "gem", emoji: "💎", label: "Crystal" },
  { kind: "candle", emoji: "🕯️", label: "Candle" },
  { kind: "potion", emoji: "🧪", label: "Potion" },
  { kind: "cat", emoji: "🐈‍⬛", label: "Cat" },
  { kind: "plant", emoji: "🪴", label: "Plant" },
  { kind: "moon", emoji: "🌙", label: "Moon" },
  { kind: "rose", emoji: "🌹", label: "Rose" },
  { kind: "mushroom", emoji: "🍄", label: "Mushroom" },
] as const;

export type LoveNotes = {
  finish: string;
  streak3: string;
  streak7: string;
  streak30: string;
  streak100: string;
};

export const DEFAULT_LOVE_NOTES: LoveNotes = {
  finish: "Another spell mastered ✨",
  streak3: "Three nights of magic in a row. The candles are proud of you 🕯️",
  streak7: "A whole week of reading! The moon has noticed 🌙",
  streak30: "Thirty days. You are officially a sorcerer of stories 🔮",
  streak100: "ONE HUNDRED DAYS. Legends will be written about you 💖",
};

export type Settings = { yearly_goal: number; love_notes: LoveNotes; seen_milestones: number[] };

async function fetchAll<R>(
  table: "books" | "reading_sessions" | "quotes",
  order: string,
): Promise<R[]> {
  const out: R[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await db
      .from(table)
      .select("*")
      .order(order, { ascending: false })
      .range(from, from + 999);
    if (error) throw error;
    out.push(...(data as R[]));
    if (data.length < 1000) break;
  }
  return out;
}

/** Films and shows share the books table, marked with a "media:movie" or "media:tv" tag. */
export const isMediaRow = (b: Pick<Book, "genres">) => b.genres.some((t) => t.startsWith("media:"));
export const fetchLibrary = () => fetchAll<Book>("books", "date_added");
const onlyBooks = (rows: Book[]) => rows.filter((b) => !isMediaRow(b));
const onlyMedia = (rows: Book[]) => rows.filter(isMediaRow);

/** Books only (films and shows are filtered out). */
export const useBooks = () =>
  useQuery({ queryKey: ["books"], queryFn: fetchLibrary, select: onlyBooks });
/** Films and shows only. */
export const useMedia = () =>
  useQuery({ queryKey: ["books"], queryFn: fetchLibrary, select: onlyMedia });

export const useSessions = () =>
  useQuery({
    queryKey: ["sessions"],
    queryFn: () => fetchAll<ReadingSession>("reading_sessions", "session_date"),
  });

export const useQuotes = () =>
  useQuery({ queryKey: ["quotes"], queryFn: () => fetchAll<Quote>("quotes", "created_at") });

export const useDecorations = () =>
  useQuery({
    queryKey: ["decorations"],
    queryFn: async () => {
      const { data, error } = await db.from("decorations").select("*").order("created_at");
      if (error) throw error;
      return data;
    },
  });

export const useCustomShelves = () =>
  useQuery({
    queryKey: ["custom_shelves"],
    queryFn: async () => {
      const { data, error } = await db.from("custom_shelves").select("*").order("name");
      if (error) throw error;
      return data;
    },
  });

export async function fetchSettings(): Promise<Settings> {
  const { data, error } = await db.from("reader_settings").select("*").maybeSingle();
  if (error) throw error;
  if (!data) {
    const { error: e2 } = await db
      .from("reader_settings")
      .insert({ love_notes: DEFAULT_LOVE_NOTES, yearly_goal: 30 });
    if (e2) throw e2;
    return { yearly_goal: 30, love_notes: DEFAULT_LOVE_NOTES, seen_milestones: [] };
  }
  const notes = (data.love_notes ?? {}) as Partial<LoveNotes>;
  return {
    yearly_goal: data.yearly_goal,
    love_notes: { ...DEFAULT_LOVE_NOTES, ...notes },
    seen_milestones: data.seen_milestones,
  };
}

export const useSettings = () => useQuery({ queryKey: ["settings"], queryFn: fetchSettings });

export async function saveSettings(patch: Partial<Settings>) {
  const { error } = await db
    .from("reader_settings")
    .update({ ...patch, updated_at: new Date().toISOString() })
    .eq("user_id", LOCAL_USER_ID);
  if (error) throw error;
}

export function useInvalidate() {
  const qc = useQueryClient();
  return (...keys: string[]) =>
    Promise.all(keys.map((k) => qc.invalidateQueries({ queryKey: [k] })));
}

export function progressOf(b: Pick<Book, "current_page" | "page_count" | "status">): number {
  if (b.status === "read") return 100;
  if (!b.page_count) return 0;
  return Math.min(100, Math.round((b.current_page / b.page_count) * 100));
}
