import { useMemo, useState } from "react";
import { toast } from "sonner";
import { ArrowDown, ArrowUp, Plus, X } from "lucide-react";
import { Bookcase } from "@/components/magic/Bookcase";
import { BookCover } from "@/components/magic/BookCover";
import { Input } from "@/components/ui/input";
import { db } from "@/lib/db/client";
import { useInvalidate, type Book } from "@/lib/library";
import { readTraits, writeTraits } from "@/lib/tags";

export function rankedTop(books: Book[]): Book[] {
  return books
    .map((b) => ({ b, top: readTraits(b.genres).top ?? 0 }))
    .filter((x) => x.top > 0)
    .sort((a, b) => a.top - b.top)
    .map((x) => x.b);
}

export function Top10({ books, plateStyle }: { books: Book[]; plateStyle: string }) {
  const invalidate = useInvalidate();
  const [q, setQ] = useState("");
  const [busy, setBusy] = useState(false);
  const ranked = useMemo(() => rankedTop(books), [books]);

  /** Persist a new order: position in `ids` becomes the rank; anything dropped loses its rank. */
  async function save(ids: string[]) {
    setBusy(true);
    const changes = books
      .map((b) => {
        const t = readTraits(b.genres);
        const want = ids.indexOf(b.id) + 1 || null;
        return (t.top ?? null) === want
          ? null
          : { id: b.id, genres: writeTraits({ ...t, top: want }) };
      })
      .filter((c): c is { id: string; genres: string[] } => !!c);
    const results = await Promise.all(
      changes.map((c) => db.from("books").update({ genres: c.genres }).eq("id", c.id)),
    );
    setBusy(false);
    const failed = results.find((r) => r.error);
    if (failed?.error) toast.error(failed.error.message);
    await invalidate("books");
  }

  const ids = ranked.map((b) => b.id);
  const move = (i: number, d: -1 | 1) => {
    const next = [...ids];
    const j = i + d;
    if (j < 0 || j >= next.length) return;
    [next[i], next[j]] = [next[j]!, next[i]!];
    save(next);
  };

  const needle = q.trim().toLowerCase();
  const candidates = needle
    ? books
        .filter(
          (b) => !ids.includes(b.id) && `${b.title} ${b.author}`.toLowerCase().includes(needle),
        )
        .slice(0, 6)
    : [];

  return (
    <div className="space-y-4">
      <Bookcase
        books={ranked}
        decorations={[]}
        decorating={false}
        onRemoveDecoration={() => {}}
        plate="Top 10"
        plateStyle={plateStyle}
        minRows={1}
      />

      <ol className="tarot divide-y divide-border p-2">
        {ranked.length === 0 && (
          <li className="font-serif p-3 text-center italic text-muted-foreground">
            Crown your ten all-time favorites. Search below to add the first.
          </li>
        )}
        {ranked.map((b, i) => (
          <li key={b.id} className="flex items-center gap-3 p-2">
            <span className="font-display w-6 text-center text-lg text-gold">{i + 1}</span>
            <BookCover
              title={b.title}
              author={b.author}
              src={b.cover_url}
              className="w-8 shrink-0"
            />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm">{b.title}</span>
              <span className="font-serif block truncate text-sm italic text-muted-foreground">
                {b.author}
              </span>
            </span>
            <button
              disabled={busy || i === 0}
              onClick={() => move(i, -1)}
              aria-label={`Move ${b.title} up`}
              className="p-1 disabled:opacity-30"
            >
              <ArrowUp className="size-4" />
            </button>
            <button
              disabled={busy || i === ranked.length - 1}
              onClick={() => move(i, 1)}
              aria-label={`Move ${b.title} down`}
              className="p-1 disabled:opacity-30"
            >
              <ArrowDown className="size-4" />
            </button>
            <button
              disabled={busy}
              onClick={() => save(ids.filter((x) => x !== b.id))}
              aria-label={`Remove ${b.title} from Top 10`}
              className="p-1 text-muted-foreground"
            >
              <X className="size-4" />
            </button>
          </li>
        ))}
      </ol>

      {ranked.length < 10 ? (
        <div className="tarot space-y-2 p-3">
          <Input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search your library to add a favorite…"
          />
          <ul>
            {candidates.map((b) => (
              <li key={b.id}>
                <button
                  disabled={busy}
                  onClick={() => {
                    save([...ids, b.id]);
                    setQ("");
                  }}
                  className="flex w-full items-center gap-3 rounded-lg p-2 text-left hover:bg-muted/60"
                >
                  <BookCover
                    title={b.title}
                    author={b.author}
                    src={b.cover_url}
                    className="w-8 shrink-0"
                  />
                  <span className="min-w-0 flex-1 truncate text-sm">{b.title}</span>
                  <Plus className="size-4 text-primary" />
                </button>
              </li>
            ))}
            {needle && candidates.length === 0 && (
              <li className="font-serif p-2 text-sm italic text-muted-foreground">
                No match in your library.
              </li>
            )}
          </ul>
        </div>
      ) : (
        <p className="font-serif text-center text-sm italic text-muted-foreground">
          Your ten are chosen. Remove one to make room.
        </p>
      )}
    </div>
  );
}
