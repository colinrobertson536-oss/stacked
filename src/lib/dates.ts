/** Local calendar date as YYYY-MM-DD (not UTC, so late-night reading counts for "today"). */
export function localDateStr(d: Date = new Date()): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function addDays(dateStr: string, n: number): string {
  const [y, m, d] = dateStr.split("-").map(Number);
  const dt = new Date(y ?? 1970, (m ?? 1) - 1, d ?? 1);
  dt.setDate(dt.getDate() + n);
  return localDateStr(dt);
}

/**
 * Daily streak: consecutive days with reading, ending today. If she hasn't read yet
 * today, a streak ending yesterday is still alive.
 */
export function computeStreak(readingDates: Iterable<string>, today: string): number {
  const set = new Set(readingDates);
  let cursor = set.has(today) ? today : addDays(today, -1);
  let streak = 0;
  while (set.has(cursor)) {
    streak++;
    cursor = addDays(cursor, -1);
  }
  return streak;
}

export function longestStreak(readingDates: Iterable<string>): number {
  const sorted = [...new Set(readingDates)].sort();
  let best = 0;
  let run = 0;
  let prev: string | null = null;
  for (const d of sorted) {
    run = prev !== null && addDays(prev, 1) === d ? run + 1 : 1;
    best = Math.max(best, run);
    prev = d;
  }
  return best;
}

/**
 * Days she read: any day she logged progress on a book, started one, or finished one.
 * No timer needed (it's built for someone who reads a whole book in a sitting).
 */
export function readingDays(
  books: readonly { date_started: string | null; date_finished: string | null; status: string }[],
  sessions: readonly { session_date: string; pages_read: number; duration_seconds: number }[],
): string[] {
  const days = new Set<string>();
  sessions.forEach((s) => (s.pages_read > 0 || s.duration_seconds > 0) && days.add(s.session_date));
  books.forEach((b) => {
    if (b.date_started) days.add(b.date_started.slice(0, 10));
    if (b.date_finished && (b.status === "read" || b.status === "dnf"))
      days.add(b.date_finished.slice(0, 10));
  });
  return [...days];
}

export const STREAK_MILESTONES = [3, 7, 30, 100] as const;

export function timeAgo(iso: string): string {
  const s = Math.max(0, (Date.now() - Date.parse(iso)) / 1000);
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  if (s < 604800) return `${Math.floor(s / 86400)}d ago`;
  return new Date(iso).toLocaleDateString(undefined, { month: "short", day: "numeric" });
}
