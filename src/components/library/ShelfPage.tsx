import { Link } from "@tanstack/react-router";
import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import {
  Check,
  ChevronDown,
  CloudOff,
  Flame,
  LayoutGrid,
  Library,
  ListChecks,
  Paintbrush,
  Palette,
  Plus,
  SlidersHorizontal,
  Sparkles,
  Upload,
  X,
} from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { BookCover } from "@/components/magic/BookCover";
import { AddBookDialog } from "@/components/magic/AddBookDialog";
import {
  BOARDS,
  Bookcase,
  PLATE_STYLES,
  RIBBON_COLORS,
  SHELF_ORD,
  WALLS,
  defaultEntries,
  entryKey,
  type ShelfEntry,
  type ShelfMove,
} from "@/components/magic/Bookcase";
import { BookLookSheet } from "@/components/magic/BookLookSheet";
import { AddMediaDialog } from "@/components/magic/AddMediaDialog";
import { MEDIA_STATUSES, mediaKind } from "@/lib/media";
import {
  decorOrd,
  decorShelf,
  readLook,
  readOrdFor,
  withOrdFor,
  withSpinePhoto,
  writeLook,
  type BookLook,
  type SpinePhoto,
} from "@/lib/look";
import { Top10, rankedTop } from "@/components/magic/Top10";
import { PROPS, Prop, propLabel } from "@/components/magic/Prop";
import { Input } from "@/components/ui/input";
import { db } from "@/lib/db/client";
import {
  STATUSES,
  useBooks,
  useMedia,
  useSessions,
  useCustomShelves,
  useDecorations,
  useInvalidate,
  type Book,
} from "@/lib/library";
import { readTraits } from "@/lib/tags";
import { cn } from "@/lib/utils";
import { GoodreadsReminder } from "@/components/magic/GoodreadsReminder";
import { computeStreak, localDateStr, readingDays } from "@/lib/dates";
import { saveUpdates, useOnline, usePendingEdits } from "@/lib/offline";

type SortKey = "custom" | "date" | "title" | "author" | "rating";

function sortBooks(books: Book[], sort: SortKey): Book[] {
  const s = [...books];
  if (sort === "title") s.sort((a, b) => a.title.localeCompare(b.title));
  else if (sort === "author")
    s.sort((a, b) => a.author.localeCompare(b.author) || a.title.localeCompare(b.title));
  else if (sort === "rating") s.sort((a, b) => Number(b.rating ?? -1) - Number(a.rating ?? -1));
  else
    s.sort((a, b) =>
      (b.date_finished ?? b.date_added).localeCompare(a.date_finished ?? a.date_added),
    );
  return s;
}

export function ShelfPage() {
  const books = useBooks();
  const media = useMedia();
  const [library, setLibraryState] = useState<"books" | "media">("books");
  const sessions = useSessions();
  const custom = useCustomShelves();
  const decorations = useDecorations();
  const invalidate = useInvalidate();
  const [shelf, setShelf] = useState<string>("all");
  const [sort, setSort] = useState<SortKey>("custom");
  const [view, setViewState] = useState<"spines" | "covers">("spines");
  const [editing, setEditingState] = useState(false);
  const [selecting, setSelecting] = useState(false);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const setEditing = (on: boolean) => {
    setEditingState(on);
    setSelecting(false);
    setSelected(new Set());
  };
  const online = useOnline();
  const coarse = typeof window !== "undefined" && window.matchMedia("(pointer: coarse)").matches;
  const pendingEdits = usePendingEdits();
  const [lookBook, setLookBook] = useState<string | null>(null);
  const [wall, setWallState] = useState("wood");
  const [board, setBoardState] = useState("theme");
  const [garland, setGarlandState] = useState(true);
  const [ribbons, setRibbonsState] = useState(true);
  const [coverSize, setCoverSizeState] = useState<"regular" | "compact">("regular");
  const [caseStyle, setCaseStyleState] = useState<"dvd" | "vhs">("dvd");
  const qc = useQueryClient();
  const [filter, setFilter] = useState("");
  const [sheet, setSheet] = useState<null | "shelves" | "decorate" | "filters" | "colors" | "look">(
    null,
  );
  const [kind, setKind] = useState<string>("all");
  const [plateStyle, setPlateStyleState] = useState("brass");
  const [rowsToFill, setRowsToFill] = useState(4);
  useEffect(() => {
    setPlateStyleState(localStorage.getItem("grimoire-plate") ?? "brass");
    setViewState(localStorage.getItem("grimoire-view") === "covers" ? "covers" : "spines");
    setLibraryState(localStorage.getItem("grimoire-library") === "media" ? "media" : "books");
    setWallState(localStorage.getItem("grimoire-wall") ?? "wood");
    setBoardState(localStorage.getItem("grimoire-board") ?? "theme");
    setGarlandState(localStorage.getItem("grimoire-garland") !== "off");
    setRibbonsState(localStorage.getItem("grimoire-ribbons") !== "off");
    setCoverSizeState(
      localStorage.getItem("grimoire-cover-size") === "compact" ? "compact" : "regular",
    );
    setCaseStyleState(localStorage.getItem("grimoire-case") === "vhs" ? "vhs" : "dvd");
    setRowsToFill(Math.ceil(window.innerHeight / 200) + 1);
  }, []);
  const setLibrary = (l: "books" | "media") => {
    localStorage.setItem("grimoire-library", l);
    setLibraryState(l);
    setShelf("all");
    setEditing(false);
  };
  const setView = (v: "spines" | "covers") => {
    localStorage.setItem("grimoire-view", v);
    setViewState(v);
  };
  const setWall = (k: string) => {
    localStorage.setItem("grimoire-wall", k);
    setWallState(k);
  };
  const setCaseStyle = (c: "dvd" | "vhs") => {
    localStorage.setItem("grimoire-case", c);
    setCaseStyleState(c);
  };
  /** Every title stores its own case; this switches them all (and new additions) at once. */
  function applyCaseToAll(c: "dvd" | "vhs") {
    setCaseStyle(c);
    const tags = new Map<string, string[]>();
    for (const m of media.data ?? []) {
      if (readLook(m.genres).case !== c)
        tags.set(m.id, writeLook(m.genres, { ...readLook(m.genres), case: c }));
    }
    patchCache(tags, new Map());
    persist(tags, new Map());
    toast(c === "vhs" ? "Every title is now a VHS tape 📼" : "Every title is now a DVD case 📀");
  }
  const setGarland = (on: boolean) => {
    localStorage.setItem("grimoire-garland", on ? "on" : "off");
    setGarlandState(on);
  };
  const setCoverSize = (k: "regular" | "compact") => {
    localStorage.setItem("grimoire-cover-size", k);
    setCoverSizeState(k);
  };
  const setRibbons = (on: boolean) => {
    localStorage.setItem("grimoire-ribbons", on ? "on" : "off");
    setRibbonsState(on);
  };
  const setBoard = (k: string) => {
    localStorage.setItem("grimoire-board", k);
    setBoardState(k);
  };
  const setPlateStyle = (k: string) => {
    localStorage.setItem("grimoire-plate", k);
    setPlateStyleState(k);
  };

  const isMedia = library === "media";
  const all = (isMedia ? media.data : books.data) ?? [];
  const loading = isMedia ? media.isLoading : books.isLoading;
  /** Props on the Films & TV wall are kept apart from the book shelves. */
  const shelfKey = isMedia ? `m:${shelf}` : shelf;
  const streak = computeStreak(readingDays(books.data ?? [], sessions.data ?? []), localDateStr());
  const customNames = isMedia
    ? [...new Set(all.flatMap((b) => b.custom_shelves))].sort()
    : (custom.data ?? []).map((c) => c.name);
  const tabs = [
    {
      key: "all",
      label: isMedia ? "Films & TV" : "All books",
      glyph: isMedia ? "🎬" : "📚",
      count: all.length as number | null,
    },
    ...(isMedia
      ? [
          {
            key: "kind:movie",
            label: "Films",
            glyph: "🎞️",
            count: all.filter((b) => mediaKind(b) === "movie").length as number | null,
          },
          {
            key: "kind:tv",
            label: "TV shows",
            glyph: "📺",
            count: all.filter((b) => mediaKind(b) === "tv").length as number | null,
          },
        ]
      : []),
    ...(isMedia ? MEDIA_STATUSES : STATUSES).map((s) => ({
      key: s.key as string,
      label: s.label as string,
      glyph: s.glyph as string,
      count: all.filter((b) => b.status === s.key).length as number | null,
    })),
    ...customNames.map((name) => ({
      key: `custom:${name}`,
      label: name,
      glyph: "❦",
      count: all.filter((b) => b.custom_shelves.includes(name)).length as number | null,
    })),
    ...(isMedia
      ? []
      : [
          {
            key: "top10",
            label: "Top 10",
            glyph: "🏆",
            count: rankedTop(all).length as number | null,
          },
          { key: "series", label: "Series", glyph: "⛓", count: null as number | null },
        ]),
  ];
  const current = tabs.find((t) => t.key === shelf) ?? tabs[0]!;

  const shown = useMemo(() => {
    let list =
      shelf === "all"
        ? all
        : shelf.startsWith("custom:")
          ? all.filter((b) => b.custom_shelves.includes(shelf.slice(7)))
          : shelf.startsWith("kind:")
            ? all.filter((b) => mediaKind(b) === shelf.slice(5))
            : all.filter((b) => b.status === shelf);
    const f = filter.trim().toLowerCase();
    if (f) list = list.filter((b) => `${b.title} ${b.author}`.toLowerCase().includes(f));
    if (kind !== "all")
      list = list.filter((b) => {
        const t = readTraits(b.genres);
        return kind === "owned" ? t.owned : t.format === kind;
      });
    return sortBooks(list, sort === "custom" ? "date" : sort);
  }, [all, shelf, sort, filter, kind]);

  const myDecor = useMemo(
    () => (decorations.data ?? []).filter((d) => decorShelf(d.shelf_key) === shelfKey),
    [decorations.data, shelfKey],
  );
  const decorating = sheet === "decorate" && !editing;

  /** Books and props in shelf order. In "My arrangement", saved positions win; the rest follow by date. */
  const arranged = useMemo(() => {
    const base = defaultEntries(
      shown,
      myDecor.filter((d) => decorOrd(d.shelf_key) === null),
    );
    if (sort !== "custom")
      return { entries: base, ords: new Map<string, number>(), complete: false };
    const placed = myDecor
      .filter((d) => decorOrd(d.shelf_key) !== null)
      .map((d) => ({ kind: "decor", d }) as ShelfEntry);
    const ords = new Map<string, number>();
    let complete = true;
    const withOrds = [...base, ...placed].map((e, i) => {
      const explicit =
        e.kind === "book" ? readOrdFor(e.book.genres, shelf) : decorOrd(e.d.shelf_key);
      if (explicit === null) complete = false;
      const ord = explicit ?? 1_000_000 + i;
      ords.set(entryKey(e), ord);
      return { e, ord };
    });
    withOrds.sort((a, b) => a.ord - b.ord);
    return { entries: withOrds.map((x) => x.e), ords, complete };
  }, [shown, myDecor, sort, shelf]);

  function patchCache(bookTags: Map<string, string[]>, decorKeys: Map<string, string>) {
    if (bookTags.size)
      qc.setQueryData<Book[]>(["books"], (old) =>
        old?.map((b) => (bookTags.has(b.id) ? { ...b, genres: bookTags.get(b.id)! } : b)),
      );
    if (decorKeys.size)
      qc.setQueryData<typeof decorations.data>(["decorations"], (old) =>
        old?.map((d) => (decorKeys.has(d.id) ? { ...d, shelf_key: decorKeys.get(d.id)! } : d)),
      );
  }

  /** Saves right away when online; with no signal the edit is kept on the device and sent later. */
  async function persist(bookTags: Map<string, string[]>, decorKeys: Map<string, string>) {
    const err = await saveUpdates([
      ...[...bookTags].map(([id, genres]) => ({ table: "books" as const, id, patch: { genres } })),
      ...[...decorKeys].map(([id, shelf_key]) => ({
        table: "decorations" as const,
        id,
        patch: { shelf_key },
      })),
    ]);
    if (err) {
      toast.error(err);
      invalidate("books", "decorations");
    }
  }

  /**
   * Put the moved entries where they were dropped. Everything else keeps its saved spot unless it's
   * shown on a different shelf than saved (overflow) or has no saved spot yet; then the spot it's
   * shown at is saved. Only changed items are written.
   */
  function moveEntry(moves: ShelfMove[], layout: { key: string; x: number }[][]) {
    const want = new Map<string, number>();
    layout.forEach((r, ri) =>
      r.forEach((it) => want.set(it.key, ri * SHELF_ORD + Math.round(it.x * 10))),
    );
    const moved = new Set<string>();
    moves.forEach((m) => {
      moved.add(m.key);
      want.set(m.key, m.row * SHELF_ORD + Math.round(m.x * 10));
    });

    const bookTags = new Map<string, string[]>();
    const decorKeys = new Map<string, string>();
    for (const e of arranged.entries) {
      const k = entryKey(e);
      const shown = want.get(k);
      if (shown === undefined) continue;
      const saved = e.kind === "book" ? readOrdFor(e.book.genres, shelf) : decorOrd(e.d.shelf_key);
      const keep = !moved.has(k) && saved !== null;
      const ord = keep ? saved! : shown;
      if (ord === saved) continue;
      if (e.kind === "book") bookTags.set(e.book.id, withOrdFor(e.book.genres, shelf, ord));
      else decorKeys.set(e.d.id, `${shelfKey}#${ord}`);
    }
    patchCache(bookTags, decorKeys);
    persist(bookTags, decorKeys);
    if (selected.size) {
      setSelected(new Set());
      setSelecting(false);
      toast(`Moved ${moves.length} ${moves.length === 1 ? "item" : "items"} ✦`);
    }
  }

  /** First open with no saved arrangement: keep what is shown so adding books never reshuffles it. */
  const autoPin = useCallback(
    (layout: { key: string; x: number }[][]) => {
      if (
        sort !== "custom" ||
        shelf !== "all" ||
        filter.trim() ||
        kind !== "all" ||
        !navigator.onLine
      )
        return;
      moveEntry([], layout);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [sort, shelf, filter, kind, arranged],
  );

  /** Books (not films) among the picked items. */
  const pickedBooks = useMemo(
    () =>
      arranged.entries.flatMap((e) =>
        e.kind === "book" && selected.has(entryKey(e)) && !mediaKind(e.book) ? [e.book] : [],
      ),
    [arranged.entries, selected],
  );
  const allOnSide =
    pickedBooks.length > 0 && pickedBooks.every((b) => readLook(b.genres).pose === "flat");

  /** Lay every picked book on its side (or stand them all back up). Neighbours pile into stacks. */
  function setPoseForPicked(flat: boolean) {
    const tags = new Map<string, string[]>();
    for (const b of pickedBooks) {
      const look = { ...readLook(b.genres) };
      if (flat) look.pose = "flat";
      else delete look.pose;
      tags.set(b.id, writeLook(b.genres, look));
    }
    if (!tags.size) return;
    patchCache(tags, new Map());
    persist(tags, new Map());
    toast(
      flat
        ? `${tags.size} ${tags.size === 1 ? "book" : "books"} laid on their side`
        : `${tags.size} ${tags.size === 1 ? "book" : "books"} standing again`,
    );
  }

  const ordOfEntry = useCallback(
    (e: ShelfEntry) =>
      e.kind === "book" ? readOrdFor(e.book.genres, shelf) : decorOrd(e.d.shelf_key),
    [shelf],
  );

  function setSpinePhoto(book: Book, photo: SpinePhoto | null) {
    const m = new Map([[book.id, withSpinePhoto(book.genres, photo)]]);
    patchCache(m, new Map());
    persist(m, new Map());
  }

  function setLook(book: Book, look: BookLook) {
    const genres = writeLook(book.genres, look);
    const m = new Map([[book.id, genres]]);
    patchCache(m, new Map());
    persist(m, new Map());
  }

  function startArranging() {
    if (sort !== "custom") {
      setSort("custom");
      toast("Switched to your own arrangement ✦");
    }
    setEditing(true);
    setSheet(null);
  }
  const lookTarget = lookBook ? all.find((b) => b.id === lookBook) : undefined;

  async function addDecoration(kind: string) {
    if (!navigator.onLine) {
      toast("Props can be added once you have a signal again. Moving things around works offline.");
      return;
    }
    const first = arranged.entries[0];
    const firstOrd = first ? arranged.ords.get(entryKey(first)) : undefined;
    const key =
      sort === "custom" && arranged.complete && firstOrd !== undefined
        ? `${shelfKey}#${Math.floor(firstOrd / SHELF_ORD) * SHELF_ORD + 1}`
        : shelfKey;
    const { error } = await db.from("decorations").insert({ shelf_key: key, kind });
    if (error) {
      toast.error(error.message);
      return;
    }
    invalidate("decorations");
  }
  async function removeDecoration(id: string) {
    const { error } = await db.from("decorations").delete().eq("id", id);
    if (error) {
      toast.error(error.message);
      return;
    }
    invalidate("decorations");
  }

  const iconBtn =
    "flex size-8 shrink-0 items-center justify-center rounded-full text-foreground/90 transition hover:bg-white/10";

  return (
    <div className="relative min-h-dvh">
      {/* Shelf controls sit at the top of the page and scroll away with it */}
      <header className="relative z-30 px-3 pb-2 pt-[calc(env(safe-area-inset-top)+1.25rem)] md:pt-[4.5rem]">
        <div className="glass-strong mx-auto mt-2 flex max-w-xl items-center gap-0.5 rounded-full py-1 pl-3.5 pr-1.5">
          <button
            onClick={() => setSheet("shelves")}
            className="flex min-w-0 flex-1 items-center gap-1.5 text-left"
            aria-haspopup="dialog"
          >
            <span className="font-serif truncate text-lg font-semibold">{current.label}</span>
            {current.count !== null && (
              <span className="shrink-0 text-sm text-muted-foreground">{current.count}</span>
            )}
            <ChevronDown className="size-4 shrink-0 text-muted-foreground" />
          </button>
          <span
            className="flex h-7 shrink-0 items-center gap-0.5 rounded-full bg-[#e0663a]/25 px-1.5 text-xs font-semibold text-[#ffb08a]"
            title={`${streak}-day streak`}
          >
            <Flame className="size-3.5" /> {streak}
          </span>
          <button
            onClick={() => setView(view === "spines" ? "covers" : "spines")}
            className={iconBtn}
            aria-label={view === "spines" ? "Show covers" : "Show spines"}
            title={view === "spines" ? "Show covers" : "Show spines"}
          >
            {view === "spines" ? (
              <LayoutGrid className="size-[1.1rem]" />
            ) : (
              <Library className="size-[1.1rem]" />
            )}
          </button>
          <button
            onClick={() => (editing ? setEditing(false) : startArranging())}
            className={cn(iconBtn, editing && "bg-primary/25 text-primary")}
            aria-label="Arrange and decorate"
          >
            <Paintbrush className="size-[1.1rem]" />
          </button>
          <button
            onClick={() => setSheet("filters")}
            className={iconBtn}
            aria-label="Search and filter"
          >
            <SlidersHorizontal className="size-[1.1rem]" />
          </button>
          {(!online || pendingEdits > 0) && (
            <span
              className="flex h-7 shrink-0 items-center gap-1 rounded-full bg-white/10 px-2 text-[11px] text-muted-foreground"
              title={
                online
                  ? "Sending your changes…"
                  : "Offline: changes are saved on this device and sync when you're back online"
              }
            >
              <CloudOff className="size-3.5" /> {online ? "Syncing" : "Offline"}
            </span>
          )}
          {isMedia ? (
            <AddMediaDialog
              defaultStatus={MEDIA_STATUSES.some((s) => s.key === shelf) ? shelf : "read"}
              trigger={
                <button
                  className="bg-magic flex size-8 shrink-0 items-center justify-center rounded-full text-primary-foreground"
                  aria-label="Add a film or show"
                >
                  <Plus className="size-5" />
                </button>
              }
            />
          ) : (
            <AddBookDialog
              defaultStatus={STATUSES.some((s) => s.key === shelf) ? shelf : "to-read"}
              trigger={
                <button
                  className="bg-magic flex size-8 shrink-0 items-center justify-center rounded-full text-primary-foreground"
                  aria-label="Add a book"
                >
                  <Plus className="size-5" />
                </button>
              }
            />
          )}
        </div>
        <GoodreadsReminder />
      </header>

      {shelf === "series" || shelf === "top10" ? (
        <div className="mx-auto max-w-xl px-4 pb-28 pt-2">
          {shelf === "series" ? (
            <SeriesView books={all} />
          ) : (
            <Top10 books={all} plateStyle={plateStyle} />
          )}
        </div>
      ) : (
        <div className="min-h-dvh">
          <div className="mx-auto max-w-3xl md:max-w-5xl">
            {loading ? (
              <p className="font-serif p-6 italic text-muted-foreground">
                Dusting off the shelves…
              </p>
            ) : (
              <Bookcase
                key={`${library}:${shelf}`}
                variant="wall"
                entries={arranged.entries}
                view={view}
                editing={editing}
                wall={wall}
                board={board}
                onMove={moveEntry}
                onLongPress={startArranging}
                onAutoPin={sort === "custom" ? autoPin : undefined}
                selecting={selecting}
                selected={selected}
                onToggleSelect={(keys) =>
                  setSelected((old) => {
                    const n = new Set(old);
                    if (keys.every((k) => n.has(k))) keys.forEach((k) => n.delete(k));
                    else keys.forEach((k) => n.add(k));
                    return n;
                  })
                }
                ordOf={sort === "custom" ? ordOfEntry : undefined}
                garland={garland}
                ribbons={ribbons}
                coverScale={coverSize === "compact" ? 0.8 : 1}
                caseStyle={caseStyle}
                onTapEntry={(e) => {
                  if (e.kind === "book" && mediaKind(e.book)) {
                    const face = readLook(e.book.genres).face === "cover" ? "spine" : "cover";
                    setLook(e.book, { ...readLook(e.book.genres), face });
                    toast(face === "cover" ? "Showing the poster" : "Showing the case spine");
                  } else if (e.kind === "book") {
                    setLookBook(e.book.id);
                    setSheet("look");
                  } else if (confirm("Remove this prop from the shelf?")) removeDecoration(e.d.id);
                }}
                decorating={decorating}
                onRemoveDecoration={removeDecoration}
                plateStyle={plateStyle}
                plate={current.label}
                minRows={rowsToFill}
              />
            )}
          </div>
          {!loading && shown.length === 0 && (
            <div className="glass-strong fixed inset-x-6 top-[38%] z-20 mx-auto max-w-sm rounded-3xl p-5 text-center">
              <p className="font-serif text-lg italic">
                {filter || kind !== "all"
                  ? "Nothing matches those filters."
                  : isMedia
                    ? "The screening room is waiting for its first film."
                    : "This shelf is waiting for its first book."}
              </p>
              {all.length === 0 && (
                <Link
                  to="/import"
                  className="bg-magic glow mt-4 inline-flex items-center gap-2 rounded-full px-5 py-2 text-sm text-primary-foreground"
                >
                  <Upload className="size-4" />{" "}
                  {isMedia ? "Import from Letterboxd" : "Import from Goodreads"}
                </Link>
              )}
            </div>
          )}
        </div>
      )}

      {editing && !sheet && (
        <>
          <div className="pointer-events-none fixed inset-x-0 bottom-[calc(max(env(safe-area-inset-bottom),0.75rem)+8rem)] z-30 flex justify-center px-3 md:bottom-20">
            {selecting && selected.size > 0 ? (
              <span className="glass-strong pointer-events-auto flex items-center gap-2 rounded-full py-1 pl-3.5 pr-1 text-[11px] text-foreground/90">
                {selected.size} picked · "Move here" on a shelf, or
                {pickedBooks.length > 0 && (
                  <button
                    onClick={() => setPoseForPicked(!allOnSide)}
                    className="bg-magic rounded-full px-3 py-1.5 text-xs font-semibold text-primary-foreground"
                  >
                    {allOnSide ? "Stand up" : "Lay on side"}
                  </button>
                )}
              </span>
            ) : (
              <span className="glass-strong rounded-full px-3 py-1.5 text-center text-[11px] text-foreground/90">
                {selecting
                  ? "Tap the books you want to move or lay down together"
                  : coarse
                    ? "Hold a book, then drag · Tap to style or remove"
                    : "Drag to move · Tap a book to style it, a prop to remove it"}
              </span>
            )}
          </div>
          <div className="fixed inset-x-3 bottom-[calc(max(env(safe-area-inset-bottom),0.75rem)+4.6rem)] z-40 mx-auto flex max-w-md items-center gap-2 md:bottom-6">
            <button
              onClick={() => {
                setSelecting((v) => !v);
                setSelected(new Set());
              }}
              className={cn(
                "glass-strong flex flex-1 items-center justify-center gap-1.5 rounded-full py-2.5 text-sm",
                selecting && "bg-primary/25 text-primary",
              )}
            >
              <ListChecks className="size-4" /> {selecting ? "Cancel" : "Select"}
            </button>
            <button
              onClick={() => setSheet("decorate")}
              className="glass-strong flex flex-1 items-center justify-center gap-1.5 rounded-full py-2.5 text-sm"
            >
              <Sparkles className="size-4" /> Props
            </button>
            <button
              onClick={() => setSheet("colors")}
              className="glass-strong flex flex-1 items-center justify-center gap-1.5 rounded-full py-2.5 text-sm"
            >
              <Palette className="size-4" /> Colors
            </button>
            <button
              onClick={() => setEditing(false)}
              className="bg-magic glow flex flex-1 items-center justify-center gap-1.5 rounded-full py-2.5 text-sm font-semibold text-primary-foreground"
            >
              <Check className="size-4" /> Done
            </button>
          </div>
        </>
      )}

      {sheet && (
        <div
          className="fixed inset-0 z-50 flex items-end bg-black/45 backdrop-blur-[2px]"
          onClick={() => setSheet(null)}
          role="dialog"
          aria-label={sheet}
        >
          <div
            className="glass-strong mx-auto max-h-[78dvh] w-full max-w-xl overflow-y-auto rounded-t-3xl p-5 pb-[calc(env(safe-area-inset-bottom)+6rem)]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex items-center justify-between">
              <h2 className="font-display text-sm uppercase tracking-[0.25em] text-gold">
                {sheet === "shelves"
                  ? "Shelves"
                  : sheet === "decorate"
                    ? "Props"
                    : sheet === "colors"
                      ? "Wall & shelf colors"
                      : sheet === "look"
                        ? (lookTarget?.title ?? "Customize")
                        : "Find & filter"}
              </h2>
              <button
                onClick={() => setSheet(null)}
                aria-label="Close"
                className="text-muted-foreground"
              >
                <X className="size-5" />
              </button>
            </div>

            {sheet === "shelves" && (
              <div className="mb-3 grid grid-cols-2 gap-2">
                {(["books", "media"] as const).map((l) => (
                  <button
                    key={l}
                    onClick={() => setLibrary(l)}
                    className={cn(
                      "rounded-full border py-2 text-sm",
                      library === l
                        ? "bg-magic border-transparent text-primary-foreground"
                        : "text-muted-foreground",
                    )}
                  >
                    {l === "books" ? "📚 Books" : "🎬 Films & TV"}
                  </button>
                ))}
              </div>
            )}
            {sheet === "shelves" && (
              <ul className="space-y-1">
                {tabs.map((t) => (
                  <li key={t.key}>
                    <button
                      onClick={() => {
                        setShelf(t.key);
                        setSheet(null);
                      }}
                      className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left ${shelf === t.key ? "bg-primary/20 text-foreground" : "hover:bg-white/5"}`}
                    >
                      <span className="w-6 text-center">{t.glyph}</span>
                      <span className="flex-1">{t.label}</span>
                      {ribbons && RIBBON_COLORS[t.key] && (
                        <RibbonSwatch color={RIBBON_COLORS[t.key]!} />
                      )}
                      {t.count !== null && (
                        <span className="text-sm text-muted-foreground">{t.count}</span>
                      )}
                    </button>
                  </li>
                ))}
              </ul>
            )}

            {sheet === "decorate" && (
              <>
                <p className="font-serif mb-3 text-sm italic text-muted-foreground">
                  Tap a prop to place it on this shelf.
                </p>
                <div className="grid grid-cols-4 gap-2">
                  {PROPS.map((d) => (
                    <button
                      key={d.kind}
                      onClick={() => addDecoration(d.kind)}
                      className="flex h-24 flex-col items-center justify-end gap-1 rounded-2xl bg-white/5 p-2"
                      aria-label={`Add ${d.label}`}
                    >
                      <Prop kind={d.kind} height={56} />
                      <span className="text-[10px] text-muted-foreground">{d.label}</span>
                    </button>
                  ))}
                </div>
                {myDecor.length > 0 && (
                  <>
                    <p className="font-serif mb-2 mt-5 text-sm italic text-muted-foreground">
                      On this shelf
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {myDecor.map((d) => (
                        <button
                          key={d.id}
                          onClick={() => removeDecoration(d.id)}
                          className="relative flex h-16 w-14 items-end justify-center rounded-xl bg-white/5 pb-1"
                          aria-label={`Remove ${propLabel(d.kind)}`}
                        >
                          <Prop kind={d.kind} height={44} />
                          <span className="absolute -right-1 -top-1 flex size-5 items-center justify-center rounded-full bg-destructive text-white">
                            <X className="size-3" />
                          </span>
                        </button>
                      ))}
                    </div>
                  </>
                )}
                <p className="font-serif mb-2 mt-5 text-sm italic text-muted-foreground">
                  Name plate (shown on framed shelves)
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {PLATE_STYLES.map((ps) => (
                    <button
                      key={ps.key}
                      onClick={() => setPlateStyle(ps.key)}
                      aria-pressed={plateStyle === ps.key}
                      className={`rounded-full border px-3 py-1 text-xs ${plateStyle === ps.key ? "bg-magic border-transparent text-primary-foreground" : "text-muted-foreground"}`}
                    >
                      {ps.label}
                    </button>
                  ))}
                </div>
              </>
            )}

            {sheet === "look" && lookTarget && (
              <BookLookSheet
                book={lookTarget}
                onChange={(l) => setLook(lookTarget, l)}
                onSpinePhoto={(p) => setSpinePhoto(lookTarget, p)}
              />
            )}

            {sheet === "colors" && (
              <div className="space-y-5">
                <div>
                  <p className="mb-2 text-xs uppercase tracking-[0.2em] text-muted-foreground">
                    Wall
                  </p>
                  <div className="grid grid-cols-4 gap-2">
                    {WALLS.map((w) => (
                      <button
                        key={w.key}
                        onClick={() => setWall(w.key)}
                        aria-pressed={wall === w.key}
                        className="flex flex-col items-center gap-1 text-[10px] text-muted-foreground"
                      >
                        <span
                          className={cn(
                            "h-12 w-full rounded-xl border-2",
                            wall === w.key ? "border-primary" : "border-white/10",
                          )}
                          style={{ background: w.swatch }}
                        />
                        {w.label}
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <p className="mb-2 text-xs uppercase tracking-[0.2em] text-muted-foreground">
                    Shelves
                  </p>
                  <div className="grid grid-cols-3 gap-2">
                    {BOARDS.map((b) => (
                      <button
                        key={b.key}
                        onClick={() => setBoard(b.key)}
                        aria-pressed={board === b.key}
                        className="flex flex-col items-center gap-1 text-[10px] text-muted-foreground"
                      >
                        <span
                          className={cn(
                            "h-5 w-full rounded-sm border-2",
                            board === b.key ? "border-primary" : "border-white/10",
                          )}
                          style={{ background: `linear-gradient(180deg, ${b.top}, ${b.bottom})` }}
                        />
                        {b.label}
                      </button>
                    ))}
                  </div>
                </div>
                {isMedia && (
                  <div>
                    <p className="mb-2 text-xs uppercase tracking-[0.2em] text-muted-foreground">
                      Films & TV cases
                    </p>
                    <div className="grid grid-cols-2 gap-2">
                      {(["dvd", "vhs"] as const).map((c) => (
                        <button
                          key={c}
                          onClick={() => applyCaseToAll(c)}
                          className={cn(
                            "rounded-full border py-2 text-sm",
                            caseStyle === c
                              ? "bg-magic border-transparent text-primary-foreground"
                              : "text-muted-foreground",
                          )}
                        >
                          {c === "dvd" ? "📀 All DVD cases" : "📼 All VHS tapes"}
                        </button>
                      ))}
                    </div>
                    <p className="mt-2 text-xs text-muted-foreground">
                      Switches every film and show, and new ones you add. Change a single title on
                      its own page.
                    </p>
                  </div>
                )}
                <div>
                  <p className="mb-2 text-xs uppercase tracking-[0.2em] text-muted-foreground">
                    Cover size
                  </p>
                  <div className="grid grid-cols-2 gap-2">
                    {(["regular", "compact"] as const).map((k) => (
                      <button
                        key={k}
                        onClick={() => setCoverSize(k)}
                        className={cn(
                          "rounded-full border py-2 text-sm",
                          coverSize === k
                            ? "bg-magic border-transparent text-primary-foreground"
                            : "text-muted-foreground",
                        )}
                      >
                        {k === "regular" ? "Regular" : "Compact"}
                      </button>
                    ))}
                  </div>
                  <p className="mt-2 text-xs text-muted-foreground">
                    Face-out covers and posters. Compact makes them about 20% smaller so more fit on
                    a shelf, on phone and desktop alike.
                  </p>
                </div>
                <div>
                  <p className="mb-2 text-xs uppercase tracking-[0.2em] text-muted-foreground">
                    Bookmark ribbons
                  </p>
                  <div className="grid grid-cols-2 gap-2">
                    {[true, false].map((on) => (
                      <button
                        key={String(on)}
                        onClick={() => setRibbons(on)}
                        className={cn(
                          "rounded-full border py-2 text-sm",
                          ribbons === on
                            ? "bg-magic border-transparent text-primary-foreground"
                            : "text-muted-foreground",
                        )}
                      >
                        {on ? "🔖 On" : "Off"}
                      </button>
                    ))}
                  </div>
                  <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
                    {(isMedia ? MEDIA_STATUSES : STATUSES)
                      .filter((st) => RIBBON_COLORS[st.key])
                      .map((st) => (
                        <span key={st.key} className="flex items-center gap-1.5">
                          <RibbonSwatch color={RIBBON_COLORS[st.key]!} /> {st.label}
                        </span>
                      ))}
                    <span>Read: no ribbon</span>
                  </div>
                </div>
                <div>
                  <p className="mb-2 text-xs uppercase tracking-[0.2em] text-muted-foreground">
                    Theme garland
                  </p>
                  <div className="grid grid-cols-2 gap-2">
                    {[true, false].map((on) => (
                      <button
                        key={String(on)}
                        onClick={() => setGarland(on)}
                        className={cn(
                          "rounded-full border py-2 text-sm",
                          garland === on
                            ? "bg-magic border-transparent text-primary-foreground"
                            : "text-muted-foreground",
                        )}
                      >
                        {on ? "🌸 On" : "Off"}
                      </button>
                    ))}
                  </div>
                  <p className="mt-2 text-xs text-muted-foreground">
                    Blossoms, vines or string lights, depending on your theme (Profile → Theme).
                  </p>
                </div>
                <div>
                  <p className="mb-2 text-xs uppercase tracking-[0.2em] text-muted-foreground">
                    Books show
                  </p>
                  <div className="grid grid-cols-2 gap-2">
                    {(["spines", "covers"] as const).map((v) => (
                      <button
                        key={v}
                        onClick={() => setView(v)}
                        className={cn(
                          "rounded-full border py-2 text-sm",
                          view === v
                            ? "bg-magic border-transparent text-primary-foreground"
                            : "text-muted-foreground",
                        )}
                      >
                        {v === "spines" ? "📚 Spines" : "🖼️ Covers"}
                      </button>
                    ))}
                  </div>
                  <p className="mt-2 text-xs text-muted-foreground">
                    Any single book can still be switched by tapping it while arranging.
                  </p>
                </div>
              </div>
            )}

            {sheet === "filters" && (
              <div className="space-y-3">
                <Input
                  value={filter}
                  onChange={(e) => setFilter(e.target.value)}
                  placeholder="Find a book…"
                  autoFocus
                />
                <div className="grid grid-cols-2 gap-2">
                  <select
                    value={sort}
                    onChange={(e) => setSort(e.target.value as SortKey)}
                    className="glass h-10 rounded-md px-2 text-sm"
                    aria-label="Sort books"
                  >
                    <option value="custom">My arrangement</option>
                    <option value="date">Newest</option>
                    <option value="title">Title</option>
                    <option value="author">Author</option>
                    <option value="rating">Rating</option>
                  </select>
                  <select
                    value={kind}
                    onChange={(e) => setKind(e.target.value)}
                    className="glass h-10 rounded-md px-2 text-sm"
                    aria-label="Filter by format"
                  >
                    <option value="all">All formats</option>
                    <option value="physical">📖 Physical</option>
                    <option value="ebook">📱 E-book</option>
                    <option value="audio">🎧 Audio</option>
                    <option value="owned">🏠 Owned</option>
                  </select>
                </div>
                <p className="text-sm text-muted-foreground">
                  Showing {shown.length} of {current.count ?? all.length}
                </p>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

/** A tiny bookmark ribbon, used as the color key. */
function RibbonSwatch({ color }: { color: string }) {
  return (
    <span
      aria-hidden
      className="inline-block h-[14px] w-[6px] shrink-0"
      style={{ background: color, clipPath: "polygon(0 0,100% 0,100% 100%,50% 80%,0 100%)" }}
    />
  );
}

function SeriesView({ books }: { books: Book[] }) {
  const groups = useMemo(() => {
    const m = new Map<string, Book[]>();
    books.forEach((b) => {
      if (!b.series_name) return;
      m.set(b.series_name, [...(m.get(b.series_name) ?? []), b]);
    });
    return [...m.entries()]
      .map(([name, list]) => ({
        name,
        list: list.sort((a, b) => Number(a.series_number ?? 99) - Number(b.series_number ?? 99)),
      }))
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [books]);

  if (groups.length === 0)
    return (
      <p className="font-serif tarot p-5 text-center italic text-muted-foreground">
        No series yet. Add a series name on any book's page and it will gather here.
      </p>
    );

  return (
    <div className="space-y-4">
      {groups.map((g) => {
        const read = g.list.filter((b) => b.status === "read").length;
        return (
          <div key={g.name} className="tarot p-4">
            <div className="mb-3 flex items-baseline justify-between gap-2">
              <h2 className="font-display truncate text-base">{g.name}</h2>
              <span className="shrink-0 text-xs text-gold">
                {read} / {g.list.length} read
              </span>
            </div>
            <div className="mb-3 h-1.5 overflow-hidden rounded-full bg-muted">
              <div
                className="bg-magic h-full"
                style={{ width: `${(read / g.list.length) * 100}%` }}
              />
            </div>
            <div className="flex gap-2 overflow-x-auto pb-1">
              {g.list.map((b) => (
                <Link
                  key={b.id}
                  to="/book/$bookId"
                  params={{ bookId: b.id }}
                  className={`w-16 shrink-0 ${b.status === "read" ? "" : "opacity-60"}`}
                >
                  <BookCover title={b.title} author={b.author} src={b.cover_url} />
                  <p className="mt-1 text-center text-[10px] text-muted-foreground">
                    #{b.series_number ?? "?"}
                  </p>
                </Link>
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}
