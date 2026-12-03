import { useMemo, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { db } from "@/lib/db/client";
import { useBooks, useInvalidate, type Book } from "@/lib/library";

export function normalizeTitle(t: string) {
  return t
    .toLowerCase()
    .replace(/\(.*?\)|\[.*?\]/g, "")
    .replace(/[:;].*$/, "")
    .replace(/^(the|a|an)\s+/, "")
    .replace(/[^\p{L}\p{N}]+/gu, "");
}

/** Books that share a normalized title + first author surname. */
export function findDuplicates(books: Book[]): Book[][] {
  const m = new Map<string, Book[]>();
  for (const b of books) {
    const surname = b.author.split(",")[0]?.trim().split(/\s+/).pop()?.toLowerCase() ?? "";
    const k = `${normalizeTitle(b.title)}|${surname}`;
    m.set(k, [...(m.get(k) ?? []), b]);
  }
  return [...m.values()].filter((g) => g.length > 1);
}

/** The copy worth keeping: read beats unread, then rated, reviewed, covered. */
function score(b: Book) {
  return (
    (b.status === "read" ? 8 : 0) + (b.rating ? 4 : 0) + (b.review ? 2 : 0) + (b.cover_url ? 1 : 0)
  );
}

export function DuplicateFinder() {
  const books = useBooks();
  const invalidate = useInvalidate();
  const [busy, setBusy] = useState(false);
  const groups = useMemo(() => findDuplicates(books.data ?? []), [books.data]);

  async function merge() {
    const extras = groups.flatMap((g) => [...g].sort((a, b) => score(b) - score(a)).slice(1));
    if (
      !confirm(
        `Remove ${extras.length} duplicate copies? The most complete copy of each book is kept, with its quotes.`,
      )
    )
      return;
    setBusy(true);
    const ids = extras.map((b) => b.id);
    const { error } = await db.from("books").delete().in("id", ids);
    setBusy(false);
    if (error) {
      toast.error(error.message);
      return;
    }
    await invalidate("books", "quotes");
    toast.success("The shelves are tidy ✨");
  }

  return (
    <section className="tarot space-y-2 p-4">
      <h2 className="font-display text-xs uppercase tracking-[0.25em] text-gold">
        Duplicate finder
      </h2>
      {groups.length === 0 ? (
        <p className="font-serif italic text-muted-foreground">
          No duplicates. Every book is one of a kind ✦
        </p>
      ) : (
        <>
          <ul className="space-y-1 text-sm">
            {groups.slice(0, 8).map((g) => (
              <li key={g[0]!.id} className="flex justify-between gap-2">
                <span className="truncate">{g[0]!.title}</span>
                <span className="shrink-0 text-muted-foreground">×{g.length}</span>
              </li>
            ))}
            {groups.length > 8 && (
              <li className="text-muted-foreground">…and {groups.length - 8} more</li>
            )}
          </ul>
          <Button
            onClick={merge}
            disabled={busy}
            variant="secondary"
            className="w-full rounded-full"
          >
            Keep the best copy of each
          </Button>
        </>
      )}
    </section>
  );
}
