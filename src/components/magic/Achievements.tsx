import { useMemo, useState } from "react";
import { toast } from "sonner";
import { Share2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  useBooks,
  useDecorations,
  useQuotes,
  useSessions,
  useSettings,
  type Book,
} from "@/lib/library";
import { computeAchievements } from "@/lib/achievements";
import { computeStats } from "@/lib/stats";
import { drawRecap, shareBlob } from "@/lib/shareCard";
import { localDateStr } from "@/lib/dates";

export function Achievements() {
  const books = useBooks();
  const sessions = useSessions();
  const quotes = useQuotes();
  const decorations = useDecorations();
  const settings = useSettings();
  const [all, setAll] = useState(false);
  const list = useMemo(
    () =>
      computeAchievements({
        books: books.data ?? [],
        sessions: sessions.data ?? [],
        quotes: quotes.data ?? [],
        decorations: decorations.data ?? [],
        yearlyGoal: settings.data?.yearly_goal ?? 30,
        thisYear: new Date().getFullYear(),
      }),
    [books.data, sessions.data, quotes.data, decorations.data, settings.data],
  );
  const earned = list.filter((a) => a.progress >= a.goal);
  const next = list
    .filter((a) => a.progress < a.goal)
    .sort((a, b) => b.progress / b.goal - a.progress / a.goal);
  const shown = all ? [...earned, ...next] : [...earned.slice(-6), ...next.slice(0, 3)];

  return (
    <section className="tarot p-4">
      <h2 className="font-display mb-3 flex items-baseline justify-between text-xs uppercase tracking-[0.25em] text-gold">
        Achievements
        <span className="font-sans text-[10px] normal-case tracking-normal text-muted-foreground">
          {earned.length} of {list.length} earned
        </span>
      </h2>
      <ul className="grid grid-cols-3 gap-2">
        {shown.map((a) => {
          const done = a.progress >= a.goal;
          return (
            <li
              key={a.key}
              className={`rounded-xl border p-2 text-center ${done ? "border-primary/60 glow-soft" : "opacity-60"}`}
              title={a.hint}
            >
              <div className={`text-3xl ${done ? "" : "grayscale"}`}>{a.glyph}</div>
              <p className="font-display mt-1 text-[10px] leading-tight">{a.name}</p>
              <p className="mt-0.5 text-[9px] leading-tight text-muted-foreground">
                {done ? "Earned ✦" : a.hint}
              </p>
              {!done && (
                <div className="mt-1 h-1 overflow-hidden rounded-full bg-muted">
                  <div
                    className="bg-magic h-full"
                    style={{ width: `${(a.progress / a.goal) * 100}%` }}
                  />
                </div>
              )}
            </li>
          );
        })}
      </ul>
      <button className="mt-3 text-xs text-rose underline" onClick={() => setAll((v) => !v)}>
        {all ? "Show fewer" : `Show all ${list.length}`}
      </button>
    </section>
  );
}

const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

export function RecapShare({ year }: { year: number }) {
  const books = useBooks();
  const sessions = useSessions();
  const [busy, setBusy] = useState(false);
  const today = localDateStr();

  async function share(kind: "month" | "year") {
    setBusy(true);
    try {
      const all = books.data ?? [];
      const ym = today.slice(0, 7);
      const scope: Book[] =
        kind === "month"
          ? all.filter((b) => b.status === "read" && b.date_finished?.startsWith(ym))
          : all;
      const s = computeStats(
        kind === "month" ? scope : all,
        sessions.data ?? [],
        kind === "month" ? null : year,
        today,
      );
      const finished =
        kind === "month"
          ? scope
          : all.filter((b) => b.status === "read" && b.date_finished?.startsWith(String(year)));
      const covers = [...finished]
        .sort((a, b) => Number(b.rating ?? 0) - Number(a.rating ?? 0))
        .map((b) => b.cover_url)
        .filter((c): c is string => !!c);
      const lines = [
        { label: "pages turned", value: s.pages.toLocaleString() },
        s.avgRating ? { label: "average rating", value: `${s.avgRating.toFixed(1)} moons` } : null,
        s.moods[0] ? { label: "top mood", value: s.moods[0].label.replace(/^\S+\s/, "") } : null,
        s.genres[0] ? { label: "favorite genre", value: s.genres[0].label } : null,
        s.authors[0] ? { label: "most-read author", value: s.authors[0].label } : null,
        { label: "longest streak", value: `${s.bestStreak} days` },
      ].filter((l): l is { label: string; value: string } => !!l);
      const blob = await drawRecap({
        kicker:
          kind === "month"
            ? `${MONTHS[Number(ym.slice(5)) - 1]!.toUpperCase()} ${ym.slice(0, 4)}`
            : `${year} IN REVIEW`,
        headline: `${finished.length} ${finished.length === 1 ? "book" : "books"}`,
        lines,
        covers,
      });
      await shareBlob(
        blob,
        kind === "month" ? "month-recap.png" : `${year}-in-review.png`,
        "My reading recap",
      );
    } catch (e) {
      if (!(e instanceof Error && e.name === "AbortError"))
        toast.error("Couldn't make the recap card");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="grid grid-cols-2 gap-3">
      <Button
        variant="secondary"
        className="rounded-full"
        disabled={busy}
        onClick={() => share("month")}
      >
        <Share2 className="size-4" /> This month
      </Button>
      <Button className="bg-magic glow rounded-full" disabled={busy} onClick={() => share("year")}>
        <Share2 className="size-4" /> {year} in Review
      </Button>
    </div>
  );
}
