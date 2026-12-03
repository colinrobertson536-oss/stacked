import { createFileRoute, Link } from "@tanstack/react-router";
import { GoodreadsSync } from "@/components/magic/GoodreadsSync";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { FileUp, Wand2 } from "lucide-react";
import { PageHeader } from "@/components/magic/PageHeader";
import { Button } from "@/components/ui/button";
import { db } from "@/lib/db/client";
import { mapGoodreadsCsv, parseCsv, type GoodreadsParse } from "@/lib/goodreads";
import { isStoryGraphHeader, mapStoryGraphCsv } from "@/lib/storygraph";
import { useBooks, useInvalidate, type Book } from "@/lib/library";
import { LetterboxdImport } from "@/components/magic/LetterboxdImport";
import { searchOpenLibrary } from "@/lib/openlibrary";
import { genresFromSubjects, readTraits, writeTraits } from "@/lib/tags";

export const Route = createFileRoute("/_authenticated/import")({
  head: () => ({ meta: [{ title: "Import · Stacked" }] }),
  component: ImportPage,
});

const BATCH = 100;

function ImportPage() {
  const books = useBooks();
  const invalidate = useInvalidate();
  const fileRef = useRef<HTMLInputElement>(null);
  const [parsed, setParsed] = useState<(GoodreadsParse & { source: string }) | null>(null);
  const [progress, setProgress] = useState<{ done: number; total: number; label: string } | null>(
    null,
  );
  const [finished, setFinished] = useState<number | null>(null);
  const cancel = useRef(false);

  async function onFile(file: File) {
    try {
      const text = await file.text();
      const header = (parseCsv(text.slice(0, 4000))[0] ?? []).map((h) => h.trim());
      const storygraph = isStoryGraphHeader(header);
      const p = storygraph ? mapStoryGraphCsv(text) : mapGoodreadsCsv(text);
      if (p.books.length === 0) throw new Error("No books found in that file.");
      setParsed({ ...p, source: storygraph ? "StoryGraph" : "Goodreads" });
      setFinished(null);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't read that file");
    }
  }

  async function runImport() {
    if (!parsed) return;
    const total = parsed.books.length;
    setProgress({ done: 0, total, label: "Importing your books" });
    try {
      if (parsed.customShelves.length) {
        const { error } = await db.from("custom_shelves").upsert(
          parsed.customShelves.map((name) => ({ name })),
          { onConflict: "user_id,name", ignoreDuplicates: true },
        );
        if (error) throw error;
      }
      const withId = parsed.books.filter((b) => b.goodreads_id);
      const withoutId = parsed.books.filter((b) => !b.goodreads_id);
      let done = 0;
      for (let i = 0; i < withId.length; i += BATCH) {
        const { error } = await db
          .from("books")
          .upsert(withId.slice(i, i + BATCH), { onConflict: "user_id,goodreads_id" });
        if (error) throw error;
        done += Math.min(BATCH, withId.length - i);
        setProgress({ done, total, label: "Importing your books" });
      }
      for (let i = 0; i < withoutId.length; i += BATCH) {
        const { error } = await db.from("books").insert(withoutId.slice(i, i + BATCH));
        if (error) throw error;
        done += Math.min(BATCH, withoutId.length - i);
        setProgress({ done, total, label: "Importing your books" });
      }
      await invalidate("books", "custom_shelves");
      setFinished(total);
      setParsed(null);
      toast.success(`${total} books have joined your library ✨`);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Import failed");
    } finally {
      setProgress(null);
    }
  }

  const needsMagic = (books.data ?? []).filter(
    (b) => readTraits(b.genres).genres.length === 0 && !b.ol_key,
  );

  async function enrich() {
    const list = needsMagic;
    cancel.current = false;
    let done = 0;
    setProgress({ done, total: list.length, label: "Finding covers, pages & genres" });
    const worker = async (queue: Book[]) => {
      for (let b = queue.shift(); b && !cancel.current; b = queue.shift()) {
        try {
          const q = b.isbn13 ?? b.isbn ?? `${b.title} ${b.author}`;
          const [hit] = await searchOpenLibrary(q);
          const patch: Partial<Book> = { ol_key: hit?.key ?? "none" };
          if (hit) {
            const t = readTraits(b.genres);
            const g = genresFromSubjects(hit.subjects);
            patch.genres = writeTraits({
              ...t,
              genres: [...t.genres, ...g.genres],
              type: t.type ?? g.type,
            });
            if (!b.page_count && hit.page_count) patch.page_count = hit.page_count;
            if (!b.isbn && !b.isbn13 && hit.cover_url) patch.cover_url = hit.cover_url;
          }
          await db.from("books").update(patch).eq("id", b.id);
        } catch {
          /* skip this one */
        }
        done++;
        setProgress({ done, total: list.length, label: "Finding covers, pages & genres" });
      }
    };
    const queue = [...list];
    await Promise.all([worker(queue), worker(queue), worker(queue), worker(queue)]);
    await invalidate("books");
    setProgress(null);
    toast.success("The archives have been consulted ✦");
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="Import"
        subtitle="Bring your Goodreads, StoryGraph or Letterboxd library through the portal"
      />

      <GoodreadsSync />

      <details className="tarot p-4" open>
        <summary className="font-display cursor-pointer text-xs uppercase tracking-[0.25em] text-gold">
          From Goodreads
        </summary>
        <ol className="font-serif mt-2 list-decimal space-y-1 pl-5 text-base">
          <li>
            Open{" "}
            <a
              href="https://www.goodreads.com/review/import"
              target="_blank"
              rel="noreferrer"
              className="text-rose underline"
            >
              goodreads.com/review/import
            </a>{" "}
            and sign in (works in Safari or Chrome on your phone too, not the Goodreads app).
          </li>
          <li>
            Tap <b>Export Library</b>. After a minute a link appears under it: tap it to download
            the <b>.csv</b> file.
          </li>
          <li>
            Come back here, tap <b>Choose export file</b> below and pick it (on iPhone it's in{" "}
            <b>Files → Downloads</b>).
          </li>
        </ol>
      </details>
      <details className="tarot p-4">
        <summary className="font-display cursor-pointer text-xs uppercase tracking-[0.25em] text-gold">
          From StoryGraph
        </summary>
        <ol className="font-serif mt-2 list-decimal space-y-1 pl-5 text-base">
          <li>
            Open <span className="text-rose">thestorygraph.com</span>, tap your profile picture,
            then <b>Manage Account</b>.
          </li>
          <li>
            Scroll to <b>Manage Your Data</b> and choose <b>Export StoryGraph Library</b>.
          </li>
          <li>
            Download the <b>.csv</b> it emails or shows you. Moods, pace, ratings and tags come
            along.
          </li>
        </ol>
      </details>
      <p className="font-serif px-1 text-sm italic text-muted-foreground">
        Upload either file below. Re-importing updates books instead of duplicating them.
      </p>

      <input
        ref={fileRef}
        type="file"
        accept=".csv,text/csv"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) onFile(f);
          e.target.value = "";
        }}
      />

      {!parsed && !progress && (
        <Button
          onClick={() => fileRef.current?.click()}
          className="bg-magic glow w-full rounded-full py-6 font-display"
        >
          <FileUp className="size-5" /> Choose export file
        </Button>
      )}

      {parsed && !progress && (
        <div className="tarot space-y-3 p-4 text-center">
          <p className="font-serif text-xl italic">
            Found {parsed.books.length} books from {parsed.source}
          </p>
          <p className="text-sm text-muted-foreground">
            {parsed.books.filter((b) => b.status === "read").length} read ·{" "}
            {parsed.books.filter((b) => b.status === "currently-reading").length} reading ·{" "}
            {parsed.books.filter((b) => b.status === "to-read").length} want to read
            {parsed.customShelves.length ? ` · ${parsed.customShelves.length} custom shelves` : ""}
          </p>
          <Button onClick={runImport} className="bg-magic glow w-full rounded-full font-display">
            Cast the import spell
          </Button>
          <button
            className="text-sm text-muted-foreground underline"
            onClick={() => setParsed(null)}
          >
            Choose a different file
          </button>
        </div>
      )}

      {progress && (
        <div className="tarot space-y-3 p-5 text-center">
          <p className="font-serif text-lg italic">{progress.label}…</p>
          <div className="h-3 overflow-hidden rounded-full bg-muted">
            <div
              className="bg-magic shimmer h-full transition-all"
              style={{ width: `${progress.total ? (progress.done / progress.total) * 100 : 0}%` }}
            />
          </div>
          <p className="text-sm text-gold">
            {progress.done} / {progress.total}
          </p>
          {progress.label.startsWith("Finding") && (
            <button
              className="text-sm text-muted-foreground underline"
              onClick={() => (cancel.current = true)}
            >
              Stop for now
            </button>
          )}
        </div>
      )}

      {finished !== null && !progress && (
        <div className="tarot p-4 text-center">
          <p className="font-serif text-lg italic">{finished} books are now on your shelves 🌙</p>
          <Link to="/shelf" className="mt-2 inline-block text-rose underline">
            Go see them
          </Link>
        </div>
      )}

      {!progress && needsMagic.length > 0 && (
        <div className="tarot space-y-2 p-4">
          <h2 className="font-display text-xs uppercase tracking-[0.25em] text-gold">
            Fill in the gaps
          </h2>
          <p className="font-serif text-base">
            {needsMagic.length} books have no genres yet. Goodreads doesn't export them, but the
            Open Library archives can fill in genres, page counts and missing covers, which make
            your Stats much richer.
          </p>
          <Button onClick={enrich} variant="secondary" className="w-full rounded-full">
            <Wand2 className="size-4" /> Find genres & covers
          </Button>
        </div>
      )}
      <div className="pt-4">
        <h2 className="font-display mb-3 text-sm uppercase tracking-[0.25em] text-gold">
          Films & TV
        </h2>
        <LetterboxdImport />
      </div>
    </div>
  );
}
