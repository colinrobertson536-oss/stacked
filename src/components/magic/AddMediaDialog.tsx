import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";
import { Clapperboard, Loader2, Search, Tv } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { BookCover } from "@/components/magic/BookCover";
import { db } from "@/lib/db/client";
import { useInvalidate } from "@/lib/library";
import {
  MEDIA_STATUSES,
  mediaToInsert,
  searchFilms,
  searchShows,
  type MediaKind,
  type MediaResult,
} from "@/lib/media";
import { cn } from "@/lib/utils";

export function AddMediaDialog({
  trigger,
  defaultStatus = "read",
}: {
  trigger: ReactNode;
  defaultStatus?: string;
}) {
  const [open, setOpen] = useState(false);
  const [kind, setKind] = useState<MediaKind>("movie");
  const [manual, setManual] = useState(false);
  const [status, setStatus] = useState(defaultStatus);
  const [q, setQ] = useState("");
  const [results, setResults] = useState<MediaResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState<string | null>(null);
  const invalidate = useInvalidate();
  const navigate = useNavigate();

  useEffect(() => setStatus(defaultStatus), [defaultStatus]);

  useEffect(() => {
    if (manual || q.trim().length < 2) {
      setResults([]);
      return;
    }
    const ctrl = new AbortController();
    const t = setTimeout(async () => {
      setLoading(true);
      try {
        setResults(
          await (kind === "movie" ? searchFilms(q, ctrl.signal) : searchShows(q, ctrl.signal)),
        );
      } catch (e) {
        if (!ctrl.signal.aborted) toast.error(e instanceof Error ? e.message : "Search failed");
      } finally {
        if (!ctrl.signal.aborted) setLoading(false);
      }
    }, 400);
    return () => {
      clearTimeout(t);
      ctrl.abort();
    };
  }, [q, kind, manual]);

  async function add(row: ReturnType<typeof mediaToInsert>, key: string) {
    setSaving(key);
    const { data, error } = await db.from("books").insert(row).select("id").single();
    setSaving(null);
    if (error) {
      toast.error(error.message);
      return;
    }
    await invalidate("books");
    toast.success(`${row.title} added to your screening room 🎬`);
    setOpen(false);
    setQ("");
    navigate({ to: "/media/$mediaId", params: { mediaId: data.id } });
  }

  function addManual(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const title = String(f.get("title") ?? "").trim();
    if (!title) return;
    const year = Number(f.get("year")) || null;
    add(
      mediaToInsert(
        {
          kind,
          key: "",
          title,
          year,
          by: String(f.get("by") ?? "").trim(),
          poster: null,
          runtime: null,
          genres: [],
          blurb: "",
        },
        status,
      ),
      "manual",
    );
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent className="tarot max-h-[85dvh] overflow-y-auto border-0 sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="text-magic">Add to the screening room</DialogTitle>
        </DialogHeader>
        <div className="grid grid-cols-2 gap-2">
          {(["movie", "tv"] as const).map((k) => (
            <button
              key={k}
              type="button"
              onClick={() => setKind(k)}
              className={cn(
                "flex items-center justify-center gap-1.5 rounded-full border py-2 text-sm",
                kind === k
                  ? "bg-magic border-transparent text-primary-foreground"
                  : "text-muted-foreground",
              )}
            >
              {k === "movie" ? <Clapperboard className="size-4" /> : <Tv className="size-4" />}
              {k === "movie" ? "Film" : "TV show"}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap gap-1.5">
          {MEDIA_STATUSES.map((s) => (
            <button
              key={s.key}
              type="button"
              onClick={() => setStatus(s.key)}
              className={`rounded-full border px-3 py-1 text-xs ${status === s.key ? "bg-magic border-transparent text-primary-foreground" : "text-muted-foreground"}`}
            >
              {s.glyph} {s.label}
            </button>
          ))}
        </div>
        {!manual ? (
          <>
            <div className="relative">
              <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                autoFocus
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder={kind === "movie" ? "Film title" : "Show title"}
                className="pl-9"
              />
            </div>
            {loading && (
              <p className="flex items-center gap-2 text-sm text-muted-foreground">
                <Loader2 className="size-4 animate-spin" /> Searching the listings…
              </p>
            )}
            <ul className="space-y-2">
              {results.map((r) => (
                <li key={r.key}>
                  <button
                    type="button"
                    disabled={saving !== null}
                    onClick={() => add(mediaToInsert(r, status), r.key)}
                    className="flex w-full items-center gap-3 rounded-lg p-2 text-left hover:bg-muted/60"
                  >
                    <BookCover
                      title={r.title}
                      author={r.by}
                      src={r.poster}
                      className="w-11 shrink-0"
                    />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-medium">
                        {r.title}
                        {r.year ? <span className="text-muted-foreground"> ({r.year})</span> : null}
                      </span>
                      <span className="font-serif block truncate text-sm italic text-muted-foreground">
                        {r.kind === "movie" ? r.by || r.blurb : r.blurb}
                      </span>
                    </span>
                    {saving === r.key && <Loader2 className="size-4 animate-spin" />}
                  </button>
                </li>
              ))}
            </ul>
            <button
              type="button"
              className="text-sm text-rose underline"
              onClick={() => setManual(true)}
            >
              Can't find it? Add it by hand
            </button>
          </>
        ) : (
          <form onSubmit={addManual} className="space-y-3">
            <Input name="title" placeholder="Title" required autoFocus />
            <div className="grid grid-cols-2 gap-2">
              <Input name="year" type="number" inputMode="numeric" placeholder="Year" />
              <Input name="by" placeholder={kind === "movie" ? "Director" : "Network"} />
            </div>
            <Button
              type="submit"
              className="bg-magic glow w-full rounded-full"
              disabled={saving !== null}
            >
              Add it
            </Button>
            <button
              type="button"
              className="text-sm text-rose underline"
              onClick={() => setManual(false)}
            >
              Back to search
            </button>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
