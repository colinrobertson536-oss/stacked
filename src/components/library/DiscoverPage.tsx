import { Link, useNavigate } from "@tanstack/react-router";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import {
  Check,
  ChevronDown,
  Heart,
  Layers,
  Loader2,
  Sparkles,
  Undo2,
  Users,
  X,
} from "lucide-react";
import { db } from "@/lib/db/client";
import { useBooks, useInvalidate } from "@/lib/library";
import { olToInsert } from "@/lib/openlibrary";
import { MOODS } from "@/lib/tags";
import {
  MOOD_SUBJECT,
  becauseYouLoved,
  buildDeck,
  describe,
  favoriteAuthors,
  loadSkipped,
  normalizeTitle,
  saveSkipped,
  tasteSeeds,
  type Pick,
} from "@/lib/discover";
import { cn } from "@/lib/utils";

type Mode = "swipe" | "vibe" | "authors";
type Action = { pick: Pick; kind: "want" | "read" | "pass"; bookId?: string };

export function DiscoverPage() {
  const books = useBooks();
  const navigate = useNavigate();
  const invalidate = useInvalidate();
  const [mode, setMode] = useState<Mode>("swipe");
  const [vibes, setVibes] = useState<string[]>(["romantic", "dark"]);
  const [deck, setDeck] = useState<Pick[]>([]);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(false);
  const [history, setHistory] = useState<Action[]>([]);
  const skipped = useRef<Set<string>>(new Set());
  const all = books.data ?? [];
  const owned = useMemo(() => new Set(all.map((b) => normalizeTitle(b.title))), [all]);
  const authors = useMemo(() => favoriteAuthors(all), [all]);

  useEffect(() => {
    skipped.current = loadSkipped();
  }, []);

  const load = useCallback(
    async (reset: boolean) => {
      if (books.isLoading) return;
      setLoading(true);
      const p = reset ? 1 : page + 1;
      const subjects =
        mode === "vibe"
          ? vibes.map((v) => MOOD_SUBJECT[v]!).filter(Boolean)
          : mode === "swipe"
            ? tasteSeeds(all)
            : [];
      const [loved, general] = await Promise.all([
        mode === "swipe"
          ? becauseYouLoved(all, p, owned, skipped.current)
          : Promise.resolve([] as Pick[]),
        buildDeck({
          subjects,
          authors: mode === "authors" ? authors : [],
          page: p,
          exclude: owned,
          skipped: skipped.current,
        }),
      ]);
      // Mostly "because you loved…" picks from her favorites, with a taste-based card mixed in every few.
      const fresh: Pick[] = [];
      const lovedKeys = new Set(loved.map((x) => x.key));
      const rest = general.filter((x) => !lovedKeys.has(x.key));
      while (loved.length || rest.length) {
        fresh.push(...loved.splice(0, 3));
        if (rest.length) fresh.push(rest.shift()!);
      }
      setPage(p);
      setDeck((d) => {
        const keys = new Set((reset ? [] : d).map((x) => x.key));
        return [...(reset ? [] : d), ...fresh.filter((x) => !keys.has(x.key))];
      });
      setLoading(false);
    },
    [books.isLoading, mode, vibes, all, authors, owned, page],
  );

  // (Re)build the deck when the mode or vibes change, once her library is loaded.
  useEffect(() => {
    if (!books.isLoading) load(true);
  }, [mode, vibes.join(","), books.isLoading]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!loading && deck.length > 0 && deck.length < 4) load(false);
  }, [deck.length]); // eslint-disable-line react-hooks/exhaustive-deps

  async function act(kind: Action["kind"]) {
    const pick = deck[0];
    if (!pick) return;
    setDeck((d) => d.slice(1));
    if (kind === "pass") {
      skipped.current.add(pick.key);
      saveSkipped(skipped.current);
      setHistory((h) => [...h, { pick, kind }]);
      return;
    }
    const row = olToInsert(pick, kind === "want" ? "to-read" : "read");
    const { data, error } = await db.from("books").insert(row).select("id").single();
    if (error) {
      toast.error(error.message);
      return;
    }
    setHistory((h) => [...h, { pick, kind, bookId: data.id }]);
    invalidate("books");
    toast.success(kind === "want" ? `${pick.title} → Want to Read 💗` : `${pick.title} → Read ✦`, {
      action:
        kind === "read"
          ? {
              label: "Rate it",
              onClick: () => navigate({ to: "/book/$bookId", params: { bookId: data.id } }),
            }
          : undefined,
    });
  }

  async function undo() {
    const last = history[history.length - 1];
    if (!last) return;
    setHistory((h) => h.slice(0, -1));
    if (last.kind === "pass") {
      skipped.current.delete(last.pick.key);
      saveSkipped(skipped.current);
    } else if (last.bookId) {
      await db.from("books").delete().eq("id", last.bookId);
      invalidate("books");
    }
    setDeck((d) => [last.pick, ...d]);
  }

  return (
    <div className="space-y-3">
      <h1 className="text-magic text-2xl font-bold">Discover</h1>
      {books.isSuccess && all.length < 10 && (
        <Link to="/import" className="tarot block p-4">
          <p className="font-display text-xs uppercase tracking-[0.25em] text-gold">
            Make these picks yours
          </p>
          <p className="font-serif mt-1 text-base">
            Bring in your Goodreads history and every card here is chosen from the books you loved.{" "}
            <span className="text-rose underline">Import from Goodreads →</span>
          </p>
        </Link>
      )}

      <div className="glass mx-auto flex w-fit gap-1 rounded-full p-1">
        {(
          [
            ["swipe", "Swipe", Layers],
            ["vibe", "Vibe", Sparkles],
            ["authors", "Authors", Users],
          ] as const
        ).map(([k, label, Icon]) => (
          <button
            key={k}
            onClick={() => setMode(k)}
            className={cn(
              "flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-sm",
              mode === k ? "bg-white/15 font-semibold text-foreground" : "text-muted-foreground",
            )}
          >
            <Icon className="size-4" /> {label}
          </button>
        ))}
      </div>

      {mode === "vibe" && (
        <div className="flex flex-wrap justify-center gap-1.5">
          {MOODS.map((m) => (
            <button
              key={m.key}
              onClick={() =>
                setVibes((v) =>
                  v.includes(m.key) ? v.filter((x) => x !== m.key) : [...v, m.key].slice(-3),
                )
              }
              className={cn(
                "rounded-full border px-3 py-1 text-xs",
                vibes.includes(m.key)
                  ? "bg-magic border-transparent text-primary-foreground"
                  : "text-muted-foreground",
              )}
            >
              {m.glyph} {m.label}
            </button>
          ))}
        </div>
      )}
      {mode === "authors" && authors.length === 0 && (
        <p className="font-serif text-center italic text-muted-foreground">
          Rate a few books 4 moons or more and her favorite authors' other books will show up here.
        </p>
      )}

      <div
        className="relative mx-auto w-full max-w-sm"
        style={{ height: "min(31rem, calc(100dvh - 22rem))", minHeight: "20rem" }}
      >
        {deck
          .slice(0, 3)
          .reverse()
          .map((p, i, arr) => (
            <Card
              key={p.key}
              pick={p}
              top={i === arr.length - 1}
              depth={arr.length - 1 - i}
              onSwipe={act}
            />
          ))}
        {deck.length === 0 && (
          <div className="tarot absolute inset-0 flex flex-col items-center justify-center gap-3 p-6 text-center">
            {loading || books.isLoading ? (
              <>
                <Loader2 className="size-6 animate-spin text-primary" />
                <p className="font-serif italic text-muted-foreground">
                  Reading the stars for your next book…
                </p>
              </>
            ) : (
              <>
                <p className="font-serif text-lg italic">That's every card for now.</p>
                <button onClick={() => load(true)} className="text-sm text-rose underline">
                  Shuffle a new deck
                </button>
              </>
            )}
          </div>
        )}
      </div>

      <div className="flex items-center justify-center gap-4 pb-2">
        <RoundBtn
          label="Undo"
          onClick={undo}
          disabled={!history.length}
          className="size-11 text-muted-foreground"
        >
          <Undo2 className="size-5" />
        </RoundBtn>
        <RoundBtn
          label="Not for me"
          onClick={() => act("pass")}
          disabled={!deck.length}
          className="size-14 bg-[#e5484d]/15 text-[#ff6369]"
        >
          <X className="size-7" />
        </RoundBtn>
        <RoundBtn
          label="Already read"
          onClick={() => act("read")}
          disabled={!deck.length}
          className="size-12 bg-[#3e63dd]/15 text-[#8fa8ff]"
        >
          <span className="flex flex-col items-center leading-none">
            <Check className="size-5" />
            <span className="text-[9px]">Read</span>
          </span>
        </RoundBtn>
        <RoundBtn
          label="Want to read"
          onClick={() => act("want")}
          disabled={!deck.length}
          className="size-14 bg-[#30a46c] text-white shadow-[0_8px_24px_-6px_rgba(48,164,108,.7)]"
        >
          <Heart className="size-7 fill-current" />
        </RoundBtn>
      </div>
      <p className="hidden text-center text-xs text-muted-foreground md:block">
        Swipe right to want it, left to pass, up if you've read it.{" "}
        <Link to="/shelf" className="underline">
          Your shelf
        </Link>
      </p>
    </div>
  );
}

function RoundBtn({
  label,
  onClick,
  disabled,
  className,
  children,
}: {
  label: string;
  onClick: () => void;
  disabled?: boolean;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <button
      aria-label={label}
      title={label}
      onClick={onClick}
      disabled={disabled}
      className={cn(
        "flex items-center justify-center rounded-full transition active:scale-90 disabled:opacity-30",
        className,
      )}
    >
      {children}
    </button>
  );
}

function Card({
  pick,
  top,
  depth,
  onSwipe,
}: {
  pick: Pick;
  top: boolean;
  depth: number;
  onSwipe: (k: "want" | "read" | "pass") => void;
}) {
  const [desc, setDesc] = useState("");
  const [open, setOpen] = useState(false);
  const [drag, setDrag] = useState<{ x: number; y: number } | null>(null);
  const [flying, setFlying] = useState<null | { x: number; y: number }>(null);
  const start = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    if (top) describe(pick.workKey).then(setDesc);
  }, [top, pick.workKey]);

  const finish = (k: "want" | "read" | "pass") => {
    setFlying(
      k === "want" ? { x: 600, y: 40 } : k === "pass" ? { x: -600, y: 40 } : { x: 0, y: -800 },
    );
    setTimeout(() => onSwipe(k), 220);
  };

  const dx = flying?.x ?? drag?.x ?? 0;
  const dy = flying?.y ?? drag?.y ?? 0;
  const want = Math.max(0, Math.min(1, dx / 110));
  const pass = Math.max(0, Math.min(1, -dx / 110));
  const read = Math.max(0, Math.min(1, -dy / 120)) * (Math.abs(dx) < 60 ? 1 : 0);

  return (
    <div
      className={cn(
        "absolute inset-0 touch-none select-none overflow-hidden rounded-[28px] bg-black shadow-2xl shadow-black/60",
        top && "cursor-grab",
      )}
      style={{
        transform: top
          ? `translate(${dx}px, ${dy}px) rotate(${dx / 18}deg)`
          : `translateY(${depth * -10}px) scale(${1 - depth * 0.04})`,
        transition: drag ? "none" : "transform 260ms cubic-bezier(.2,.8,.2,1)",
        zIndex: 10 - depth,
      }}
      onPointerDown={
        top
          ? (e) => {
              start.current = { x: e.clientX, y: e.clientY };
              (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
            }
          : undefined
      }
      onPointerMove={
        top
          ? (e) =>
              start.current &&
              setDrag({ x: e.clientX - start.current.x, y: e.clientY - start.current.y })
          : undefined
      }
      onPointerUp={
        top
          ? () => {
              start.current = null;
              const d = drag;
              setDrag(null);
              if (!d) return;
              if (d.x > 110) finish("want");
              else if (d.x < -110) finish("pass");
              else if (d.y < -120 && Math.abs(d.x) < 60) finish("read");
            }
          : undefined
      }
    >
      {/* blurred cover fills the card; the real cover floats in the middle */}
      <img
        src={pick.cover_url!}
        alt=""
        draggable={false}
        className="absolute inset-0 h-full w-full scale-110 object-cover opacity-70 blur-2xl"
      />
      <div className="absolute inset-x-0 top-[6%] flex h-full justify-center">
        <img
          src={pick.cover_url!}
          alt={pick.title}
          draggable={false}
          className="rounded-[4px] object-contain shadow-[0_18px_40px_rgba(0,0,0,.6)]"
          style={{ maxHeight: "52%", maxWidth: "62%", height: "auto" }}
        />
      </div>
      <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black via-black/85 to-transparent px-5 pb-4 pt-16 text-white">
        {pick.because && (
          <p className="mb-1 truncate text-[11px] font-semibold uppercase tracking-[0.12em] text-[#ffb3d1]">
            Because you loved {pick.because}
          </p>
        )}
        <h2 className="font-sans text-xl font-bold leading-tight">{pick.title}</h2>
        <p className="text-sm text-white/80">
          {pick.author}
          {pick.year ? `, ${pick.year}` : ""}
        </p>
        {pick.rating && (
          <p className="mt-1 text-sm">
            <span className="text-[#ffc53d]">★</span> {pick.rating.toFixed(1)}{" "}
            <span className="text-white/60">
              (
              {pick.ratingCount >= 1000
                ? `${Math.round(pick.ratingCount / 100) / 10}k`
                : pick.ratingCount}
              )
            </span>
          </p>
        )}
        {desc && (
          <p
            className={cn("mt-1.5 text-[13px] leading-snug text-white/85", !open && "line-clamp-2")}
          >
            {desc}
          </p>
        )}
        <div className="mt-2 flex items-center justify-between text-xs text-white/60">
          <span>{pick.page_count ? `${pick.page_count} pages` : ""}</span>
          {desc && (
            <button
              onPointerDown={(e) => e.stopPropagation()}
              onClick={() => setOpen((o) => !o)}
              aria-label="More about this book"
              className="flex size-6 items-center justify-center rounded-full bg-white/15"
            >
              <ChevronDown className={cn("size-4 transition", open && "rotate-180")} />
            </button>
          )}
        </div>
      </div>
      {top && (
        <>
          <span
            className="absolute left-5 top-6 rotate-[-12deg] rounded-lg border-2 border-[#30a46c] px-2 py-0.5 text-lg font-black text-[#30a46c]"
            style={{ opacity: want }}
          >
            WANT
          </span>
          <span
            className="absolute right-5 top-6 rotate-[12deg] rounded-lg border-2 border-[#ff6369] px-2 py-0.5 text-lg font-black text-[#ff6369]"
            style={{ opacity: pass }}
          >
            PASS
          </span>
          <span
            className="absolute inset-x-0 top-1/3 mx-auto w-fit rounded-lg border-2 border-[#8fa8ff] px-2 py-0.5 text-lg font-black text-[#8fa8ff]"
            style={{ opacity: read }}
          >
            READ IT
          </span>
        </>
      )}
    </div>
  );
}
