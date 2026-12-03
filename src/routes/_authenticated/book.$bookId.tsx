import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { ArrowLeft, Heart, Trash2 } from "lucide-react";
import { BookCover } from "@/components/magic/BookCover";
import { MoonRating } from "@/components/magic/MoonRating";
import { Chip } from "@/components/magic/Chip";
import { PhotoQuoteButton } from "@/components/magic/PhotoQuoteButton";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { db } from "@/lib/db/client";
import {
  STATUSES,
  progressOf,
  useBooks,
  useCustomShelves,
  useInvalidate,
  useQuotes,
  type Book,
  type BookUpdate,
} from "@/lib/library";
import {
  BOOK_TYPES,
  COMMON_GENRES,
  FORMATS,
  MOODS,
  PACES,
  readTraits,
  writeTraits,
  type Traits,
} from "@/lib/tags";
import { useCelebrate } from "@/lib/celebrate";
import { readLook, readSpinePhoto, withSpinePhoto, writeLook, type SpinePhoto } from "@/lib/look";
import { SpinePhotoButton } from "@/components/magic/SpinePhotoButton";
import { localDateStr } from "@/lib/dates";

export const Route = createFileRoute("/_authenticated/book/$bookId")({
  head: () => ({ meta: [{ title: "Book · Stacked" }] }),
  component: BookPage,
});

function BookPage() {
  const { bookId } = Route.useParams();
  const books = useBooks();
  const book = books.data?.find((b) => b.id === bookId);
  if (books.isLoading)
    return <p className="font-serif italic text-muted-foreground">Opening the tome…</p>;
  if (!book)
    return (
      <div className="tarot p-6 text-center">
        <p className="font-serif italic">This book has vanished from the shelves.</p>
        <Link to="/shelf" className="mt-3 inline-block text-rose underline">
          Back to the shelf
        </Link>
      </div>
    );
  return <BookEditor key={book.id} book={book} />;
}

function BookEditor({ book }: { book: Book }) {
  const navigate = useNavigate();
  const invalidate = useInvalidate();
  const { bookFinished, checkStreak } = useCelebrate();
  const customShelves = useCustomShelves();
  const quotes = useQuotes();
  const [d, setD] = useState<Book>(book);
  const [traits, setTraits] = useState<Traits>(() => readTraits(book.genres));
  const [newGenre, setNewGenre] = useState("");
  const [newShelf, setNewShelf] = useState("");
  const [quoteText, setQuoteText] = useState("");
  const [saving, setSaving] = useState(false);
  const dirty =
    JSON.stringify(d) !== JSON.stringify(book) ||
    writeTraits(traits).join() !== writeTraits(readTraits(book.genres)).join();

  useEffect(() => setD(book), [book]);

  const set = <K extends keyof Book>(k: K, v: Book[K]) => setD((p) => ({ ...p, [k]: v }));

  function setStatus(status: string) {
    const today = localDateStr();
    setD((p) => ({
      ...p,
      status,
      date_started: status === "currently-reading" && !p.date_started ? today : p.date_started,
      date_finished:
        status === "read" ? (p.date_finished ?? today) : status === "dnf" ? p.date_finished : null,
      current_page: status === "read" && p.page_count ? p.page_count : p.current_page,
    }));
  }

  async function saveSpinePhoto(photo: SpinePhoto | null) {
    setTraits((t) => ({ ...t, extra: withSpinePhoto(t.extra ?? [], photo) }));
    const { error } = await db
      .from("books")
      .update({ genres: withSpinePhoto(book.genres, photo) })
      .eq("id", book.id);
    if (error) toast.error(error.message);
    invalidate("books");
  }

  async function save() {
    setSaving(true);
    const patch: BookUpdate = {
      title: d.title.trim() || book.title,
      author: d.author,
      status: d.status,
      rating: d.rating,
      review: d.review?.trim() ? d.review : null,
      page_count: d.page_count,
      current_page: Math.max(0, Math.min(d.current_page, d.page_count ?? Number.MAX_SAFE_INTEGER)),
      date_started: d.date_started || null,
      date_finished: d.date_finished || null,
      series_name: d.series_name?.trim() ? d.series_name.trim() : null,
      series_number: d.series_number,
      custom_shelves: d.custom_shelves,
      favorite: d.favorite,
      genres: writeTraits(traits),
    };
    const { error } = await db.from("books").update(patch).eq("id", book.id);
    setSaving(false);
    if (error) {
      toast.error(error.message);
      return;
    }
    // Reading progress (or finishing) marks today as a reading day for her streak.
    const pagesNow = patch.current_page ?? 0;
    const progressed =
      pagesNow > book.current_page || (d.status === "read" && book.status !== "read");
    if (progressed) {
      await db.from("reading_sessions").insert({
        book_id: book.id,
        session_date: localDateStr(),
        pages_read: Math.max(1, pagesNow - book.current_page),
        duration_seconds: 0,
      });
      await invalidate("books", "sessions");
      checkStreak();
    } else await invalidate("books");
    toast.success("Saved ✦");
    if (d.status === "read" && book.status !== "read") bookFinished(d.title);
    localStorage.setItem("grimoire-library", "books");
    navigate({ to: "/shelf" });
  }

  async function remove() {
    if (!confirm(`Remove "${book.title}" from your library? Its quotes go with it.`)) return;
    const { error } = await db.from("books").delete().eq("id", book.id);
    if (error) {
      toast.error(error.message);
      return;
    }
    await invalidate("books", "quotes");
    navigate({ to: "/shelf" });
  }

  async function createShelf() {
    const name = newShelf.trim();
    if (!name) return;
    const { error } = await db.from("custom_shelves").insert({ name });
    if (error && !error.message.includes("duplicate")) {
      toast.error(error.message);
      return;
    }
    await invalidate("custom_shelves");
    set("custom_shelves", [...new Set([...d.custom_shelves, name])]);
    setNewShelf("");
  }

  async function addQuote(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const f = new FormData(form);
    const text = String(f.get("text") ?? "").trim();
    if (!text) return;
    const page = Number(f.get("page"));
    const { error } = await db
      .from("quotes")
      .insert({ book_id: book.id, text, page: page > 0 ? page : null });
    if (error) {
      toast.error(error.message);
      return;
    }
    form.reset();
    setQuoteText("");
    invalidate("quotes");
    toast.success("Quote captured in a jar of starlight ✨");
  }

  async function deleteQuote(id: string) {
    const { error } = await db.from("quotes").delete().eq("id", id);
    if (error) {
      toast.error(error.message);
      return;
    }
    invalidate("quotes");
  }

  const sgDetails = (traits.extra ?? []).flatMap((t) => {
    if (t.startsWith("cw:")) return [`⚠︎ ${t.slice(3)}`];
    const m = t.match(/^sg:(\w+)=(\w+)$/);
    if (!m) return [];
    const [, k, v] = m;
    if (k === "drive")
      return [
        v === "mix" ? "Plot + character driven" : `${v![0]!.toUpperCase()}${v!.slice(1)}-driven`,
      ];
    const label = {
      dev: "Strong character development",
      loveable: "Loveable characters",
      diverse: "Diverse cast",
      flawed: "Flawed characters",
    }[k!];
    return label ? [`${label}: ${v}`] : [];
  });
  const toggle = (list: string[], v: string) =>
    list.includes(v) ? list.filter((x) => x !== v) : [...list, v];
  const myQuotes = (quotes.data ?? []).filter((q) => q.book_id === book.id);
  const shelfNames = [
    ...new Set([...(customShelves.data ?? []).map((s) => s.name), ...d.custom_shelves]),
  ];

  return (
    <div className="space-y-5 pb-20">
      <button
        onClick={() => history.back()}
        className="flex items-center gap-1 text-sm text-muted-foreground"
      >
        <ArrowLeft className="size-4" /> Back
      </button>

      <div className="tarot flex gap-4 p-4">
        <BookCover title={d.title} author={d.author} src={d.cover_url} className="w-28 shrink-0" />
        <div className="min-w-0 flex-1 space-y-2">
          <textarea
            value={d.title}
            onChange={(e) => set("title", e.target.value.replace(/\n/g, " "))}
            rows={Math.min(4, Math.max(1, Math.ceil(d.title.length / 16)))}
            className="font-display w-full resize-none border-0 bg-transparent p-0 text-lg leading-snug outline-none focus-visible:ring-1 focus-visible:ring-ring"
            aria-label="Title"
          />
          <Input
            value={d.author}
            onChange={(e) => set("author", e.target.value)}
            placeholder="Author"
            className="font-serif border-0 bg-transparent px-0 italic"
            aria-label="Author"
          />
          <MoonRating
            value={d.rating === null ? null : Number(d.rating)}
            onChange={(v) => set("rating", v)}
          />
          <button
            onClick={() => set("favorite", !d.favorite)}
            className={`flex items-center gap-1 text-sm ${d.favorite ? "text-primary text-glow" : "text-muted-foreground"}`}
          >
            <Heart className={`size-4 ${d.favorite ? "fill-current" : ""}`} />{" "}
            {d.favorite ? "A favorite" : "Mark as favorite"}
          </button>
        </div>
      </div>

      <Section title="Status">
        <div className="flex flex-wrap gap-1.5">
          {STATUSES.map((s) => (
            <Chip key={s.key} active={d.status === s.key} onClick={() => setStatus(s.key)}>
              {s.glyph} {s.label}
            </Chip>
          ))}
        </div>
      </Section>

      <Section title="Progress">
        <div className="flex items-center gap-2 text-sm">
          <span className="text-muted-foreground">Page</span>
          <Input
            type="number"
            inputMode="numeric"
            value={d.current_page}
            onChange={(e) => set("current_page", Number(e.target.value) || 0)}
            className="w-20"
            aria-label="Current page"
          />
          <span className="text-muted-foreground">of</span>
          <Input
            type="number"
            inputMode="numeric"
            value={d.page_count ?? ""}
            onChange={(e) =>
              set("page_count", Number(e.target.value) > 0 ? Number(e.target.value) : null)
            }
            className="w-20"
            aria-label="Total pages"
          />
          <span className="ml-auto font-display text-gold">{progressOf(d)}%</span>
        </div>
        {d.page_count ? (
          <input
            type="range"
            min={0}
            max={d.page_count}
            value={d.current_page}
            onChange={(e) => set("current_page", Number(e.target.value))}
            className="mt-3 w-full accent-[var(--primary)]"
            aria-label="Progress slider"
          />
        ) : null}
        <div className="mt-3 grid grid-cols-2 gap-2 text-xs text-muted-foreground">
          <label className="min-w-0">
            Started
            <Input
              type="date"
              value={d.date_started ?? ""}
              className="block h-10 w-full min-w-0 appearance-none"
              onChange={(e) => set("date_started", e.target.value || null)}
            />
          </label>
          <label className="min-w-0">
            Finished
            <Input
              type="date"
              value={d.date_finished ?? ""}
              className="block h-10 w-full min-w-0 appearance-none"
              onChange={(e) => set("date_finished", e.target.value || null)}
            />
          </label>
        </div>
      </Section>

      <Section title="Moods" hint="How did it feel?">
        <div className="flex flex-wrap gap-1.5">
          {MOODS.map((m) => (
            <Chip
              key={m.key}
              active={traits.moods.includes(m.key)}
              onClick={() => setTraits((t) => ({ ...t, moods: toggle(t.moods, m.key) }))}
            >
              {m.glyph} {m.label}
            </Chip>
          ))}
        </div>
      </Section>

      <Section title="On the shelf">
        <div className="grid grid-cols-2 gap-2">
          {(["spine", "cover"] as const).map((f) => {
            const look = readLook(traits.extra);
            const active = (look.face ?? "spine") === f;
            return (
              <Chip
                key={f}
                active={active}
                className="py-2 text-sm"
                onClick={() =>
                  setTraits((t) => ({
                    ...t,
                    extra: writeLook(t.extra ?? [], { ...readLook(t.extra), face: f }),
                  }))
                }
              >
                {f === "spine" ? "📚 Show spine" : "🖼️ Show cover"}
              </Chip>
            );
          })}
        </div>
        <div className="mt-3">
          <SpinePhotoButton
            bookId={book.id}
            current={readSpinePhoto(book.genres)}
            onChange={saveSpinePhoto}
          />
        </div>
        <p className="mt-2 text-xs text-muted-foreground">
          More spine styles, colors and lettering: tap the brush on your shelf, then tap this book.
        </p>
      </Section>

      {sgDetails.length > 0 && (
        <Section title="From StoryGraph">
          <div className="flex flex-wrap gap-1.5">
            {sgDetails.map((d) => (
              <span
                key={d}
                className="rounded-full border border-border px-3 py-1 text-xs text-muted-foreground"
              >
                {d}
              </span>
            ))}
          </div>
        </Section>
      )}

      <Section title="Format & copies">
        <div className="flex flex-wrap gap-1.5">
          {FORMATS.map((f) => (
            <Chip
              key={f.key}
              active={traits.format === f.key}
              onClick={() =>
                setTraits((t) => ({ ...t, format: t.format === f.key ? null : f.key }))
              }
            >
              {f.glyph} {f.label}
            </Chip>
          ))}
          <Chip
            active={!!traits.owned}
            onClick={() => setTraits((t) => ({ ...t, owned: !t.owned }))}
          >
            🏠 I own it
          </Chip>
        </div>
        <div className="mt-3 flex items-center gap-3 text-sm">
          <span className="text-muted-foreground">Times read</span>
          <button
            type="button"
            className="glass size-8 rounded-full"
            aria-label="One fewer read"
            onClick={() =>
              setTraits((t) => ({
                ...t,
                reads: Math.max(0, (t.reads || (d.status === "read" ? 1 : 0)) - 1),
              }))
            }
          >
            −
          </button>
          <span className="font-display w-6 text-center text-gold">
            {traits.reads || (d.status === "read" ? 1 : 0)}
          </span>
          <button
            type="button"
            className="glass size-8 rounded-full"
            aria-label="One more read"
            onClick={() =>
              setTraits((t) => ({ ...t, reads: (t.reads || (d.status === "read" ? 1 : 0)) + 1 }))
            }
          >
            +
          </button>
        </div>
      </Section>

      <Section title="Pace & type">
        <div className="flex flex-wrap gap-1.5">
          {PACES.map((p) => (
            <Chip
              key={p.key}
              active={traits.pace === p.key}
              onClick={() => setTraits((t) => ({ ...t, pace: t.pace === p.key ? null : p.key }))}
            >
              {p.label} pace
            </Chip>
          ))}
          <span className="w-full" />
          {BOOK_TYPES.map((p) => (
            <Chip
              key={p.key}
              active={traits.type === p.key}
              onClick={() => setTraits((t) => ({ ...t, type: t.type === p.key ? null : p.key }))}
            >
              {p.label}
            </Chip>
          ))}
        </div>
      </Section>

      <Section title="Genres">
        <div className="flex flex-wrap gap-1.5">
          {[...new Set([...COMMON_GENRES, ...traits.genres])].map((g) => (
            <Chip
              key={g}
              active={traits.genres.includes(g)}
              onClick={() => setTraits((t) => ({ ...t, genres: toggle(t.genres, g) }))}
            >
              {g}
            </Chip>
          ))}
        </div>
        <form
          className="mt-2 flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            const g = newGenre.trim().toLowerCase();
            if (g) setTraits((t) => ({ ...t, genres: [...new Set([...t.genres, g])] }));
            setNewGenre("");
          }}
        >
          <Input
            value={newGenre}
            onChange={(e) => setNewGenre(e.target.value)}
            placeholder="Add a genre"
          />
          <Button type="submit" variant="secondary">
            Add
          </Button>
        </form>
      </Section>

      <Section title="Series">
        <div className="flex gap-2">
          <Input
            value={d.series_name ?? ""}
            onChange={(e) => set("series_name", e.target.value)}
            placeholder="Series name"
          />
          <Input
            type="number"
            inputMode="decimal"
            value={d.series_number ?? ""}
            onChange={(e) =>
              set("series_number", e.target.value === "" ? null : Number(e.target.value))
            }
            placeholder="#"
            className="w-20"
            aria-label="Number in series"
          />
        </div>
      </Section>

      <Section title="My shelves">
        <div className="flex flex-wrap gap-1.5">
          {shelfNames.map((s) => (
            <Chip
              key={s}
              active={d.custom_shelves.includes(s)}
              onClick={() => set("custom_shelves", toggle(d.custom_shelves, s))}
            >
              ❦ {s}
            </Chip>
          ))}
        </div>
        <div className="mt-2 flex gap-2">
          <Input
            value={newShelf}
            onChange={(e) => setNewShelf(e.target.value)}
            placeholder="New shelf name"
          />
          <Button type="button" variant="secondary" onClick={createShelf}>
            Create
          </Button>
        </div>
      </Section>

      <Section title="Review & notes">
        <Textarea
          rows={5}
          value={d.review ?? ""}
          onChange={(e) => set("review", e.target.value)}
          placeholder="Write your thoughts about this book…"
          className="font-serif text-base"
        />
      </Section>

      <Section title="Favorite quotes">
        <form onSubmit={addQuote} className="space-y-2">
          <Textarea
            name="text"
            rows={3}
            value={quoteText}
            onChange={(e) => setQuoteText(e.target.value)}
            placeholder="“A line worth keeping…”"
            className="font-serif text-base"
          />
          <div className="flex items-center justify-between gap-2">
            <PhotoQuoteButton onText={(t) => setQuoteText(t)} />
            {quoteText.length > 280 && (
              <span className="text-xs text-muted-foreground">Trim it to the line you love ✂︎</span>
            )}
          </div>
          <div className="flex gap-2">
            <Input
              name="page"
              type="number"
              inputMode="numeric"
              placeholder="Page"
              className="w-24"
            />
            <Button type="submit" variant="secondary" className="flex-1">
              Save quote
            </Button>
          </div>
        </form>
        <ul className="mt-3 space-y-2">
          {myQuotes.map((q) => (
            <li key={q.id} className="flex gap-2 rounded-lg bg-muted/50 p-3">
              <p className="font-serif flex-1 italic">
                “{q.text}”
                {q.page ? (
                  <span className="not-italic text-xs text-gold"> · p.{q.page}</span>
                ) : null}
              </p>
              <button
                onClick={() => deleteQuote(q.id)}
                aria-label="Delete quote"
                className="text-muted-foreground"
              >
                <Trash2 className="size-4" />
              </button>
            </li>
          ))}
        </ul>
      </Section>

      <button onClick={remove} className="flex items-center gap-1 text-sm text-destructive">
        <Trash2 className="size-4" /> Remove book
      </button>

      {dirty && (
        <div className="fixed inset-x-0 bottom-[calc(env(safe-area-inset-bottom)+4.75rem)] z-30 mx-auto max-w-xl px-4">
          <Button
            onClick={save}
            disabled={saving}
            className="bg-magic glow w-full rounded-full py-6 font-display text-base"
          >
            {saving ? "Inscribing…" : "Save changes ✦"}
          </Button>
        </div>
      )}
    </div>
  );
}

function Section({
  title,
  hint,
  children,
}: {
  title: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <section className="tarot p-4">
      <h2 className="font-display mb-3 flex items-baseline gap-2 text-xs uppercase tracking-[0.25em] text-gold">
        {title}
        {hint && (
          <span className="font-serif text-sm normal-case tracking-normal text-muted-foreground italic">
            {hint}
          </span>
        )}
      </h2>
      {children}
    </section>
  );
}
