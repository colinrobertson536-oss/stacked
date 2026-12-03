import { RotateCcw } from "lucide-react";
import { FaceOut, Spine } from "@/components/magic/Bookcase";
import { spineGeometry } from "@/lib/spine";
import {
  SPINE_COLORS,
  SPINE_FONTS,
  SPINE_STYLES,
  readLook,
  readSpinePhoto,
  type BookLook,
  type SpinePhoto,
} from "@/lib/look";
import { SpinePhotoButton } from "@/components/magic/SpinePhotoButton";
import type { Book } from "@/lib/library";
import { cn } from "@/lib/utils";

function Seg({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        "rounded-full border px-3 py-1.5 text-xs transition",
        active
          ? "bg-magic border-transparent text-primary-foreground"
          : "border-border text-muted-foreground",
      )}
    >
      {children}
    </button>
  );
}

/** Customize one book's look on the shelf: spine vs cover, spine style, color, font and size. */
export function BookLookSheet({
  book,
  onChange,
  onSpinePhoto,
}: {
  book: Book;
  onChange: (look: BookLook) => void;
  onSpinePhoto: (p: SpinePhoto | null) => void;
}) {
  const look = readLook(book.genres);
  const geo = spineGeometry(book);
  const face = look.face ?? "spine";
  const set = (patch: { [K in keyof BookLook]?: BookLook[K] | undefined }) => {
    const merged: Record<string, unknown> = { ...look, ...patch };
    Object.keys(merged).forEach((k) => merged[k] === undefined && delete merged[k]);
    onChange(merged as BookLook);
  };

  return (
    <div className="space-y-5">
      <div
        className="flex items-end justify-center gap-6 rounded-2xl bg-black/25 p-4"
        style={{ minHeight: 210 }}
      >
        {face === "cover" ? (
          <FaceOut book={book} interactive={false} />
        ) : (
          <Spine book={book} geo={geo} look={look} interactive={false} scale={1.15} />
        )}
      </div>

      <div>
        <p className="mb-2 text-xs uppercase tracking-[0.2em] text-muted-foreground">
          Show on shelf
        </p>
        <div className="grid grid-cols-2 gap-2">
          <Seg active={face === "spine"} onClick={() => set({ face: "spine" })}>
            📚 Spine
          </Seg>
          <Seg active={face === "cover"} onClick={() => set({ face: "cover" })}>
            🖼️ Cover
          </Seg>
        </div>
      </div>

      {face === "spine" && (
        <>
          <div>
            <p className="mb-2 text-xs uppercase tracking-[0.2em] text-muted-foreground">
              Position
            </p>
            <div className="grid grid-cols-2 gap-2">
              <Seg active={look.pose !== "flat"} onClick={() => set({ pose: undefined })}>
                ▮ Standing up
              </Seg>
              <Seg active={look.pose === "flat"} onClick={() => set({ pose: "flat" })}>
                ▬ On its side
              </Seg>
            </div>
            <p className="mt-1.5 text-xs text-muted-foreground">
              Books on their side that sit next to each other pile up into a stack.
            </p>
          </div>
          <div>
            <p className="mb-2 text-xs uppercase tracking-[0.2em] text-muted-foreground">
              Real spine
            </p>
            <SpinePhotoButton
              bookId={book.id}
              current={readSpinePhoto(book.genres)}
              onChange={onSpinePhoto}
            />
            <p className="mt-1.5 text-xs text-muted-foreground">
              Take a photo of your copy's spine and it will stand on the shelf exactly as it looks.
            </p>
          </div>
          <div>
            <p className="mb-2 text-xs uppercase tracking-[0.2em] text-muted-foreground">
              Spine style
            </p>
            <div className="flex flex-wrap gap-1.5">
              <Seg active={!look.style} onClick={() => set({ style: undefined })}>
                Auto
              </Seg>
              {SPINE_STYLES.map((s) => (
                <Seg
                  key={s.key}
                  active={look.style === s.key}
                  onClick={() => set({ style: s.key })}
                >
                  {s.label}
                </Seg>
              ))}
            </div>
          </div>

          <div>
            <p className="mb-2 text-xs uppercase tracking-[0.2em] text-muted-foreground">Color</p>
            <div className="flex flex-wrap items-center gap-2">
              <Seg active={!look.color} onClick={() => set({ color: undefined })}>
                From cover
              </Seg>
              {SPINE_COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => set({ color: c })}
                  aria-label={`Spine color ${c}`}
                  aria-pressed={look.color === c}
                  className={cn(
                    "size-7 rounded-full border-2",
                    look.color === c ? "border-foreground" : "border-white/15",
                  )}
                  style={{ background: c }}
                />
              ))}
              <label
                className="relative size-7 cursor-pointer overflow-hidden rounded-full border border-border bg-[conic-gradient(red,yellow,lime,cyan,blue,magenta,red)]"
                aria-label="Any color"
              >
                <input
                  type="color"
                  value={look.color ?? "#6b1f2a"}
                  onChange={(e) => set({ color: e.target.value })}
                  className="absolute inset-0 opacity-0"
                />
              </label>
            </div>
          </div>

          <div>
            <p className="mb-2 text-xs uppercase tracking-[0.2em] text-muted-foreground">
              Lettering
            </p>
            <div className="flex flex-wrap gap-1.5">
              <Seg active={!look.font} onClick={() => set({ font: undefined })}>
                Auto
              </Seg>
              {SPINE_FONTS.map((f) => (
                <Seg key={f.key} active={look.font === f.key} onClick={() => set({ font: f.key })}>
                  <span
                    style={{
                      fontFamily: f.family,
                      fontStyle: f.key === "script" ? "italic" : undefined,
                    }}
                  >
                    {f.label}
                  </span>
                </Seg>
              ))}
            </div>
          </div>

          <div>
            <p className="mb-2 text-xs uppercase tracking-[0.2em] text-muted-foreground">Height</p>
            <div className="grid grid-cols-3 gap-2">
              {(["s", "m", "l"] as const).map((k) => (
                <Seg
                  key={k}
                  active={(look.size ?? "m") === k}
                  onClick={() => set({ size: k === "m" ? undefined : k })}
                >
                  {k === "s" ? "Short" : k === "m" ? "Regular" : "Tall"}
                </Seg>
              ))}
            </div>
          </div>
        </>
      )}

      <button
        type="button"
        onClick={() => onChange({})}
        className="flex items-center gap-1.5 text-xs text-muted-foreground underline"
      >
        <RotateCcw className="size-3.5" /> Reset this book
      </button>
    </div>
  );
}
