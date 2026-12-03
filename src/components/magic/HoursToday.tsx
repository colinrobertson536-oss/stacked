import { useState } from "react";
import { toast } from "sonner";
import { Clock } from "lucide-react";
import { db } from "@/lib/db/client";
import { useInvalidate, useSessions } from "@/lib/library";
import { useCelebrate } from "@/lib/celebrate";
import { localDateStr } from "@/lib/dates";
import { cn } from "@/lib/utils";

const CHOICES = [0.5, 1, 2, 3, 4, 5, 6, 8];
export const hoursLabel = (h: number) =>
  h === 0.5 ? "½ hr" : `${h % 1 ? h.toFixed(1) : h} ${h === 1 ? "hr" : "hrs"}`;

/** One tap to say how long she read today (no timer). Tapping again changes it. */
export function HoursToday() {
  const sessions = useSessions();
  const invalidate = useInvalidate();
  const { checkStreak } = useCelebrate();
  const [busy, setBusy] = useState(false);
  const today = localDateStr();
  // Her own "hours today" entry is the day's row with no book and no pages.
  const mine = (sessions.data ?? []).find(
    (s) => s.session_date === today && !s.book_id && s.pages_read === 0,
  );
  const logged = mine ? mine.duration_seconds / 3600 : 0;

  async function pick(h: number) {
    if (!navigator.onLine) {
      toast("You're offline. Log your hours when you have a signal.");
      return;
    }
    setBusy(true);
    const duration_seconds = Math.round(h * 3600);
    const { error } = mine
      ? h === logged
        ? await db.from("reading_sessions").delete().eq("id", mine.id)
        : await db.from("reading_sessions").update({ duration_seconds }).eq("id", mine.id)
      : await db
          .from("reading_sessions")
          .insert({ session_date: today, duration_seconds, pages_read: 0, book_id: null });
    setBusy(false);
    if (error) {
      toast.error(error.message);
      return;
    }
    await invalidate("sessions");
    if (!(mine && h === logged)) {
      toast.success(`${hoursLabel(h)} of reading today ✦`);
      checkStreak();
    }
  }

  return (
    <section className="tarot space-y-3 p-4">
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-display flex items-center gap-2 text-xs uppercase tracking-[0.25em] text-gold">
          <Clock className="size-3.5" /> Hours read today
        </h2>
        {logged > 0 && <span className="text-sm text-muted-foreground">{hoursLabel(logged)}</span>}
      </div>
      <div className="grid grid-cols-4 gap-2">
        {CHOICES.map((h) => (
          <button
            key={h}
            type="button"
            disabled={busy || sessions.isLoading}
            onClick={() => pick(h)}
            aria-pressed={logged === h}
            className={cn(
              "rounded-full border py-2 text-sm transition",
              logged === h
                ? "bg-magic border-transparent font-semibold text-primary-foreground"
                : "border-border text-muted-foreground",
            )}
          >
            {h === 8 ? "8+" : h === 0.5 ? "½" : h}
          </button>
        ))}
      </div>
      <p className="text-xs text-muted-foreground">
        {logged
          ? "Tap another to change it, or the same one to clear it."
          : "Tap roughly how many hours. It counts toward your streak and stats."}
      </p>
    </section>
  );
}
