import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { Share2 } from "lucide-react";
import { PageHeader } from "@/components/magic/PageHeader";
import { Input } from "@/components/ui/input";
import { useBooks, useQuotes, type Book, type Quote } from "@/lib/library";

export const Route = createFileRoute("/_authenticated/quotes")({
  head: () => ({ meta: [{ title: "Quotes · Stacked" }] }),
  component: QuotesPage,
});

function wrap(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let line = "";
  for (const w of words) {
    const test = line ? `${line} ${w}` : w;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = w;
    } else line = test;
  }
  if (line) lines.push(line);
  return lines;
}

async function quoteImage(q: Quote, book: Book | undefined): Promise<Blob> {
  await document.fonts.ready;
  const W = 1080;
  const H = 1350;
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const ctx = c.getContext("2d")!;
  const bg = ctx.createRadialGradient(W / 2, -100, 50, W / 2, H / 2, H);
  bg.addColorStop(0, "#5a1f4f");
  bg.addColorStop(0.5, "#22101f");
  bg.addColorStop(1, "#140a14");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);
  for (let i = 0; i < 90; i++) {
    ctx.fillStyle = `rgba(255, 220, 240, ${Math.random() * 0.7})`;
    ctx.beginPath();
    ctx.arc(Math.random() * W, Math.random() * H, Math.random() * 2.2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = "rgba(232, 200, 130, 0.55)";
  ctx.lineWidth = 3;
  ctx.strokeRect(60, 60, W - 120, H - 120);
  ctx.strokeStyle = "rgba(255, 120, 190, 0.35)";
  ctx.strokeRect(78, 78, W - 156, H - 156);

  ctx.textAlign = "center";
  ctx.fillStyle = "#e8c882";
  ctx.font = "48px Cinzel, serif";
  ctx.fillText("☾ ✦ ☽", W / 2, 190);

  let size = 64;
  let lines: string[] = [];
  do {
    ctx.font = `italic ${size}px "Cormorant Garamond", serif`;
    lines = wrap(ctx, `“${q.text}”`, W - 260);
    size -= 4;
  } while (lines.length * size * 1.35 > H - 560 && size > 28);
  const lh = (size + 4) * 1.35;
  const startY = H / 2 - (lines.length * lh) / 2 + lh / 2;
  ctx.fillStyle = "#fbe6f0";
  ctx.shadowColor = "rgba(255, 110, 180, 0.6)";
  ctx.shadowBlur = 24;
  lines.forEach((l, i) => ctx.fillText(l, W / 2, startY + i * lh));
  ctx.shadowBlur = 0;

  ctx.fillStyle = "#ff8fc8";
  ctx.font = "34px Cinzel, serif";
  ctx.fillText(book?.title ?? "", W / 2, H - 240, W - 240);
  ctx.fillStyle = "rgba(251, 230, 240, 0.7)";
  ctx.font = `italic 34px "Cormorant Garamond", serif`;
  ctx.fillText(
    [book?.author, q.page ? `p. ${q.page}` : null].filter(Boolean).join(" · "),
    W / 2,
    H - 190,
    W - 240,
  );
  ctx.fillStyle = "#e8c882";
  ctx.font = "24px Cinzel, serif";
  ctx.fillText("STACKED", W / 2, H - 110);

  return new Promise((res, rej) =>
    c.toBlob((b) => (b ? res(b) : rej(new Error("Couldn't draw image"))), "image/png"),
  );
}

async function share(q: Quote, book: Book | undefined) {
  try {
    const blob = await quoteImage(q, book);
    const file = new File([blob], "quote.png", { type: "image/png" });
    if (navigator.canShare?.({ files: [file] })) {
      await navigator.share({ files: [file], title: book?.title ?? "A quote" });
    } else {
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = "quote.png";
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    }
  } catch (e) {
    if (e instanceof Error && e.name === "AbortError") return;
    toast.error("Couldn't make the quote card");
  }
}

function QuotesPage() {
  const quotes = useQuotes();
  const books = useBooks();
  const [q, setQ] = useState("");
  const bookOf = (id: string) => books.data?.find((b) => b.id === id);
  const needle = q.trim().toLowerCase();
  const list = (quotes.data ?? []).filter((x) => {
    if (!needle) return true;
    const b = bookOf(x.book_id);
    return `${x.text} ${b?.title ?? ""} ${b?.author ?? ""}`.toLowerCase().includes(needle);
  });

  return (
    <div className="space-y-4">
      <PageHeader title="Quote Jar" subtitle={`${quotes.data?.length ?? 0} lines of starlight`} />
      <Input
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder="Search quotes, books, authors…"
        className="glass"
      />
      {list.length === 0 && (
        <p className="font-serif tarot p-5 text-center italic text-muted-foreground">
          {needle
            ? "No quotes match that incantation."
            : "Save a favorite line from any book's page and it will glow here."}
        </p>
      )}
      <div className="columns-1 gap-4 sm:columns-2">
        {list.map((x) => {
          const b = bookOf(x.book_id);
          return (
            <figure key={x.id} className="tarot mb-4 break-inside-avoid p-5">
              <div className="mb-2 text-center text-gold">✦</div>
              <blockquote className="font-serif text-glow text-xl leading-snug italic">
                “{x.text}”
              </blockquote>
              <figcaption className="mt-4 flex items-end justify-between gap-2">
                <Link to="/book/$bookId" params={{ bookId: x.book_id }} className="min-w-0 text-sm">
                  <span className="font-display block truncate text-rose">{b?.title}</span>
                  <span className="font-serif italic text-muted-foreground">
                    {b?.author}
                    {x.page ? ` · p.${x.page}` : ""}
                  </span>
                </Link>
                <button
                  onClick={() => share(x, b)}
                  className="shrink-0 rounded-full border p-2 text-muted-foreground"
                  aria-label="Share as image"
                >
                  <Share2 className="size-4" />
                </button>
              </figcaption>
            </figure>
          );
        })}
      </div>
    </div>
  );
}
