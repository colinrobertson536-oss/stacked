import { useQueryClient } from "@tanstack/react-query";
import { useLoveNote } from "@/components/magic/LoveNote";
import { computeStreak, localDateStr, readingDays, STREAK_MILESTONES } from "@/lib/dates";
import { fetchSettings, saveSettings, type ReadingSession, type LoveNotes } from "@/lib/library";
import { db } from "@/lib/db/client";

export function useCelebrate() {
  const { reveal } = useLoveNote();
  const qc = useQueryClient();

  const bookFinished = async (title: string) => {
    const s = await qc.fetchQuery({ queryKey: ["settings"], queryFn: fetchSettings });
    reveal(s.love_notes.finish, `You finished ${title}`);
  };

  const checkStreak = async () => {
    const [{ data }, { data: bookDates }] = await Promise.all([
      db.from("reading_sessions").select("session_date,pages_read,duration_seconds").limit(5000),
      db.from("books").select("date_started,date_finished,status").limit(5000),
    ]);
    const sessions = (data ?? []) as Pick<
      ReadingSession,
      "session_date" | "pages_read" | "duration_seconds"
    >[];
    const streak = computeStreak(readingDays(bookDates ?? [], sessions), localDateStr());
    const s = await qc.fetchQuery({ queryKey: ["settings"], queryFn: fetchSettings, staleTime: 0 });
    const hit = STREAK_MILESTONES.find((m) => m === streak);
    if (hit && !s.seen_milestones.includes(hit)) {
      await saveSettings({ seen_milestones: [...s.seen_milestones, hit] });
      qc.invalidateQueries({ queryKey: ["settings"] });
      reveal(s.love_notes[`streak${hit}` as keyof LoveNotes], `${hit}-day streak 🔥`);
    }
  };

  return { bookFinished, checkStreak };
}
