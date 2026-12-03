import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { PageHeader } from "@/components/magic/PageHeader";
import { BookCover } from "@/components/magic/BookCover";
import { MoonRating } from "@/components/magic/MoonRating";
import { Chip } from "@/components/magic/Chip";
import { Achievements, RecapShare } from "@/components/magic/Achievements";
import { ReadingCalendar } from "@/components/magic/ReadingCalendar";
import { WatchedStats } from "@/components/magic/WatchedStats";
import { useBooks, useSessions, useSettings } from "@/lib/library";
import { availableYears, computeStats, type Count } from "@/lib/stats";
import { localDateStr } from "@/lib/dates";

export const Route = createFileRoute("/_authenticated/stats")({
  head: () => ({ meta: [{ title: "Reading Stats · Stacked" }] }),
  component: StatsPage,
});

/** Per-theme categorical palette (validated per theme surface in styles.css). */
const SERIES = ["var(--chart-1)", "var(--chart-2)", "var(--chart-3)"] as const;
const PINK = SERIES[0];
const AXIS = "var(--muted-foreground)";
const GRID = "color-mix(in oklch, var(--border) 55%, transparent)";

function StatsPage() {
  const books = useBooks();
  const sessions = useSessions();
  const settings = useSettings();
  const today = localDateStr();
  const thisYear = Number(today.slice(0, 4));
  const [year, setYear] = useState<number | null>(thisYear);

  const years = useMemo(
    () => availableYears(books.data ?? [], sessions.data ?? [], thisYear),
    [books.data, sessions.data, thisYear],
  );
  const s = useMemo(
    () => computeStats(books.data ?? [], sessions.data ?? [], year, today),
    [books.data, sessions.data, year, today],
  );
  const goal = settings.data?.yearly_goal ?? 30;

  if (books.isLoading || sessions.isLoading)
    return <p className="font-serif italic text-muted-foreground">Reading the stars…</p>;

  return (
    <div className="space-y-5">
      <PageHeader title="Stats" subtitle="Your reading, by the numbers" />

      <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1">
        {years.map((y) => (
          <Chip key={y} active={year === y} onClick={() => setYear(y)} className="shrink-0 text-sm">
            {y}
          </Chip>
        ))}
        <Chip active={year === null} onClick={() => setYear(null)} className="shrink-0 text-sm">
          All time
        </Chip>
      </div>

      {/* Hero tiles */}
      <div className="grid grid-cols-2 gap-3">
        <Tile label={`Books read${year ? ` in ${year}` : ""}`} value={s.booksRead} />
        <Tile label="Pages turned" value={s.pages.toLocaleString()} />
        <Tile
          label="Hours read"
          value={s.minutes ? (s.minutes / 60).toFixed(s.minutes < 600 ? 1 : 0) : "—"}
        />
        <Tile
          label="Hours per reading day"
          value={s.hoursPerDay ? s.hoursPerDay.toFixed(1) : "—"}
        />
        <Tile label="Average rating" value={s.avgRating ? `${s.avgRating.toFixed(2)} 🌕` : "—"} />
        <Tile
          label="Avg time to finish"
          value={
            s.avgDaysToFinish === null
              ? "—"
              : s.avgDaysToFinish <= 0
                ? "Same day"
                : `${s.avgDaysToFinish} ${s.avgDaysToFinish === 1 ? "day" : "days"}`
          }
        />
        <Tile label="Current streak" value={`${s.streak} 🔥`} />
        <Tile
          label="Longest streak"
          value={`${s.bestStreak} ${s.bestStreak === 1 ? "day" : "days"}`}
        />
      </div>

      {year === thisYear && (
        <Card title={`${year} reading goal`}>
          <div className="flex items-center gap-4">
            <GoalRing value={s.booksRead} goal={goal} />
            <p className="font-serif text-lg italic">
              {s.booksRead >= goal
                ? `Goal conquered! ${s.booksRead} of ${goal} books ✨`
                : `${goal - s.booksRead} more books to reach ${goal}. ${paceNote(s.booksRead, goal, today)}`}
            </p>
          </div>
          <Link to="/profile" className="mt-2 inline-block text-xs text-rose underline">
            Change goal
          </Link>
        </Card>
      )}

      <RecapShare year={year ?? thisYear} />

      <ReadingCalendar />

      <WatchedStats year={year} />

      <Achievements />

      {s.last14.some((d) => d.hours > 0) && (
        <Card title="Hours read · last 14 days">
          <div className="h-40">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={s.last14}
                margin={{ top: 8, right: 4, left: -24, bottom: 0 }}
                barCategoryGap={2}
              >
                <CartesianGrid vertical={false} stroke={GRID} />
                <XAxis
                  dataKey="label"
                  tick={{ fill: AXIS, fontSize: 10 }}
                  axisLine={false}
                  tickLine={false}
                  interval={1}
                />
                <YAxis
                  tick={{ fill: AXIS, fontSize: 10 }}
                  axisLine={false}
                  tickLine={false}
                  allowDecimals={false}
                />
                <Tooltip
                  cursor={{ fill: "oklch(1 0 0 / 6%)" }}
                  contentStyle={tooltipStyle}
                  labelFormatter={(_, p) => String(p?.[0]?.payload?.key ?? "")}
                  formatter={(v) => [`${v} hrs`, "Read"]}
                />
                <Bar dataKey="hours" fill={PINK} radius={[4, 4, 0, 0]} maxBarSize={18} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
      )}

      {year !== null && (
        <Card title={`Books finished by month · ${year}`}>
          <div className="h-40">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={s.monthly} margin={{ top: 8, right: 4, left: -24, bottom: 0 }}>
                <CartesianGrid vertical={false} stroke={GRID} />
                <XAxis
                  dataKey="label"
                  tick={{ fill: AXIS, fontSize: 10 }}
                  axisLine={false}
                  tickLine={false}
                  interval={0}
                />
                <YAxis
                  tick={{ fill: AXIS, fontSize: 10 }}
                  axisLine={false}
                  tickLine={false}
                  allowDecimals={false}
                />
                <Tooltip
                  cursor={{ fill: "oklch(1 0 0 / 6%)" }}
                  contentStyle={tooltipStyle}
                  formatter={(v, _n, p) => [
                    `${v} books · ${(p.payload as { pages: number }).pages.toLocaleString()} pages`,
                    "Finished",
                  ]}
                />
                <Bar dataKey="books" fill={PINK} radius={[4, 4, 0, 0]} maxBarSize={18} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
      )}

      <Card
        title="Moods"
        hint={
          s.taggedCount < s.booksRead
            ? `${s.taggedCount} of ${s.booksRead} books tagged`
            : undefined
        }
      >
        {s.moods.length ? (
          <HBars rows={s.moods.slice(0, 8)} total={s.taggedCount} />
        ) : (
          <Empty>Tag moods on a finished book's page to see your vibe here.</Empty>
        )}
      </Card>

      <Card title="Pace">
        {s.paces.length ? (
          <Segmented rows={order(s.paces, ["slow", "medium", "fast"])} />
        ) : (
          <Empty>Mark each book slow, medium or fast to see your pace.</Empty>
        )}
      </Card>

      <Card title="Fiction vs nonfiction">
        {s.types.length ? (
          <Segmented rows={order(s.types, ["fiction", "nonfiction"])} />
        ) : (
          <Empty>
            Set fiction or nonfiction on a book, or run “Find genres” on the import page.
          </Empty>
        )}
      </Card>

      <Card title="Book length">
        {s.lengthBuckets.some((b) => b.value) ? (
          <Segmented rows={s.lengthBuckets.filter((b) => b.value)} />
        ) : (
          <Empty>Page counts will show up here.</Empty>
        )}
      </Card>

      <Card title="Top genres">
        {s.genres.length ? (
          <HBars rows={s.genres} total={s.booksRead} />
        ) : (
          <Empty>Add genres to books to see your favorites.</Empty>
        )}
      </Card>

      <Card title="Most-read authors">
        {s.authors.length ? (
          <HBars rows={s.authors} total={s.booksRead} unit="books" />
        ) : (
          <Empty>Finish a book to start this list.</Empty>
        )}
      </Card>

      <Card title="How you rate">
        {s.ratingDist.some((r) => r.value) ? (
          <div className="flex h-28 items-end gap-0.5" role="img" aria-label="Rating distribution">
            {s.ratingDist.map((r) => {
              const max = Math.max(...s.ratingDist.map((x) => x.value), 1);
              return (
                <div
                  key={r.key}
                  className="group flex flex-1 flex-col items-center gap-1"
                  title={`${r.label} moons: ${r.value} books`}
                >
                  <span className="text-[10px] text-muted-foreground opacity-0 group-hover:opacity-100">
                    {r.value}
                  </span>
                  <div
                    className="w-full rounded-t-[4px]"
                    style={{
                      height: `${(r.value / max) * 72}px`,
                      minHeight: r.value ? 3 : 0,
                      background: PINK,
                    }}
                  />
                  <span className="text-[10px] text-muted-foreground">{r.label}</span>
                </div>
              );
            })}
          </div>
        ) : (
          <Empty>Rate books with moons to see your pattern.</Empty>
        )}
      </Card>

      <div className="grid grid-cols-1 gap-3">
        <Tile
          label="Longest book"
          value={s.longestBook?.page_count ? `${s.longestBook.page_count}p` : "—"}
          sub={s.longestBook?.title}
        />
      </div>

      {s.topRated.length > 0 && (
        <Card title={year ? `Highest-rated of ${year}` : "Highest-rated"}>
          <div className="grid grid-cols-3 gap-3">
            {s.topRated.map((b) => (
              <Link key={b.id} to="/book/$bookId" params={{ bookId: b.id }} className="text-center">
                <BookCover title={b.title} author={b.author} src={b.cover_url} />
                <div className="mt-1 flex justify-center">
                  <MoonRating value={Number(b.rating)} size="sm" />
                </div>
              </Link>
            ))}
          </div>
        </Card>
      )}
    </div>
  );
}

const tooltipStyle = {
  background: "var(--popover)",
  border: "1px solid var(--border)",
  borderRadius: 10,
  color: "var(--foreground)",
  fontSize: 12,
};

function paceNote(done: number, goal: number, today: string): string {
  const start = Date.parse(`${today.slice(0, 4)}-01-01`);
  const end = Date.parse(`${Number(today.slice(0, 4)) + 1}-01-01`);
  const expected = Math.floor(((Date.parse(today) - start) / (end - start)) * goal);
  if (done >= expected) return `You're ${done - expected} ahead of pace 🌙`;
  return `${expected - done} behind pace, plenty of moonlight left.`;
}

function order(rows: Count[], keys: string[]): Count[] {
  return [...rows].sort((a, b) => keys.indexOf(a.key) - keys.indexOf(b.key));
}

function Card({
  title,
  hint,
  children,
}: {
  title: string;
  hint?: string | undefined;
  children: React.ReactNode;
}) {
  return (
    <section className="tarot p-4">
      <h2 className="font-display mb-3 flex items-baseline justify-between gap-2 text-xs uppercase tracking-[0.25em] text-gold">
        {title}
        {hint && (
          <span className="font-sans text-[10px] normal-case tracking-normal text-muted-foreground">
            {hint}
          </span>
        )}
      </h2>
      {children}
    </section>
  );
}

function Tile({
  label,
  value,
  sub,
}: {
  label: string;
  value: React.ReactNode;
  sub?: string | undefined;
}) {
  return (
    <div className="tarot p-4">
      <p className="font-display text-glow text-2xl">{value}</p>
      <p className="mt-1 text-xs text-muted-foreground">{label}</p>
      {sub && (
        <p className="font-serif mt-0.5 truncate text-xs italic text-muted-foreground">{sub}</p>
      )}
    </div>
  );
}

function Empty({ children }: { children: React.ReactNode }) {
  return <p className="font-serif italic text-muted-foreground">{children}</p>;
}

/** Single-series horizontal bars: one hue, label + value in text ink. */
function HBars({ rows, total, unit }: { rows: Count[]; total: number; unit?: string }) {
  const max = Math.max(...rows.map((r) => r.value), 1);
  return (
    <ul className="space-y-2">
      {rows.map((r) => (
        <li
          key={r.key}
          title={`${r.label}: ${r.value}${total ? ` (${Math.round((r.value / total) * 100)}%)` : ""}`}
        >
          <div className="mb-1 flex justify-between text-sm">
            <span className="truncate">{r.label}</span>
            <span className="shrink-0 text-muted-foreground">
              {r.value}
              {unit ? ` ${unit}` : ""}
            </span>
          </div>
          <div className="h-2 rounded-full bg-muted">
            <div
              className="h-full rounded-full"
              style={{ width: `${(r.value / max) * 100}%`, background: PINK }}
            />
          </div>
        </li>
      ))}
    </ul>
  );
}

/** Part-to-whole bar for 2–3 categories, with legend and direct labels so color is never alone. */
function Segmented({ rows }: { rows: Count[] }) {
  const total = rows.reduce((n, r) => n + r.value, 0) || 1;
  return (
    <div>
      <div
        className="flex h-4 gap-[2px] overflow-hidden rounded-full"
        role="img"
        aria-label={rows.map((r) => `${r.label} ${r.value}`).join(", ")}
      >
        {rows.map((r, i) => (
          <div
            key={r.key}
            title={`${r.label}: ${r.value}`}
            style={{ width: `${(r.value / total) * 100}%`, background: SERIES[i % SERIES.length] }}
          />
        ))}
      </div>
      <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-sm">
        {rows.map((r, i) => (
          <li key={r.key} className="flex items-center gap-1.5">
            <span
              className="size-2.5 rounded-full"
              style={{ background: SERIES[i % SERIES.length] }}
            />
            {r.label}
            <span className="text-muted-foreground">{Math.round((r.value / total) * 100)}%</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function GoalRing({ value, goal }: { value: number; goal: number }) {
  const pct = Math.min(1, goal ? value / goal : 0);
  const r = 34;
  const c = 2 * Math.PI * r;
  return (
    <svg
      viewBox="0 0 80 80"
      className="size-20 shrink-0"
      role="img"
      aria-label={`${value} of ${goal} books`}
    >
      <circle cx="40" cy="40" r={r} fill="none" stroke="var(--muted)" strokeWidth="7" />
      <circle
        cx="40"
        cy="40"
        r={r}
        fill="none"
        stroke={PINK}
        strokeWidth="7"
        strokeLinecap="round"
        strokeDasharray={`${c * pct} ${c}`}
        transform="rotate(-90 40 40)"
      />
      <text
        x="40"
        y="45"
        textAnchor="middle"
        className="font-display"
        fill="var(--foreground)"
        fontSize="15"
      >
        {value}/{goal}
      </text>
    </svg>
  );
}
