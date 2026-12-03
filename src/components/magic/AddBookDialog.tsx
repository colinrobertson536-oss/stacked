import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";
import { Link2, Loader2, ScanBarcode, Search } from "lucide-react";
import { useCallback } from "react";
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
import { BarcodeScanner } from "@/components/magic/BarcodeScanner";
import { db } from "@/lib/db/client";
import { searchOpenLibrary, olToInsert, type OLResult } from "@/lib/openlibrary";
import { STATUSES, useInvalidate } from "@/lib/library";
import { readClipboardText } from "@/lib/native";

export function AddBookDialog({
  trigger,
  defaultStatus = "to-read",
}: {
  trigger: ReactNode;
  defaultStatus?: string;
}) {
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<"search" | "manual" | "scan">("search");
  const [status, setStatus] = useState(defaultStatus);
  const [q, setQ] = useState("");
  const [results, setResults] = useState<OLResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState<string | null>(null);
  const invalidate = useInvalidate();
  const navigate = useNavigate();

  useEffect(() => setStatus(defaultStatus), [defaultStatus]);
  useEffect(() => {
    if (!open) setMode("search");
  }, [open]);

  const onIsbn = useCallback((isbn: string) => {
    setQ(isbn);
    setMode("search");
    toast.success(`Found ISBN ${isbn} ✨`);
  }, []);

  useEffect(() => {
    if (mode !== "search" || q.trim().length < 2) {
      setResults([]);
      return;
    }
    const ctrl = new AbortController();
    const t = setTimeout(async () => {
      setLoading(true);
      try {
        setResults(await searchOpenLibrary(q, ctrl.signal));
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
  }, [q, mode]);

  async function add(row: ReturnType<typeof olToInsert>, key: string) {
    setSaving(key);
    const { data, error } = await db.from("books").insert(row).select("id").single();
    setSaving(null);
    if (error) {
      toast.error(error.message);
      return;
    }
    await invalidate("books");
    toast.success(`${row.title} added to your shelf ✨`);
    setOpen(false);
    setQ("");
    navigate({ to: "/book/$bookId", params: { bookId: data.id } });
  }

  function manual(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const title = String(f.get("title") ?? "").trim();
    if (!title) return;
    const pages = Number(f.get("pages"));
    add(
      {
        title,
        author: String(f.get("author") ?? "").trim(),
        page_count: pages > 0 ? pages : null,
        status,
        date_started: status === "currently-reading" ? new Date().toISOString().slice(0, 10) : null,
      },
      "manual",
    );
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent className="tarot max-h-[85dvh] grid-cols-[minmax(0,1fr)] overflow-x-hidden overflow-y-auto border-0 sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="text-magic">Add a book</DialogTitle>
        </DialogHeader>
        <div className="flex flex-wrap gap-1.5">
          {STATUSES.map((s) => (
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
        {mode === "scan" ? (
          <>
            <BarcodeScanner onIsbn={onIsbn} />
            <button
              type="button"
              className="text-sm text-rose underline"
              onClick={() => setMode("search")}
            >
              Back to search
            </button>
          </>
        ) : mode === "search" ? (
          <>
            <div className="relative">
              <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                autoFocus
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Title, author, ISBN or a store link"
                className="pl-9"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <Button
                type="button"
                variant="secondary"
                className="rounded-full"
                onClick={() => setMode("scan")}
              >
                <ScanBarcode className="size-4" /> Scan barcode
              </Button>
              <Button
                type="button"
                variant="secondary"
                className="rounded-full"
                onClick={async () => {
                  try {
                    const t = await readClipboardText();
                    if (t) setQ(t.trim());
                    else toast("Copy a book link first, then tap Paste link ✦");
                  } catch {
                    toast("Paste a book link into the search box ✦");
                  }
                }}
              >
                <Link2 className="size-4" /> Paste link
              </Button>
            </div>
            {loading && (
              <p className="flex items-center gap-2 text-sm text-muted-foreground">
                <Loader2 className="size-4 animate-spin" /> Consulting the archives…
              </p>
            )}
            <ul className="space-y-2">
              {results.map((r) => (
                <li key={r.key}>
                  <button
                    type="button"
                    disabled={saving !== null}
                    onClick={() => add(olToInsert(r, status), r.key)}
                    className="flex w-full items-center gap-3 rounded-lg p-2 text-left hover:bg-muted/60"
                  >
                    <BookCover
                      title={r.title}
                      author={r.author}
                      src={r.cover_url}
                      className="w-11 shrink-0"
                    />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-medium">{r.title}</span>
                      <span className="font-serif block truncate text-sm italic text-muted-foreground">
                        {r.author}
                        {r.year ? ` · ${r.year}` : ""}
                        {r.page_count ? ` · ${r.page_count}p` : ""}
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
              onClick={() => setMode("manual")}
            >
              Can't find it? Add it by hand
            </button>
          </>
        ) : (
          <form onSubmit={manual} className="space-y-3">
            <Input name="title" placeholder="Title" required autoFocus />
            <Input name="author" placeholder="Author" />
            <Input name="pages" type="number" inputMode="numeric" placeholder="Number of pages" />
            <Button
              type="submit"
              className="bg-magic glow w-full rounded-full"
              disabled={saving !== null}
            >
              Add to my shelf
            </Button>
            <button
              type="button"
              className="text-sm text-rose underline"
              onClick={() => setMode("search")}
            >
              Back to search
            </button>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
