import type { Book, ReadingSession } from "@/lib/library";
import { readTraits, moodLabel, moodGlyph } from "@/lib/tags";
import { addDays, computeStreak, longestStreak, readingDays } from "@/lib/dates";

export type Count = { key: string; label: string; value: number };

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function tally(items: string[], label: (k: string) => string = (k) => k): Count[] {
  const m = new Map<string, number>();
  items.forEach((k) => m.set(k, (m.get(k) ?? 0) + 1));
  return [...m.entries()]
    .map(([key, value]) => ({ key, label: label(key), value }))
    .sort((a, b) => b.value - a.value || a.label.localeCompare(b.label));
}

function daysBetween(a: string, b: string): number {
  return Math.round((Date.parse(`${b}T12:00:00`) - Date.parse(`${a}T12:00:00`)) / 86_400_000);
}

/** year = null means all time. */
export function finishedIn(books: Book[], year: number | null): Book[] {
  return books.filter(
    (b) =>
      b.status === "read" && (year === null || (b.date_finished ?? "").startsWith(String(year))),
  );
}

export function availableYears(
  books: Book[],
  sessions: ReadingSession[],
  thisYear: number,
): number[] {
  const ys = new Set<number>([thisYear]);
  books.forEach((b) => b.date_finished && ys.add(Number(b.date_finished.slice(0, 4))));
  sessions.forEach((s) => ys.add(Number(s.session_date.slice(0, 4))));
  return [...ys].filter((y) => y > 1900).sort((a, b) => b - a);
}

export function computeStats(
  books: Book[],
  sessions: ReadingSession[],
  year: number | null,
  today: string,
) {
  const finished = finishedIn(books, year);
  const yearSessions = sessions.filter(
    (s) => year === null || s.session_date.startsWith(String(year)),
  );
  const traits = finished.map((b) => readTraits(b.genres));

  const pages = finished.reduce((n, b) => n + (b.page_count ?? 0), 0);
  const minutes = Math.round(yearSessions.reduce((n, s) => n + s.duration_seconds, 0) / 60);
  const rated = finished.filter((b) => b.rating != null);
  const avgRating = rated.length
    ? rated.reduce((n, b) => n + Number(b.rating), 0) / rated.length
    : null;

  const monthly = MONTHS.map((label, i) => ({ key: label, label, books: 0, pages: 0 }));
  if (year !== null) {
    finished.forEach((b) => {
      const m = Number(b.date_finished?.slice(5, 7));
      const row = monthly[m - 1];
      if (row) {
        row.books++;
        row.pages += b.page_count ?? 0;
      }
    });
  }

  const moods = tally(
    traits.flatMap((t) => t.moods),
    (k) => `${moodGlyph(k)} ${moodLabel(k)}`,
  );
  const paces = tally(
    traits.map((t) => t.pace).filter((p): p is string => !!p),
    (k) => k[0]!.toUpperCase() + k.slice(1),
  );
  const types = tally(
    traits.map((t) => t.type).filter((p): p is string => !!p),
    (k) => (k === "fiction" ? "Fiction" : "Nonfiction"),
  );
  const genres = tally(
    traits.flatMap((t) => t.genres),
    (k) => k.replace(/\b\w/g, (c) => c.toUpperCase()),
  ).slice(0, 8);
  const authors = tally(finished.map((b) => b.author).filter(Boolean)).slice(0, 5);

  const lengthBuckets: Count[] = [
    { key: "short", label: "< 300 pages", value: 0 },
    { key: "medium", label: "300–499", value: 0 },
    { key: "long", label: "500+", value: 0 },
  ];
  finished.forEach((b) => {
    if (!b.page_count) return;
    const i = b.page_count < 300 ? 0 : b.page_count < 500 ? 1 : 2;
    lengthBuckets[i]!.value++;
  });

  const ratingDist = [0.5, 1, 1.5, 2, 2.5, 3, 3.5, 4, 4.5, 5].map((r) => ({
    key: String(r),
    label: String(r),
    value: rated.filter((b) => Number(b.rating) === r).length,
  }));

  const durations = finished
    .filter((b) => b.date_started && b.date_finished)
    .map((b) => daysBetween(b.date_started!, b.date_finished!))
    .filter((d) => d >= 0);
  const avgDaysToFinish = durations.length
    ? Math.round(durations.reduce((a, b) => a + b, 0) / durations.length)
    : null;

  const longestBook = finished.reduce<Book | null>(
    (best, b) => ((b.page_count ?? 0) > (best?.page_count ?? 0) ? b : best),
    null,
  );
  const topRated = [...rated].sort((a, b) => Number(b.rating) - Number(a.rating)).slice(0, 3);

  const dates = readingDays(books, sessions);
  const hoursOn = (d: string) =>
    sessions.filter((s) => s.session_date === d).reduce((n, s) => n + s.duration_seconds, 0) / 3600;
  const last14 = Array.from({ length: 14 }, (_, i) => {
    const d = addDays(today, i - 13);
    return { key: d, label: d.slice(8), hours: Math.round(hoursOn(d) * 10) / 10 };
  });
  const daysWithHours = new Set(
    yearSessions.filter((s) => s.duration_seconds > 0).map((s) => s.session_date),
  ).size;
  const hoursPerDay = daysWithHours ? minutes / 60 / daysWithHours : null;

  return {
    booksRead: finished.length,
    pages,
    minutes,
    last14,
    hoursPerDay,
    avgRating,
    monthly,
    moods,
    paces,
    types,
    genres,
    authors,
    lengthBuckets,
    ratingDist,
    avgDaysToFinish,
    longestBook,
    topRated,
    streak: computeStreak(dates, today),
    bestStreak: longestStreak(dates),
    taggedCount: traits.filter((t) => t.moods.length || t.pace).length,
  };
}

export type Stats = ReturnType<typeof computeStats>;
