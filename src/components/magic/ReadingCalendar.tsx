import { useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { BookCover } from "@/components/magic/BookCover";
import { useBooks, useSessions } from "@/lib/library";
import { localDateStr, readingDays } from "@/lib/dates";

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
const DAYS = ["S", "M", "T", "W", "T", "F", "S"];

/** Month grid: colored on days she read (deeper = more hours or pages); a tiny cover marks a finished book. */
export function ReadingCalendar() {
  const books = useBooks();
  const sessions = useSessions();
  const today = localDateStr();
  const [ym, setYm] = useState(() => ({
    y: Number(today.slice(0, 4)),
    m: Number(today.slice(5, 7)) - 1,
  }));
  const [picked, setPicked] = useState<string | null>(null);

  const { read, pages, hours, finished } = useMemo(() => {
    const read = new Set(readingDays(books.data ?? [], sessions.data ?? []));
    const pages = new Map<string, number>();
    const hours = new Map<string, number>();
    (sessions.data ?? []).forEach((s) => {
      pages.set(s.session_date, (pages.get(s.session_date) ?? 0) + s.pages_read);
      hours.set(s.session_date, (hours.get(s.session_date) ?? 0) + s.duration_seconds / 3600);
    });
    const finished = new Map<string, NonNullable<typeof books.data>>();
    (books.data ?? []).forEach((b) => {
      if (b.status === "read" && b.date_finished)
        finished.set(b.date_finished, [...(finished.get(b.date_finished) ?? []), b]);
    });
    return { read, pages, hours, finished };
  }, [sessions.data, books.data]);

  const first = new Date(ym.y, ym.m, 1);
  const daysIn = new Date(ym.y, ym.m + 1, 0).getDate();
  const cells: (string | null)[] = [
    ...Array.from({ length: first.getDay() }, () => null),
    ...Array.from(
      { length: daysIn },
      (_, i) => `${ym.y}-${String(ym.m + 1).padStart(2, "0")}-${String(i + 1).padStart(2, "0")}`,
    ),
  ];
  const step = (d: number) => {
    setPicked(null);
    setYm(({ y, m }) => {
      const n = new Date(y, m + d, 1);
      return { y: n.getFullYear(), m: n.getMonth() };
    });
  };
  const level = (date: string) => {
    const pg = pages.get(date) ?? 0;
    const hr = hours.get(date) ?? 0;
    return hr >= 4 || pg >= 300
      ? 85
      : hr >= 2 || pg >= 150
        ? 62
        : hr >= 1 || pg >= 50
          ? 42
          : read.has(date) || pg > 0 || hr > 0
            ? 24
            : 0;
  };
  const monthDays = cells.filter((c): c is string => !!c);
  const readDays = monthDays.filter((d) => read.has(d)).length;

  return (
    <section className="tarot p-4">
      <div className="mb-3 flex items-center justify-between">
        <button
          onClick={() => step(-1)}
          aria-label="Previous month"
          className="p-1 text-muted-foreground"
        >
          <ChevronLeft className="size-5" />
        </button>
        <h2 className="font-display text-xs uppercase tracking-[0.25em] text-gold">
          {MONTHS[ym.m]} {ym.y}
        </h2>
        <button
          onClick={() => step(1)}
          aria-label="Next month"
          className="p-1 text-muted-foreground disabled:opacity-30"
          disabled={`${ym.y}-${String(ym.m + 1).padStart(2, "0")}` >= today.slice(0, 7)}
        >
          <ChevronRight className="size-5" />
        </button>
      </div>
      <div className="grid grid-cols-7 gap-1 text-center">
        {DAYS.map((d, i) => (
          <span key={i} className="text-[10px] text-muted-foreground">
            {d}
          </span>
        ))}
        {cells.map((date, i) => {
          if (!date) return <span key={i} />;
          const pg = pages.get(date) ?? 0;
          const lv = level(date);
          const done = finished.get(date);
          return (
            <button
              key={date}
              onClick={() => setPicked(picked === date ? null : date)}
              aria-label={`${date}: ${read.has(date) ? `read${pg ? `, ${pg} pages` : ""}` : "no reading"}${done ? `, finished ${done.length} book${done.length > 1 ? "s" : ""}` : ""}`}
              aria-pressed={picked === date}
              className={`relative aspect-square overflow-hidden rounded-md text-[11px] ${date === today ? "ring-1 ring-gold" : ""} ${picked === date ? "ring-2 ring-primary" : ""}`}
              style={{
                background: lv
                  ? `color-mix(in oklch, var(--chart-1) ${lv}%, var(--muted))`
                  : "var(--muted)",
              }}
            >
              {done?.[0]?.cover_url ? (
                <img
                  src={done[0].cover_url}
                  alt=""
                  loading="lazy"
                  className="absolute inset-0 h-full w-full object-cover"
                />
              ) : done ? (
                <span className="absolute inset-0 flex items-center justify-center text-base">
                  📕
                </span>
              ) : null}
              <span
                className={`relative ${done ? "rounded-sm bg-black/55 px-0.5 text-white" : lv >= 62 ? "text-white" : ""}`}
              >
                {Number(date.slice(8))}
              </span>
            </button>
          );
        })}
      </div>
      <div className="mt-3 flex items-center justify-between text-xs text-muted-foreground">
        <span>
          Read on {readDays} of {monthDays.length} days
        </span>
        <span className="flex items-center gap-1" aria-hidden>
          less
          {[0, 24, 42, 62, 85].map((l) => (
            <span
              key={l}
              className="size-3 rounded-sm"
              style={{
                background: l
                  ? `color-mix(in oklch, var(--chart-1) ${l}%, var(--muted))`
                  : "var(--muted)",
              }}
            />
          ))}
          more
        </span>
      </div>
      {picked && (
        <div className="mt-3 border-t border-border pt-3 text-sm">
          <p>
            <span className="font-display text-gold">{picked.slice(5)}</span> ·{" "}
            {read.has(picked)
              ? [
                  hours.get(picked) ? `${Math.round((hours.get(picked) ?? 0) * 10) / 10} hrs` : "",
                  pages.get(picked) ? `${pages.get(picked)} pages` : "",
                ]
                  .filter(Boolean)
                  .join(" · ") || "Read"
              : "No reading logged"}
          </p>
          {(finished.get(picked) ?? []).map((b) => (
            <Link
              key={b.id}
              to="/book/$bookId"
              params={{ bookId: b.id }}
              className="mt-2 flex items-center gap-2"
            >
              <BookCover
                title={b.title}
                author={b.author}
                src={b.cover_url}
                className="w-7 shrink-0"
              />
              <span className="truncate">Finished {b.title}</span>
            </Link>
          ))}
        </div>
      )}
    </section>
  );
}
