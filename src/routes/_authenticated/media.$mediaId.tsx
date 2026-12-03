import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { ArrowLeft, Heart, Trash2 } from "lucide-react";
import { BookCover } from "@/components/magic/BookCover";
import { MoonRating } from "@/components/magic/MoonRating";
import { Chip } from "@/components/magic/Chip";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { db } from "@/lib/db/client";
import { useInvalidate, useMedia, type Book } from "@/lib/library";
import { MEDIA_STATUSES, defaultCase, mediaKind, mediaYear } from "@/lib/media";
import { MOODS, readTraits, writeTraits, type Traits } from "@/lib/tags";
import { readLook, readSpinePhoto, withSpinePhoto, writeLook, type SpinePhoto } from "@/lib/look";
import { SpinePhotoButton } from "@/components/magic/SpinePhotoButton";
import { localDateStr } from "@/lib/dates";

export const Route = createFileRoute("/_authenticated/media/$mediaId")({
  head: () => ({ meta: [{ title: "Screening room · Stacked" }] }),
  component: MediaPage,
});

const SCREEN_GENRES = [
  "romance",
  "drama",
  "comedy",
  "fantasy",
  "horror",
  "thriller",
  "mystery",
  "sci-fi",
  "animation",
  "documentary",
  "period",
  "musical",
];

function MediaPage() {
  const { mediaId } = Route.useParams();
  const media = useMedia();
  const item = media.data?.find((m) => m.id === mediaId);
  if (media.isLoading)
    return <p className="font-serif italic text-muted-foreground">Dimming the lights…</p>;
  if (!item)
    return (
      <div className="tarot p-6 text-center">
        <p className="font-serif italic">This title has slipped out of the screening room.</p>
        <Link to="/shelf" className="mt-3 inline-block text-rose underline">
          Back to the shelf
        </Link>
      </div>
    );
  return <MediaEditor key={item.id} item={item} />;
}

function MediaEditor({ item }: { item: Book }) {
  const navigate = useNavigate();
  const invalidate = useInvalidate();
  const [d, setD] = useState<Book>(item);
  const [traits, setTraits] = useState<Traits>(() => readTraits(item.genres));
  const [saving, setSaving] = useState(false);
  useEffect(() => setD(item), [item]);
  const kind = mediaKind(item);
  const year = mediaYear(item);
  const set = <K extends keyof Book>(k: K, v: Book[K]) => setD((p) => ({ ...p, [k]: v }));
  const toggle = (list: string[], v: string) =>
    list.includes(v) ? list.filter((x) => x !== v) : [...list, v];
  const dirty =
    JSON.stringify(d) !== JSON.stringify(item) ||
    writeTraits(traits).join() !== writeTraits(readTraits(item.genres)).join();

  async function saveSpinePhoto(photo: SpinePhoto | null) {
    setTraits((t) => ({ ...t, extra: withSpinePhoto(t.extra ?? [], photo) }));
    const { error } = await db
      .from("books")
      .update({ genres: withSpinePhoto(item.genres, photo) })
      .eq("id", item.id);
    if (error) toast.error(error.message);
    invalidate("books");
  }

  async function save() {
    setSaving(true);
    const genres = writeTraits(traits);
    const { error } = await db
      .from("books")
      .update({
        title: d.title.trim() || item.title,
        author: d.author,
        status: d.status,
        rating: d.rating,
        review: d.review?.trim() ? d.review : null,
        page_count: d.page_count,
        date_started: d.date_started || null,
        date_finished: d.date_finished || null,
        favorite: d.favorite,
        genres,
      })
      .eq("id", item.id);
    setSaving(false);
    if (error) {
      toast.error(error.message);
      return;
    }
    await invalidate("books");
    toast.success("Saved to the screening room 🎬");
    localStorage.setItem("grimoire-library", "media");
    navigate({ to: "/shelf" });
  }

  async function remove() {
    if (!confirm(`Remove "${item.title}"?`)) return;
    const { error } = await db.from("books").delete().eq("id", item.id);
    if (error) {
      toast.error(error.message);
      return;
    }
    await invalidate("books");
    navigate({ to: "/shelf" });
  }

  const face = readLook(traits.extra).face ?? "spine";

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
          <p className="text-[10px] uppercase tracking-[0.25em] text-gold">
            {kind === "tv" ? "TV show" : "Film"}
            {year ? ` · ${year}` : ""}
          </p>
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
            placeholder={kind === "tv" ? "Network" : "Director"}
            className="font-serif border-0 bg-transparent px-0 italic"
            aria-label={kind === "tv" ? "Network" : "Director"}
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
          {MEDIA_STATUSES.map((s) => (
            <Chip
              key={s.key}
              active={d.status === s.key}
              onClick={() =>
                setD((p) => ({
                  ...p,
                  status: s.key,
                  date_finished:
                    s.key === "read" ? (p.date_finished ?? localDateStr()) : p.date_finished,
                  date_started:
                    s.key === "currently-reading" && !p.date_started
                      ? localDateStr()
                      : p.date_started,
                }))
              }
            >
              {s.glyph} {s.label}
            </Chip>
          ))}
        </div>
        <div className="mt-3 grid grid-cols-2 gap-2 text-xs text-muted-foreground">
          <label>
            {kind === "tv" ? "Started" : "Watched on"}
            <Input
              type="date"
              value={(kind === "tv" ? d.date_started : d.date_finished) ?? ""}
              onChange={(e) =>
                set(kind === "tv" ? "date_started" : "date_finished", e.target.value || null)
              }
            />
          </label>
          {kind === "tv" ? (
            <label>
              Finished
              <Input
                type="date"
                value={d.date_finished ?? ""}
                onChange={(e) => set("date_finished", e.target.value || null)}
              />
            </label>
          ) : (
            <label>
              Runtime (min)
              <Input
                type="number"
                inputMode="numeric"
                value={d.page_count ?? ""}
                onChange={(e) =>
                  set("page_count", Number(e.target.value) > 0 ? Number(e.target.value) : null)
                }
              />
            </label>
          )}
        </div>
        <div className="mt-3 flex items-center gap-3 text-sm">
          <span className="text-muted-foreground">Times watched</span>
          <button
            type="button"
            className="glass size-8 rounded-full"
            aria-label="One fewer"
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
            aria-label="One more"
            onClick={() =>
              setTraits((t) => ({ ...t, reads: (t.reads || (d.status === "read" ? 1 : 0)) + 1 }))
            }
          >
            +
          </button>
        </div>
      </Section>

      <Section title="On the shelf">
        <div className="grid grid-cols-2 gap-2">
          {(["spine", "cover"] as const).map((f) => (
            <Chip
              key={f}
              active={face === f}
              className="py-2 text-sm"
              onClick={() =>
                setTraits((t) => ({
                  ...t,
                  extra: writeLook(t.extra ?? [], { ...readLook(t.extra), face: f }),
                }))
              }
            >
              {f === "spine" ? "📼 Show case spine" : "🖼️ Show poster"}
            </Chip>
          ))}
        </div>
      </Section>

      <Section title="Real spine">
        <SpinePhotoButton
          bookId={item.id}
          current={readSpinePhoto(item.genres)}
          onChange={saveSpinePhoto}
          label="Photograph your copy's spine"
        />
        <p className="mt-2 text-xs text-muted-foreground">
          Snap the spine of your actual DVD or tape and it stands on the shelf exactly as it looks.
        </p>
      </Section>

      <Section title="Case">
        <div className="grid grid-cols-2 gap-2">
          {(["dvd", "vhs"] as const).map((c) => {
            const cur = readLook(traits.extra).case ?? defaultCase();
            return (
              <Chip
                key={c}
                active={cur === c}
                className="py-2 text-sm"
                onClick={() =>
                  setTraits((t) => ({
                    ...t,
                    extra: writeLook(t.extra ?? [], { ...readLook(t.extra), case: c }),
                  }))
                }
              >
                {c === "dvd" ? "📀 DVD case" : "📼 VHS tape"}
              </Chip>
            );
          })}
        </div>
      </Section>

      <Section title="Moods">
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

      <Section title="Genres">
        <div className="flex flex-wrap gap-1.5">
          {[
            ...new Set([
              ...SCREEN_GENRES,
              ...traits.genres.filter((g) => !g.startsWith("media:") && !g.startsWith("year:")),
            ]),
          ].map((g) => (
            <Chip
              key={g}
              active={traits.genres.includes(g)}
              onClick={() => setTraits((t) => ({ ...t, genres: toggle(t.genres, g) }))}
            >
              {g}
            </Chip>
          ))}
        </div>
      </Section>

      <Section title="Review & notes">
        <Textarea
          rows={5}
          value={d.review ?? ""}
          onChange={(e) => set("review", e.target.value)}
          placeholder="What lingered after the credits…"
          className="font-serif text-base"
        />
      </Section>

      <button onClick={remove} className="flex items-center gap-1 text-sm text-destructive">
        <Trash2 className="size-4" /> Remove
      </button>

      {dirty && (
        <div className="fixed inset-x-0 bottom-[calc(env(safe-area-inset-bottom)+5rem)] z-30 mx-auto max-w-xl px-4">
          <Button
            onClick={save}
            disabled={saving}
            className="bg-magic glow w-full rounded-full py-6 font-display text-base"
          >
            {saving ? "Saving…" : "Save changes ✦"}
          </Button>
        </div>
      )}
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="tarot p-4">
      <h2 className="font-display mb-3 text-xs uppercase tracking-[0.25em] text-gold">{title}</h2>
      {children}
    </section>
  );
}
