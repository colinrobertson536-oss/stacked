import { useMemo } from "react";
import { useMedia } from "@/lib/library";
import { mediaKind } from "@/lib/media";
import { readTraits } from "@/lib/tags";

const MONTHS = ["J", "F", "M", "A", "M", "J", "J", "A", "S", "O", "N", "D"];

/** Films & TV side of the Grimoire: what she watched in the chosen year (or all time). */
export function WatchedStats({ year }: { year: number | null }) {
  const media = useMedia();
  const s = useMemo(() => {
    const watched = (media.data ?? []).filter(
      (m) =>
        m.status === "read" && (year === null || (m.date_finished ?? "").startsWith(String(year))),
    );
    const films = watched.filter((m) => mediaKind(m) === "movie");
    const shows = watched.filter((m) => mediaKind(m) === "tv");
    const minutes = films.reduce((n, m) => n + (m.page_count ?? 0), 0);
    const rated = watched.filter((m) => m.rating != null);
    const avg = rated.length
      ? rated.reduce((n, m) => n + Number(m.rating), 0) / rated.length
      : null;
    const monthly = MONTHS.map(
      (_, i) => films.filter((m) => Number(m.date_finished?.slice(5, 7)) === i + 1).length,
    );
    const count = (xs: string[]) =>
      [...xs.reduce((m, x) => m.set(x, (m.get(x) ?? 0) + 1), new Map<string, number>())]
        .sort((a, b) => b[1] - a[1])
        .slice(0, 4);
    const genres = count(watched.flatMap((m) => readTraits(m.genres).genres));
    const directors = count(films.map((m) => m.author).filter(Boolean));
    const rewatches = watched.reduce(
      (n, m) => n + Math.max(0, (readTraits(m.genres).reads ?? 0) - 1),
      0,
    );
    return {
      films: films.length,
      shows: shows.length,
      hours: Math.round(minutes / 60),
      avg,
      monthly,
      genres,
      directors,
      rewatches,
      total: (media.data ?? []).length,
    };
  }, [media.data, year]);

  if (!s.total) return null;
  const max = Math.max(1, ...s.monthly);

  return (
    <section className="tarot space-y-4 p-4">
      <h2 className="font-display text-xs uppercase tracking-[0.25em] text-gold">
        Screening room {year ? `· ${year}` : ""}
      </h2>
      <div className="grid grid-cols-3 gap-2 text-center">
        {[
          [s.films, s.films === 1 ? "film" : "films"],
          [s.shows, s.shows === 1 ? "show" : "shows"],
          s.hours > 0
            ? [s.hours, s.hours === 1 ? "hour of film" : "hours of film"]
            : [s.rewatches, s.rewatches === 1 ? "rewatch" : "rewatches"],
        ].map(([v, l]) => (
          <div key={l as string} className="rounded-xl bg-white/5 p-2">
            <p className="font-display text-glow text-xl">{v}</p>
            <p className="text-[10px] text-muted-foreground">{l}</p>
          </div>
        ))}
      </div>
      {year !== null && (
        <div>
          <p className="mb-1 text-xs text-muted-foreground">Films by month</p>
          <div
            className="flex h-16 items-end gap-[3px]"
            role="img"
            aria-label={`Films per month: ${s.monthly.join(", ")}`}
          >
            {s.monthly.map((n, i) => (
              <div
                key={i}
                className="flex flex-1 flex-col items-center gap-0.5"
                title={`${n} films`}
              >
                <div
                  className="w-full rounded-t-[4px]"
                  style={{
                    height: `${(n / max) * 48}px`,
                    minHeight: n ? 3 : 0,
                    background: "var(--chart-1)",
                  }}
                />
                <span className="text-[9px] text-muted-foreground">{MONTHS[i]}</span>
              </div>
            ))}
          </div>
        </div>
      )}
      <div className="grid grid-cols-2 gap-3 text-sm">
        <div>
          <p className="mb-1 text-xs text-muted-foreground">Top genres</p>
          {s.genres.length ? (
            s.genres.map(([g, n]) => (
              <p key={g} className="flex justify-between capitalize">
                <span>{g}</span>
                <span className="text-muted-foreground">{n}</span>
              </p>
            ))
          ) : (
            <p className="text-muted-foreground">—</p>
          )}
        </div>
        <div>
          <p className="mb-1 text-xs text-muted-foreground">Favorite directors</p>
          {s.directors.length ? (
            s.directors.map(([d, n]) => (
              <p key={d} className="flex justify-between gap-2">
                <span className="truncate">{d}</span>
                <span className="text-muted-foreground">{n}</span>
              </p>
            ))
          ) : (
            <p className="text-muted-foreground">—</p>
          )}
        </div>
      </div>
      <p className="text-xs text-muted-foreground">
        {s.avg ? `Average rating ${s.avg.toFixed(2)} 🌕` : "No ratings yet"}
        {s.rewatches ? ` · ${s.rewatches} rewatches` : ""}
      </p>
    </section>
  );
}
