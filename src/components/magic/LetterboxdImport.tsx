import { useRef, useState } from "react";
import { toast } from "sonner";
import { Clapperboard, Wand2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { db } from "@/lib/db/client";
import type { GoodreadsParse } from "@/lib/goodreads";
import { useInvalidate, useMedia } from "@/lib/library";
import { lookupFilm, mapLetterboxd, mediaYear, readLetterboxdFiles } from "@/lib/media";

const BATCH = 100;

export function LetterboxdImport() {
  const media = useMedia();
  const invalidate = useInvalidate();
  const input = useRef<HTMLInputElement>(null);
  const [parsed, setParsed] = useState<GoodreadsParse | null>(null);
  const [progress, setProgress] = useState<{ done: number; total: number; label: string } | null>(
    null,
  );
  const cancel = useRef(false);

  async function onFiles(list: FileList) {
    try {
      const files = await readLetterboxdFiles(list);
      if (!Object.keys(files).length)
        throw new Error(
          "No Letterboxd files found. Choose the ZIP from Letterboxd, or its watched/diary/ratings CSVs.",
        );
      const p = mapLetterboxd(files);
      if (!p.books.length) throw new Error("No films found in those files.");
      setParsed(p);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't read those files");
    }
  }

  async function runImport() {
    if (!parsed) return;
    const total = parsed.books.length;
    setProgress({ done: 0, total, label: "Rolling the film" });
    try {
      for (let i = 0; i < total; i += BATCH) {
        const { error } = await db
          .from("books")
          .upsert(parsed.books.slice(i, i + BATCH), { onConflict: "user_id,goodreads_id" });
        if (error) throw error;
        setProgress({ done: Math.min(total, i + BATCH), total, label: "Rolling the film" });
      }
      await invalidate("books");
      toast.success(`${total} films have joined your screening room 🎬`);
      setParsed(null);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Import failed");
    } finally {
      setProgress(null);
    }
  }

  const needsPosters = (media.data ?? []).filter((m) => !m.cover_url && !m.ol_key);

  async function findPosters() {
    cancel.current = false;
    const queue = [...needsPosters];
    let done = 0;
    setProgress({ done, total: queue.length, label: "Finding posters & directors" });
    const worker = async () => {
      for (let m = queue.shift(); m && !cancel.current; m = queue.shift()) {
        try {
          const hit = await lookupFilm(m.title, mediaYear(m));
          await db
            .from("books")
            .update(
              hit
                ? { cover_url: hit.poster, author: m.author || hit.by, ol_key: hit.key }
                : { ol_key: "none" },
            )
            .eq("id", m.id);
        } catch {
          /* skip */
        }
        done++;
        setProgress({ done, total: needsPosters.length, label: "Finding posters & directors" });
      }
    };
    await Promise.all([worker(), worker(), worker()]);
    await invalidate("books");
    setProgress(null);
    toast.success("Posters found ✦");
  }

  return (
    <section className="space-y-3">
      <details className="tarot p-4">
        <summary className="font-display cursor-pointer text-xs uppercase tracking-[0.25em] text-gold">
          From Letterboxd (films)
        </summary>
        <ol className="font-serif mt-2 list-decimal space-y-1 pl-5 text-base">
          <li>
            Open{" "}
            <a
              href="https://letterboxd.com/settings/data/"
              target="_blank"
              rel="noreferrer"
              className="text-rose underline"
            >
              letterboxd.com/settings/data
            </a>{" "}
            and sign in (in Safari or Chrome, not the Letterboxd app).
          </li>
          <li>
            Tap <b>Export your data</b> and download the <b>.zip</b> (on iPhone it lands in{" "}
            <b>Files → Downloads</b>).
          </li>
          <li>
            Upload the ZIP here. Watched dates, ratings, rewatches, reviews, tags and your watchlist
            come along.
          </li>
        </ol>
      </details>

      <input
        ref={input}
        type="file"
        multiple
        accept=".zip,.csv,application/zip,text/csv"
        className="hidden"
        onChange={(e) => {
          if (e.target.files?.length) onFiles(e.target.files);
          e.target.value = "";
        }}
      />

      {!parsed && !progress && (
        <Button
          onClick={() => input.current?.click()}
          variant="secondary"
          className="w-full rounded-full py-6"
        >
          <Clapperboard className="size-5" /> Choose Letterboxd export
        </Button>
      )}

      {parsed && !progress && (
        <div className="tarot space-y-3 p-4 text-center">
          <p className="font-serif text-xl italic">Found {parsed.books.length} films</p>
          <p className="text-sm text-muted-foreground">
            {parsed.books.filter((b) => b.status === "read").length} watched ·{" "}
            {parsed.books.filter((b) => b.status === "to-read").length} on the watchlist ·{" "}
            {parsed.books.filter((b) => b.rating).length} rated
          </p>
          <Button onClick={runImport} className="bg-magic glow w-full rounded-full font-display">
            Import films
          </Button>
          <button
            className="text-sm text-muted-foreground underline"
            onClick={() => setParsed(null)}
          >
            Choose different files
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

      {!progress && needsPosters.length > 0 && (
        <div className="tarot space-y-2 p-4">
          <p className="font-serif text-base">
            {needsPosters.length} films don't have posters yet. Letterboxd's export doesn't include
            them, so let's look them up.
          </p>
          <Button onClick={findPosters} variant="secondary" className="w-full rounded-full">
            <Wand2 className="size-4" /> Find posters & directors
          </Button>
        </div>
      )}
    </section>
  );
}
