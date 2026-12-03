import type { Book, Decoration, Quote, ReadingSession } from "@/lib/library";
import { readTraits } from "@/lib/tags";
import { longestStreak, readingDays } from "@/lib/dates";

export type Achievement = {
  key: string;
  glyph: string;
  name: string;
  hint: string;
  progress: number;
  goal: number;
};

export type AchievementInput = {
  books: Book[];
  sessions: ReadingSession[];
  quotes: Quote[];
  decorations: Decoration[];
  yearlyGoal: number;
  thisYear: number;
};

export function computeAchievements({
  books,
  sessions,
  quotes,
  decorations,
  yearlyGoal,
  thisYear,
}: AchievementInput): Achievement[] {
  const read = books.filter((b) => b.status === "read");
  const traits = read.map((b) => readTraits(b.genres));
  const pages = read.reduce((n, b) => n + (b.page_count ?? 0), 0);
  const best = longestStreak(readingDays(books, sessions));
  const moods = new Set(traits.flatMap((t) => t.moods)).size;
  const genres = new Set(traits.flatMap((t) => t.genres)).size;
  const hourOf = (s: ReadingSession) => new Date(s.created_at).getHours();
  const nightOwl = sessions.filter((s) => {
    const h = hourOf(s);
    return h >= 23 || h < 4;
  }).length;
  const earlyBird = sessions.filter((s) => {
    const h = hourOf(s);
    return h >= 5 && h < 8;
  }).length;
  const thisYearRead = read.filter((b) => b.date_finished?.startsWith(String(thisYear))).length;
  const series = new Map<string, Book[]>();
  books.forEach(
    (b) => b.series_name && series.set(b.series_name, [...(series.get(b.series_name) ?? []), b]),
  );
  const seriesDone = [...series.values()].filter(
    (g) => g.length >= 3 && g.every((b) => b.status === "read"),
  ).length;
  const tome = read.some((b) => (b.page_count ?? 0) >= 600) ? 1 : 0;
  const rereads = books.filter((b) => (readTraits(b.genres).reads ?? 0) > 1).length;
  const audio = traits.filter((t) => t.format === "audio").length;
  const dnf = books.filter((b) => b.status === "dnf").length;
  const reviews = read.filter((b) => (b.review ?? "").length > 40).length;

  const a = (
    key: string,
    glyph: string,
    name: string,
    hint: string,
    progress: number,
    goal: number,
  ): Achievement => ({
    key,
    glyph,
    name,
    hint,
    progress: Math.min(progress, goal),
    goal,
  });

  return [
    a("first", "✨", "First Spell", "Finish your first book", read.length, 1),
    a("five", "🕯️", "Candle Keeper", "Finish 5 books", read.length, 5),
    a("ten", "🔮", "Crystal Gazer", "Finish 10 books", read.length, 10),
    a("twentyfive", "🌙", "Moon Reader", "Finish 25 books", read.length, 25),
    a("fifty", "🧙‍♀️", "Sorcerer of Stories", "Finish 50 books", read.length, 50),
    a("hundred", "👑", "Library Queen", "Finish 100 books", read.length, 100),
    a("pages1k", "📜", "Scroll Unfurler", "Turn 1,000 pages", pages, 1000),
    a("pages10k", "📚", "Tome Devourer", "Turn 10,000 pages", pages, 10_000),
    a("pages50k", "🏰", "Keeper of the Archive", "Turn 50,000 pages", pages, 50_000),
    a("tome", "🐉", "Dragon Slayer", "Finish a 600+ page book", tome, 1),
    a("streak3", "🔥", "Kindled", "Read 3 days in a row", best, 3),
    a("streak7", "🌟", "Week of Wonder", "Read 7 days in a row", best, 7),
    a("streak30", "🌕", "Full Moon Devotion", "Read 30 days in a row", best, 30),
    a("streak100", "💫", "Eternal Flame", "Read 100 days in a row", best, 100),
    a("quote1", "🫙", "Starlight Jar", "Save your first quote", quotes.length, 1),
    a("quote25", "💎", "Gem Collector", "Save 25 quotes", quotes.length, 25),
    a("moods", "🎭", "Mood Ring", "Read books with 8 different moods", moods, 8),
    a("genres", "🗺️", "Realm Walker", "Read 6 different genres", genres, 6),
    a("series", "⛓️", "Saga Sealed", "Finish every book in a 3+ book series", seriesDone, 1),
    a(
      "goal",
      "🏆",
      "Prophecy Fulfilled",
      `Reach your ${thisYear} goal`,
      thisYearRead,
      Math.max(1, yearlyGoal),
    ),
    a("night", "🦉", "Night Owl", "Read after 11pm, 5 times", nightOwl, 5),
    a("early", "🌅", "Dawn Reader", "Read before 8am, 5 times", earlyBird, 5),
    a("reread", "🔁", "Old Friends", "Re-read a beloved book", rereads, 1),
    a("audio", "🎧", "Spellbound Listener", "Finish 3 audiobooks", audio, 3),
    a("dnf", "🚪", "Life's Too Short", "Set a book aside (it's allowed!)", dnf, 1),
    a("critic", "🪶", "Quill & Ink", "Write 5 reviews", reviews, 5),
    a("decor", "🪴", "Cozy Curator", "Place 6 shelf decorations", decorations.length, 6),
  ];
}
