import { Link } from "@tanstack/react-router";
import {
  createContext,
  memo,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";
import { type Book, type Decoration } from "@/lib/library";
import { Prop, isLightProp, propRatio } from "@/components/magic/Prop";
import {
  hash,
  luminance,
  shade,
  spineGeometry,
  useSpineColor,
  useSpineColors,
  type SpineGeometry,
} from "@/lib/spine";
import {
  SPINE_FONTS,
  readLook,
  readSpinePhoto,
  type BookLook,
  type SpineStyleKey,
} from "@/lib/look";
import { useSpinePhotoUrl } from "@/lib/spinePhoto";
import { cn } from "@/lib/utils";
import { fitRow } from "@/lib/shelfFit";
import { mediaKind } from "@/lib/media";
import { haptic } from "@/lib/native";
import { readTraits } from "@/lib/tags";
import { ShelfGarland, useThemeKey } from "@/components/magic/ShelfGarland";

export const PLATE_STYLES = [
  { key: "brass", label: "Brass" },
  { key: "silver", label: "Silver" },
  { key: "rose", label: "Rose gold" },
  { key: "carved", label: "Carved" },
  { key: "script", label: "Script" },
] as const;

const PLATE_CLASS: Record<string, string> = {
  brass: "plate plate-brass font-display px-4 py-1 text-[11px] uppercase tracking-[0.25em]",
  silver: "plate plate-silver font-display px-4 py-1 text-[11px] uppercase tracking-[0.25em]",
  rose: "plate plate-rose font-display px-4 py-1 text-[11px] uppercase tracking-[0.25em]",
  carved: "plate-carved font-display px-4 py-1 text-[12px] uppercase tracking-[0.3em]",
  script: "plate plate-brass font-serif px-5 py-0.5 text-[17px] italic",
};

/** Wall behind the shelves and the shelf-board finish (the "Colors" sheet). */
export const WALLS = [
  { key: "wood", label: "Walnut panel", swatch: "#5a3a22" },
  { key: "midnight", label: "Midnight", swatch: "#141a2e" },
  { key: "plum", label: "Plum", swatch: "#2a1230" },
  { key: "forest", label: "Forest", swatch: "#132a1f" },
  { key: "stars", label: "Starry night", swatch: "#0c0a1a" },
  { key: "cream", label: "Cream plaster", swatch: "#e9dfcc" },
  { key: "blush", label: "Blush", swatch: "#f1d3d8" },
] as const;
export const BOARDS = [
  { key: "theme", label: "Match theme", top: "var(--wood)", bottom: "var(--wood-dark)" },
  { key: "walnut", label: "Walnut", top: "#7a5233", bottom: "#3e2615" },
  { key: "oak", label: "Oak", top: "#c79a62", bottom: "#8a6238" },
  { key: "rose", label: "Rose", top: "#c47a86", bottom: "#7d3c49" },
  { key: "ebony", label: "Ebony", top: "#3a3236", bottom: "#141013" },
  { key: "white", label: "White", top: "#f4efe6", bottom: "#c9c0b2" },
] as const;

function wallStyle(key: string): { className: string; style?: CSSProperties } {
  const lamp =
    "radial-gradient(ellipse 85% 45% at 50% 8%, oklch(0.92 0.09 75 / 26%), transparent 70%)";
  const vignette =
    "radial-gradient(ellipse 140% 90% at 50% 40%, transparent 55%, oklch(0 0 0 / 50%) 100%)";
  const solid = (c: string) => ({
    className: "relative",
    style: { background: `${lamp}, ${vignette}, var(--grain-fine), ${c}` },
  });
  switch (key) {
    case "midnight":
      return solid("linear-gradient(180deg, #1c2340, #0c1020)");
    case "plum":
      return solid("linear-gradient(180deg, #3a1a40, #1a0b1e)");
    case "forest":
      return solid("linear-gradient(180deg, #1d3a2b, #0b1a12)");
    case "stars":
      return {
        className: "relative",
        style: {
          background: `${lamp}, radial-gradient(1px 1px at 20% 30%, #fff 50%, transparent), radial-gradient(1px 1px at 70% 60%, #fff 50%, transparent), radial-gradient(1.5px 1.5px at 40% 80%, #ffd6ec 50%, transparent), radial-gradient(1px 1px at 85% 15%, #fff 50%, transparent), linear-gradient(180deg, #151032, #07060f)`,
          backgroundSize: "auto, 120px 120px, 150px 150px, 180px 180px, 90px 90px, auto",
        },
      };
    case "cream":
      return solid("linear-gradient(180deg, #f3ecdf, #d8ccb6)");
    case "blush":
      return solid("linear-gradient(180deg, #f6dfe3, #e0b9c1)");
    default:
      return { className: "bookwall relative" };
  }
}

const GAP = 1;
/** Saved positions encode the shelf: ord = shelfIndex * SHELF_ORD + position. */
export const SHELF_ORD = 100_000;
const SHELF_INNER = 184;
const BOARD = 16;
/** Shrinks a fixed-size cover to `s` (1 = as drawn), keeping its proportions. */
function Scaled({ s, w, h, children }: { s: number; w: number; h: number; children: ReactNode }) {
  if (s === 1) return <>{children}</>;
  return (
    <div
      className="absolute left-0 top-0 origin-top-left"
      style={{ width: w, height: h, transform: `scale(${s})` }}
    >
      {children}
    </div>
  );
}

const FACE_H = 150;
const FACE_W = 100;
const FACE_DEPTH = 9;
const FOIL = "#e2c47e";

function fitTitle(
  title: string,
  avail: number,
  width: number,
  charW: number,
): { size: number; lines: number } {
  const len = Math.max(4, title.length);
  const lines = width >= 30 && len > 16 ? 2 : 1;
  const byWidth = (width - 7) / (lines * 1.12);
  const byHeight = (avail * lines) / (len * charW);
  return { size: Math.max(7, Math.min(15, byWidth, byHeight)), lines };
}

/** Width of a photographed spine at a given height, kept within sensible bounds. */
/**
 * Bookmark ribbons show each book's status at a glance: reading (theme pink), want to read
 * (gold), did not finish (grey). Read books stay clean. Can be switched off per shelf.
 */
export const RIBBON_COLORS: Record<string, string> = {
  "currently-reading": "var(--primary)",
  "to-read": "#e7b84f",
  dnf: "#8e8a96",
};
export const RibbonsContext = createContext(true);

function Ribbon({
  book,
  left = 0,
  side = "top",
}: {
  book: Book;
  left?: number;
  side?: "top" | "bottom" | "end";
}) {
  const on = useContext(RibbonsContext);
  const color = on ? RIBBON_COLORS[book.status] : undefined;
  if (!color) return null;
  const shadow = "drop-shadow(0 1px 1px rgba(0,0,0,.45))";
  if (side === "end")
    return (
      <span
        aria-hidden
        className="absolute top-1/2 h-[5px] w-[14px] -translate-y-1/2"
        style={{
          right: -9,
          background: color,
          filter: shadow,
          clipPath: "polygon(0 0,100% 0,82% 50%,100% 100%,0 100%)",
        }}
      />
    );
  return (
    <span
      aria-hidden
      className={cn(
        "absolute w-[5px]",
        side === "top" ? "-top-[7px] h-[16px]" : "-bottom-[9px] h-[13px] w-[6px]",
      )}
      style={{
        left,
        background: color,
        filter: shadow,
        clipPath: "polygon(0 0,100% 0,100% 100%,50% 82%,0 100%)",
      }}
    />
  );
}

export function photoSpineWidth(ratio: number, height: number) {
  return Math.round(Math.max(12, Math.min(90, ratio * height)));
}

/** The real spine, from her own photo, with the shelf's lighting on top. */
function PhotoSpine({
  book,
  path,
  ratio,
  height,
  interactive,
  to,
}: {
  book: Book;
  path: string;
  ratio: number;
  height: number;
  interactive: boolean;
  to: "book" | "media";
}) {
  const url = useSpinePhotoUrl(path);
  const geo = spineGeometry(book);
  const base = useSpineColor(book.cover_url, geo.fallback);
  const w = photoSpineWidth(ratio, height);
  const body = (
    <div className="absolute inset-0 overflow-hidden rounded-[2px]" style={{ background: base }}>
      {url && (
        <img
          src={url}
          alt=""
          draggable={false}
          className="absolute inset-0 h-full w-full"
          style={{ objectFit: "fill" }}
        />
      )}
      <div
        className="absolute inset-0"
        style={{
          background:
            "linear-gradient(90deg, rgba(0,0,0,.28) 0%, rgba(255,255,255,.08) 22%, rgba(255,255,255,0) 50%, rgba(0,0,0,.3) 100%)",
        }}
      />
    </div>
  );
  const cls = cn(
    "relative block shrink-0 origin-bottom transition-transform duration-300",
    interactive && "hover:-translate-y-3 active:-translate-y-3",
  );
  if (!interactive)
    return (
      <div className={cls} style={{ width: w, height }} aria-label={book.title}>
        {body}
        <Ribbon book={book} left={w * 0.62} />
      </div>
    );
  return to === "media" ? (
    <Link
      to="/media/$mediaId"
      params={{ mediaId: book.id }}
      aria-label={book.title}
      className={cls}
      style={{ width: w, height }}
    >
      {body}
      <Ribbon book={book} left={w * 0.62} />
    </Link>
  ) : (
    <Link
      to="/book/$bookId"
      params={{ bookId: book.id }}
      aria-label={`${book.title} by ${book.author}`}
      className={cls}
      style={{ width: w, height }}
    >
      {body}
      <Ribbon book={book} left={w * 0.62} />
    </Link>
  );
}

/** Typeface that suits the book, the way publishers set spines for a genre. */
function editionFont(book: Book): {
  family: string;
  weight: number;
  upper: boolean;
  italic: boolean;
  charW: number;
} {
  const g = readTraits(book.genres).genres;
  const has = (...xs: string[]) => xs.some((x) => g.includes(x));
  if (has("fantasy", "romantasy"))
    return { family: "var(--font-display)", weight: 600, upper: true, italic: false, charW: 0.72 };
  if (has("thriller", "mystery", "horror", "sci-fi"))
    return {
      family: "Oswald, var(--font-sans)",
      weight: 500,
      upper: true,
      italic: false,
      charW: 0.5,
    };
  if (has("literary", "classics", "historical", "poetry"))
    return { family: "var(--font-serif)", weight: 600, upper: false, italic: false, charW: 0.48 };
  if (has("romance", "contemporary", "young adult"))
    return { family: "var(--font-sans)", weight: 700, upper: false, italic: false, charW: 0.55 };
  return { family: "var(--font-sans)", weight: 700, upper: true, italic: false, charW: 0.64 };
}

/**
 * A spine built from this edition's own cover: the cover's left edge (which a wraparound jacket
 * continues onto the spine) as the background, lettering in the cover's own text color, laid out
 * like a trade edition: author at the top, title down the middle, publisher mark at the foot.
 */
function EditionSpineImpl({
  book,
  w,
  h,
  colors,
  font,
  lean,
  interactive,
}: {
  book: Book;
  w: number;
  h: number;
  colors: { base: string; ink: string };
  font?: string | undefined;
  lean?: boolean | undefined;
  interactive: boolean;
}) {
  const [artOk, setArtOk] = useState(true);
  const f = editionFont(book);
  const picked = font ? SPINE_FONTS.find((x) => x.key === font) : undefined;
  const family = picked?.family ?? f.family;
  const upper = picked ? font === "display" : f.upper;
  const italic = font === "script";
  const charW = upper ? Math.max(f.charW, 0.64) : f.charW;
  const surname = (book.author.split(",")[0]?.trim().split(/\s+/).pop() ?? "").toUpperCase();
  const title = book.title.split(/:\s+/)[0]!;
  const titleH = h * 0.56;
  const len = Math.max(4, title.length);
  const lines = w >= 30 && len > 18 ? 2 : 1;
  const size = Math.max(
    7,
    Math.min(16, (w - 6) / (lines * 1.12), (titleH * lines) / (len * charW)),
  );
  // Author sits under the title, sized to fit its whole surname (with tracking) in the space.
  const authorSize = Math.max(
    4.5,
    Math.min(8.5, (w - 6) * 0.6, (h * 0.24) / (Math.max(3, surname.length) * 0.95)),
  );
  const ink = colors.ink;
  const cls = cn(
    "group relative block shrink-0 transition-transform duration-300 ease-out",
    lean
      ? "origin-bottom-right -rotate-[6deg]"
      : interactive
        ? "origin-bottom hover:-translate-y-3 active:-translate-y-3"
        : "",
  );
  const body = (
    <div
      className="absolute inset-0 overflow-hidden rounded-[1.5px_1.5px_0.5px_0.5px]"
      style={{ background: colors.base }}
    >
      {artOk && (
        // The cover's left edge strip, unstretched, centered vertically.
        <img
          src={book.cover_url!}
          alt=""
          loading="lazy"
          decoding="async"
          draggable={false}
          onError={() => setArtOk(false)}
          className="absolute left-0 top-1/2 max-w-none -translate-y-1/2"
          style={{ width: Math.max(w / 0.09, (h / 1.5) * 1.02), height: "auto" }}
        />
      )}
      {/* even out the edge strip so lettering sits on the edition's color, as on a printed spine */}
      <div className="absolute inset-0" style={{ background: colors.base, opacity: 0.45 }} />
      <div className="absolute inset-x-0 top-[66%] flex h-[25%] justify-center overflow-hidden">
        <span
          className="block whitespace-nowrap font-semibold leading-none [writing-mode:vertical-rl]"
          style={{
            color: ink,
            fontSize: authorSize,
            letterSpacing: "0.1em",
            fontFamily: "var(--font-sans)",
          }}
        >
          {surname}
        </span>
      </div>
      <div className="absolute inset-x-0 top-[5%] flex h-[58%] items-center justify-center">
        <span
          className="block max-h-full overflow-hidden text-center leading-[1.05] [text-orientation:mixed] [writing-mode:vertical-rl]"
          style={{
            color: ink,
            fontFamily: family,
            fontWeight: f.weight,
            fontStyle: italic ? "italic" : undefined,
            textTransform: upper ? "uppercase" : undefined,
            letterSpacing: upper ? "0.05em" : "0.005em",
            fontSize: size,
          }}
        >
          {title}
        </span>
      </div>
      {/* publisher's mark */}
      <div
        className="absolute bottom-[3.5%] left-1/2 h-[7px] w-[6px] -translate-x-1/2 rounded-[1.5px] border"
        style={{ borderColor: ink, opacity: 0.75 }}
      />
      {/* paper/board lighting */}
      <div
        className="absolute inset-0"
        style={{
          background:
            "linear-gradient(90deg, rgba(0,0,0,.32) 0%, rgba(255,255,255,.1) 18%, rgba(255,255,255,.03) 50%, rgba(0,0,0,.08) 80%, rgba(0,0,0,.36) 100%)",
        }}
      />
      <div className="grain absolute inset-0 opacity-[0.12]" />
      <div className="absolute inset-x-0 top-0 h-px bg-white/25" />
    </div>
  );
  const ribbon = <Ribbon book={book} left={w * 0.62} />;
  return interactive ? (
    <Link
      to="/book/$bookId"
      params={{ bookId: book.id }}
      aria-label={`${book.title} by ${book.author}`}
      className={cls}
      style={{ width: w, height: h }}
    >
      {body}
      {ribbon}
    </Link>
  ) : (
    <div
      className={cls}
      style={{ width: w, height: h }}
      aria-label={`${book.title} by ${book.author}`}
    >
      {body}
      {ribbon}
    </div>
  );
}

/** A book standing spine-out, drawn like a real printed or cloth-bound spine. */
function SpineImpl({
  book,
  geo,
  look,
  lean,
  interactive = true,
  scale = 1,
}: {
  book: Book;
  geo: SpineGeometry;
  look: BookLook;
  lean?: boolean;
  interactive?: boolean;
  scale?: number;
}) {
  const photo = readSpinePhoto(book.genres);
  const sampled = useSpineColors(book.cover_url, geo.fallback);
  const base = look.color ?? sampled.base;
  const accent = look.color
    ? shade(look.color, luminance(look.color) > 0.5 ? -0.3 : 0.28)
    : sampled.accent;
  // Default: built from this edition's own cover. Decorative styles only when she picks one.
  const style: SpineStyleKey = look.style ?? (book.cover_url ? "edition" : geo.style);
  const light = luminance(base) > 0.58;
  const ink = light ? "#1d1410" : "#fbf5ea";
  const foil = light ? "#6b4d14" : FOIL;
  const sizeMul = look.size === "s" ? 0.88 : look.size === "l" ? 1.12 : 1;
  const h = Math.round(Math.min(SHELF_INNER - 8, geo.height * sizeMul) * scale);
  const w = Math.round(geo.width * scale);
  const surname = book.author.split(",")[0]?.trim().split(/\s+/).pop() ?? "";
  const fontKey =
    look.font ??
    (style === "classic" || style === "label" ? "serif" : style === "art" ? "display" : "sans");
  const family = SPINE_FONTS.find((f) => f.key === fontKey)?.family ?? "var(--font-sans)";
  const italic = fontKey === "script";
  const upper = style === "stripe" || fontKey === "display";
  const charW = upper ? 0.68 : fontKey === "sans" ? 0.56 : 0.5;
  const titleArea =
    style === "label" ? 0.3 : style === "modern" ? 0.6 : style === "art" ? 0.42 : 0.56;
  const fit = fitTitle(book.title, h * titleArea, w, charW);
  const [artOk, setArtOk] = useState(true);
  const showArt = style === "art" && !!book.cover_url && artOk;

  if (style === "edition" && book.cover_url && !photo)
    return (
      <EditionSpine
        book={book}
        w={w}
        h={h}
        colors={{ base: look.color ?? sampled.base, ink: sampled.ink }}
        font={look.font}
        lean={lean}
        interactive={interactive}
      />
    );

  const title = (
    <span
      className="block max-h-full overflow-hidden text-center leading-[1.08] [text-orientation:mixed] [writing-mode:vertical-rl]"
      style={{
        fontFamily: family,
        fontStyle: italic ? "italic" : undefined,
        fontWeight: fontKey === "sans" ? 700 : 600,
        textTransform: upper ? "uppercase" : undefined,
        letterSpacing: upper ? "0.06em" : "0.01em",
        fontSize: fit.size,
        color: style === "classic" ? foil : style === "label" ? "#22160f" : ink,
        textShadow:
          style === "classic" && !light
            ? "0 1px 0 rgba(0,0,0,.6), 0 0 1px rgba(255,230,160,.4)"
            : light
              ? "none"
              : "0 1px 1px rgba(0,0,0,.5)",
      }}
    >
      {book.title}
    </span>
  );
  const authorArea =
    h *
    (style === "modern"
      ? 0.13
      : style === "art"
        ? 0.12
        : style === "label"
          ? 0.16
          : style === "stripe"
            ? 0.1
            : 0.14);
  const authorSize = Math.max(
    5.5,
    Math.min(7.5, (w - 6) * 0.6, authorArea / (Math.max(3, surname.length) * 0.72)),
  );
  const author = w >= 18 && (
    <span
      className="block max-h-full overflow-hidden whitespace-nowrap font-semibold uppercase leading-none tracking-[0.06em] [writing-mode:vertical-rl]"
      style={{
        fontSize: authorSize,
        color: style === "classic" ? foil : ink,
        opacity: 0.85,
        fontFamily: "var(--font-sans)",
      }}
    >
      {surname}
    </span>
  );

  const body = (
    <div
      className="absolute inset-0 overflow-hidden"
      style={{
        background: base,
        borderRadius:
          style === "classic" || style === "label"
            ? "2.5px 2.5px 1.5px 1.5px"
            : "1.5px 1.5px 0.5px 0.5px",
      }}
    >
      {showArt && (
        <img
          src={book.cover_url!}
          alt=""
          loading="lazy"
          decoding="async"
          draggable={false}
          onError={() => setArtOk(false)}
          className="absolute left-0 top-0 h-full max-w-none blur-[1.2px] saturate-[1.2]"
          style={{ width: h * 0.66 }}
        />
      )}

      {style === "classic" && (
        <>
          {[0.055, 0.078, 0.9, 0.923].map((p) => (
            <div
              key={p}
              className="absolute inset-x-0"
              style={{
                top: `${p * 100}%`,
                height: p === 0.055 || p === 0.923 ? 2 : 1,
                background: foil,
                opacity: 0.9,
              }}
            />
          ))}
          <div
            className="absolute inset-x-0 bottom-[2.5%] text-center text-[7px] leading-none"
            style={{ color: foil }}
          >
            ✦
          </div>
        </>
      )}
      {style === "modern" && (
        <>
          <div className="absolute inset-x-0 top-0 h-[17%]" style={{ background: accent }} />
          <div
            className="absolute bottom-[3%] left-1/2 size-[7px] -translate-x-1/2 rounded-full"
            style={{ background: accent }}
          />
        </>
      )}
      {style === "stripe" &&
        [0.1, 0.84].map((p) => (
          <div
            key={p}
            className="absolute inset-x-0 h-[5%]"
            style={{ top: `${p * 100}%`, background: accent }}
          />
        ))}
      {style === "label" && (
        <>
          {[0.07, 0.17, 0.78, 0.9].map((p) => (
            <div
              key={p}
              className="absolute inset-x-0 h-[3px]"
              style={{
                top: `${p * 100}%`,
                background: `linear-gradient(180deg, ${shade(base, 0.16)}, ${shade(base, -0.22)})`,
              }}
            />
          ))}
          <div
            className="absolute inset-x-[14%] top-[24%] h-[46%] rounded-[1.5px] shadow-[inset_0_0_0_1px_rgba(0,0,0,.25)]"
            style={{ background: "#efe3c8" }}
          />
        </>
      )}
      {style === "art" && (
        <div
          className="absolute inset-x-0 top-[20%] h-[62%]"
          style={{
            background: base,
            boxShadow: `0 -1px 0 ${shade(base, 0.25)}, 0 1px 0 ${shade(base, -0.25)}`,
          }}
        />
      )}

      <div
        className="absolute inset-x-0 flex items-center justify-center"
        style={
          style === "label"
            ? { top: "26%", height: "42%" }
            : style === "modern"
              ? { top: "21%", bottom: "14%" }
              : style === "art"
                ? { top: "23%", height: "44%" }
                : style === "stripe"
                  ? { top: "18%", bottom: "20%" }
                  : { top: "12%", bottom: "24%" }
        }
      >
        {title}
      </div>
      <div
        className="absolute inset-x-0 flex justify-center"
        style={
          style === "modern"
            ? { top: "2%", height: "13.5%" }
            : style === "art"
              ? { top: "68%", height: "12%" }
              : style === "label"
                ? { top: "72%", height: "16%" }
                : style === "stripe"
                  ? { bottom: "4%", height: "10%" }
                  : { bottom: "8%", height: "14%" }
        }
      >
        {author}
      </div>

      <div
        className="absolute inset-0"
        style={{
          background:
            "linear-gradient(90deg, rgba(0,0,0,.45) 0%, rgba(0,0,0,.1) 12%, rgba(255,255,255,.2) 30%, rgba(255,255,255,.06) 48%, rgba(0,0,0,.1) 78%, rgba(0,0,0,.5) 100%)",
        }}
      />
      <div className="grain absolute inset-0 opacity-[0.14]" />
      <div className="absolute inset-x-0 top-0 h-[2px] bg-white/25" />
      <div className="absolute inset-x-0 bottom-0 h-[4px] bg-gradient-to-t from-black/45 to-transparent" />
    </div>
  );

  const ribbon = <Ribbon book={book} left={w * 0.62} />;

  if (photo)
    return (
      <PhotoSpine
        book={book}
        path={photo.path}
        ratio={photo.ratio}
        height={h}
        interactive={interactive}
        to="book"
      />
    );
  const cls = cn(
    "group relative block shrink-0 transition-transform duration-300 ease-out",
    lean
      ? "origin-bottom-right -rotate-[6deg]"
      : interactive
        ? "origin-bottom hover:-translate-y-3 active:-translate-y-3"
        : "",
  );
  const st = { width: w, height: h };
  return interactive ? (
    <Link
      to="/book/$bookId"
      params={{ bookId: book.id }}
      aria-label={`${book.title} by ${book.author}`}
      className={cls}
      style={st}
    >
      {body}
      {ribbon}
    </Link>
  ) : (
    <div className={cls} style={st} aria-label={`${book.title} by ${book.author}`}>
      {body}
      {ribbon}
    </div>
  );
}

/** A film or show standing on the shelf like a DVD / Blu-ray case, with a printed spine. */
/** Case for a film/show: its own choice, else the shelf-wide choice. */
export function caseOf(book: Book, fallback: "dvd" | "vhs"): "dvd" | "vhs" {
  return readLook(book.genres).case ?? fallback;
}

/** Poster art used as the printed artwork on a case spine (a centered vertical strip of the poster). */
function SpineArt({
  src,
  w,
  h,
  onError,
}: {
  src: string;
  w: number;
  h: number;
  onError: () => void;
}) {
  return (
    <img
      src={src}
      alt=""
      loading="lazy"
      decoding="async"
      draggable={false}
      onError={onError}
      className="absolute left-1/2 top-1/2 max-w-none -translate-x-1/2 -translate-y-1/2 saturate-[1.15]"
      style={{ height: h * 1.02, width: "auto", minWidth: w * 4 }}
    />
  );
}

/** A film or show standing on the shelf as a VHS sleeve or DVD case, printed with its poster art. */
function CaseSpineImpl({
  book,
  interactive = true,
  caseStyle = "dvd",
}: {
  book: Book;
  interactive?: boolean;
  caseStyle?: "dvd" | "vhs";
}) {
  const geo = spineGeometry(book);
  const { base, accent } = useSpineColors(book.cover_url, geo.fallback);
  const kind = mediaKind(book);
  const vhs = caseOf(book, caseStyle) === "vhs";
  const [artOk, setArtOk] = useState(true);
  const art = !!book.cover_url && artOk;
  const hh = hash(book.id);
  const w = vhs ? 30 + (hh % 3) : 17 + (hh % 3);
  const h = vhs ? 158 : kind === "tv" ? 172 : 166;
  const titleLen = Math.max(5, book.title.length);
  const fs = vhs
    ? Math.max(9, Math.min(15, (h * 0.6) / (titleLen * 0.6)))
    : Math.max(7, Math.min(10.5, (h * 0.58) / (titleLen * 0.62)));
  const sticker = vhs && hh % 5 === 0;
  const year = book.genres.find((t) => t.startsWith("year:"))?.slice(5);
  const photo = readSpinePhoto(book.genres);

  // VHS: a black rental clamshell with grip ridges at the ends and a printed sleeve under clear
  // plastic — sleeve in the film's edition color, title in bold condensed caps in the poster's own
  // lettering color, a Hi-Fi band at the head and the boxed VHS logo at the foot.
  const { ink } = useSpineColors(book.cover_url, geo.fallback);
  const sleeveInk = ink;
  const vhsTitle = book.title.split(/:\s+/)[0]!;
  const vhsFs = Math.max(
    9,
    Math.min(16, (w - 8) / 1.05, (h * 0.56) / (Math.max(4, vhsTitle.length) * 0.52)),
  );
  const tape = (
    <div
      className="absolute inset-0 overflow-hidden rounded-[3px]"
      style={{
        background:
          "linear-gradient(90deg, #050506, #1a1a1d 25%, #0f0f11 60%, #1c1c1f 85%, #050506)",
      }}
    >
      {/* clamshell grip ridges at top and bottom */}
      {[0, 1].map((end) => (
        <div
          key={end}
          className="absolute inset-x-[2px] h-[6%] space-y-[2px] py-[2px]"
          style={end ? { bottom: 0 } : { top: 0 }}
        >
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-px bg-white/[.13]" />
          ))}
        </div>
      ))}
      {/* printed sleeve insert */}
      <div
        className="absolute inset-x-[3px] top-[7%] bottom-[7%] overflow-hidden rounded-[1px]"
        style={{ background: base }}
      >
        <div
          className="absolute inset-x-0 top-0 flex h-[9%] items-center justify-center"
          style={{ background: "rgba(0,0,0,.55)" }}
        >
          <span className="whitespace-nowrap text-[5px] font-bold uppercase tracking-[0.14em] text-white/85 [writing-mode:vertical-rl]">
            Hi-Fi
          </span>
        </div>
        <div
          className={cn(
            "absolute inset-x-0 top-[12%] flex items-center justify-center",
            sticker ? "bottom-[38%]" : "bottom-[22%]",
          )}
        >
          <span
            className="block max-h-full overflow-hidden text-center uppercase leading-[0.95] [writing-mode:vertical-rl]"
            style={{
              color: sleeveInk,
              fontSize: sticker
                ? Math.min(vhsFs, (h * 0.44) / (Math.max(4, vhsTitle.length) * 0.52))
                : vhsFs,
              fontWeight: 600,
              letterSpacing: "0.01em",
              fontFamily: "Oswald, var(--font-sans)",
            }}
          >
            {vhsTitle}
          </span>
        </div>
        {year && (
          <span
            className="absolute inset-x-0 bottom-[15%] text-center text-[5.5px] font-semibold tracking-[0.12em] [writing-mode:vertical-rl]"
            style={{ color: sleeveInk, opacity: 0.8 }}
          >
            {year}
          </span>
        )}
        <div
          className="absolute inset-x-[3px] bottom-[2.5%] flex h-[10%] items-center justify-center rounded-[2px]"
          style={{ background: sleeveInk }}
        >
          <span
            className="text-[7px] font-black italic tracking-tight [writing-mode:vertical-rl]"
            style={{ color: base }}
          >
            VHS
          </span>
        </div>
        {sticker && (
          <div className="absolute inset-x-[1px] top-[64%] h-[15%] rotate-[-3deg] rounded-[2px] bg-[#f4e36b] shadow-[0_1px_1px_rgba(0,0,0,.4)]">
            <span className="flex h-full items-center justify-center text-[5px] font-bold uppercase leading-none text-[#1a1a1a] [writing-mode:vertical-rl]">
              Be kind rewind
            </span>
          </div>
        )}
        <div className="grain absolute inset-0 opacity-[0.14]" />
      </div>
      {/* clear sleeve over the insert: glare and rounded plastic edges */}
      <div className="absolute inset-x-[3px] top-[7%] bottom-[7%] bg-[linear-gradient(90deg,rgba(255,255,255,.16),rgba(255,255,255,.03)_30%,rgba(255,255,255,.1)_48%,transparent_60%,rgba(0,0,0,.25))]" />
      <div className="absolute inset-y-0 left-0 w-[2px] bg-black/60" />
      <div className="absolute inset-y-0 right-0 w-[2px] bg-black/60" />
    </div>
  );

  // Black keep-case spine, modeled on a real Blu-ray/DVD (e.g. El Camino): glossy black plastic with
  // raised rails along both edges, hinge caps at the ends, a thin boxed title near the top in a
  // condensed face, and a light, widely spaced subtitle beneath it.
  const [mainTitle, subFromTitle] = book.title.split(/:\s+| - /);
  const subtitle = (
    subFromTitle ?? (kind === "tv" ? book.author : book.author ? `A ${book.author} film` : "")
  ).toUpperCase();
  const boxFs = Math.max(6.5, Math.min(8.6, (h * 0.3) / (Math.max(4, mainTitle!.length) * 0.62)));
  const dvd = (
    <div
      className="absolute inset-0 overflow-hidden rounded-[2px]"
      style={{ background: "#0b0b0c" }}
    >
      {/* raised rails along each long edge, with a dark gutter inside them */}
      <div
        className="absolute inset-y-[3.5%] left-0 w-[2px]"
        style={{ background: "linear-gradient(90deg, #2a2a2d, #141416)" }}
      />
      <div className="absolute inset-y-[3.5%] left-[2px] w-px bg-black" />
      <div
        className="absolute inset-y-[3.5%] right-0 w-[2px]"
        style={{ background: "linear-gradient(90deg, #141416, #2a2a2d)" }}
      />
      <div className="absolute inset-y-[3.5%] right-[2px] w-px bg-black" />
      {/* face of the spine: very subtle sheen */}
      <div
        className="absolute inset-y-0 left-[3px] right-[3px]"
        style={{ background: "linear-gradient(90deg, #0d0d0e, #161618 45%, #0e0e10)" }}
      />
      {/* hinge caps at both ends */}
      {[0, 1].map((end) => (
        <div
          key={end}
          className="absolute inset-x-0 h-[3.5%]"
          style={{
            ...(end ? { bottom: 0 } : { top: 0 }),
            background: "linear-gradient(180deg, #1f1f22, #0a0a0b)",
          }}
        >
          <div
            className="absolute inset-x-0 h-px bg-white/10"
            style={end ? { top: 0 } : { bottom: 0 }}
          />
        </div>
      ))}
      <div className="absolute inset-x-0 top-[11%] flex flex-col items-center gap-[7px]">
        <span
          className="block border border-white px-[2px] py-[4px] text-center uppercase leading-none text-white [writing-mode:vertical-rl]"
          style={{
            fontSize: boxFs,
            fontWeight: 400,
            letterSpacing: "0.1em",
            fontFamily: "Oswald, var(--font-sans)",
            maxHeight: h * 0.4,
            overflow: "hidden",
          }}
        >
          {mainTitle}
        </span>
        {subtitle && w >= 17 && (
          <span
            className="block overflow-hidden whitespace-nowrap uppercase leading-none text-white/85 [writing-mode:vertical-rl]"
            style={{
              fontSize: 4.4,
              fontWeight: 300,
              letterSpacing: subtitle.length > 18 ? "0.3em" : "0.38em",
              fontFamily: "Oswald, var(--font-sans)",
              maxHeight: h * 0.62,
            }}
          >
            {subtitle}
          </span>
        )}
      </div>
      {/* clear sleeve: faint highlight down one side */}
      <div className="absolute inset-y-[3.5%] left-[30%] w-px bg-white/[.07]" />
    </div>
  );

  if (photo)
    return (
      <PhotoSpine
        book={book}
        path={photo.path}
        ratio={photo.ratio}
        height={h}
        interactive={interactive}
        to="media"
      />
    );
  const body = vhs ? tape : dvd;
  const cls = cn(
    "relative block shrink-0 origin-bottom transition-transform duration-300",
    interactive && "hover:-translate-y-3 active:-translate-y-3",
  );
  return interactive ? (
    <Link
      to="/media/$mediaId"
      params={{ mediaId: book.id }}
      aria-label={book.title}
      className={cls}
      style={{ width: w, height: h }}
    >
      {body}
      <Ribbon book={book} left={w * 0.62} />
    </Link>
  ) : (
    <div className={cls} style={{ width: w, height: h }} aria-label={book.title}>
      {body}
      <Ribbon book={book} left={w * 0.62} />
    </div>
  );
}

/** A film or show displayed face-out: the poster inside a VHS clamshell or a DVD case. */
function CaseFaceImpl({
  book,
  interactive = true,
  caseStyle = "dvd",
  scale = 1,
}: {
  book: Book;
  interactive?: boolean;
  caseStyle?: "dvd" | "vhs";
  scale?: number;
}) {
  const vhs = caseOf(book, caseStyle) === "vhs";
  const [ok, setOk] = useState(true);
  const geo = spineGeometry(book);
  const { base } = useSpineColors(book.cover_url, geo.fallback);
  const W = vhs ? 104 : 100;
  const H = vhs ? 150 : 142;
  const poster =
    book.cover_url && ok ? (
      <img
        src={book.cover_url}
        alt=""
        loading="lazy"
        decoding="async"
        draggable={false}
        onError={() => setOk(false)}
        className="h-full w-full object-cover"
      />
    ) : (
      <div
        className="flex h-full flex-col items-center justify-center p-2 text-center"
        style={{ background: base, color: luminance(base) > 0.58 ? "#111" : "#fff" }}
      >
        <span className="text-[13px] font-black uppercase leading-tight">{book.title}</span>
      </div>
    );
  const body = vhs ? (
    // Black plastic clamshell with the printed sleeve behind a clear front.
    <div className="absolute inset-0 rounded-[4px] bg-[#111114] p-[4px] shadow-[inset_0_0_0_1px_rgba(255,255,255,.08)]">
      <div className="relative h-full w-full overflow-hidden rounded-[2px]">
        {poster}
        <div className="absolute bottom-1 right-1 rounded-[2px] border border-white/80 bg-black/60 px-1 text-[7px] font-black italic leading-tight text-white">
          VHS
        </div>
        <div className="absolute inset-0 bg-[linear-gradient(115deg,rgba(255,255,255,.28)_0%,rgba(255,255,255,.05)_30%,transparent_45%,rgba(255,255,255,.08)_70%,rgba(0,0,0,.25))]" />
      </div>
      <div className="absolute inset-y-[10%] -right-[3px] w-[3px] rounded-r-sm bg-[#1c1c20]" />
    </div>
  ) : (
    // Blue-ray style keep case: colored plastic frame, header strip, art under clear sleeve.
    <div
      className="absolute inset-0 rounded-[5px] p-[3px]"
      style={{ background: mediaKind(book) === "tv" ? "#111" : "#0f3f9e" }}
    >
      <div className="relative h-full w-full overflow-hidden rounded-[3px] bg-black">
        <div className="absolute inset-x-0 top-0 z-10 flex h-[9%] items-center justify-center bg-black/85 text-[7px] font-black tracking-[0.2em] text-white">
          {mediaKind(book) === "tv" ? "TV" : "DVD"}
        </div>
        <div className="absolute inset-x-0 bottom-0 top-[9%]">{poster}</div>
        <div className="absolute inset-0 bg-[linear-gradient(120deg,rgba(255,255,255,.3)_0%,rgba(255,255,255,.06)_28%,transparent_45%,rgba(255,255,255,.1)_75%,rgba(0,0,0,.2))]" />
      </div>
    </div>
  );
  const cls = cn(
    "relative block shrink-0 origin-bottom transition-transform duration-300",
    interactive && "hover:-translate-y-2 active:-translate-y-2",
  );
  return interactive ? (
    <Link
      to="/media/$mediaId"
      params={{ mediaId: book.id }}
      aria-label={book.title}
      className={cls}
      style={{ width: W * scale, height: H * scale }}
    >
      <Scaled s={scale} w={W} h={H}>
        {body}
        <Ribbon book={book} side="bottom" left={W * 0.72} />
      </Scaled>
    </Link>
  ) : (
    <div className={cls} style={{ width: W * scale, height: H * scale }} aria-label={book.title}>
      <Scaled s={scale} w={W} h={H}>
        {body}
        <Ribbon book={book} side="bottom" left={W * 0.72} />
      </Scaled>
    </div>
  );
}

/** A book displayed face-out: the real cover, with page edges and thickness. */
function FaceOutImpl({
  book,
  interactive = true,
  scale = 1,
}: {
  book: Book;
  interactive?: boolean;
  scale?: number;
}) {
  const [ok, setOk] = useState(true);
  const geo = spineGeometry(book);
  const color = useSpineColor(book.cover_url, geo.fallback);
  const inner = (
    <>
      <div
        className="absolute bottom-[2px] top-[2px] rounded-r-[1px]"
        style={{
          left: FACE_W - 1,
          width: FACE_DEPTH,
          background: "repeating-linear-gradient(90deg, #efe6d2 0 1px, #d9cdb4 1px 2px)",
          boxShadow:
            "inset 2px 0 3px rgba(0,0,0,.35), inset 0 2px 2px rgba(0,0,0,.2), inset 0 -2px 2px rgba(0,0,0,.2)",
        }}
      />
      <div
        className="absolute inset-y-0 w-[2px] rounded-r-sm"
        style={{ left: FACE_W + FACE_DEPTH - 2, background: color, filter: "brightness(.7)" }}
      />
      <div
        className="absolute inset-y-0 left-0 overflow-hidden rounded-[2px_3px_3px_2px]"
        style={{ width: FACE_W, background: color }}
      >
        {book.cover_url && ok ? (
          <img
            src={book.cover_url}
            alt=""
            loading="lazy"
            decoding="async"
            onError={() => setOk(false)}
            className="h-full w-full object-cover"
            draggable={false}
          />
        ) : (
          <div
            className="flex h-full flex-col items-center justify-between p-2 text-center"
            style={{ color: luminance(color) > 0.58 ? "#1d1410" : "#fbf5ea" }}
          >
            <span className="text-[9px] tracking-widest opacity-70">✦</span>
            <span className="font-display line-clamp-5 text-[12px] leading-tight">
              {book.title}
            </span>
            <span className="font-serif line-clamp-1 text-[10px] italic opacity-80">
              {book.author}
            </span>
          </div>
        )}
        <div className="absolute inset-y-0 left-0 w-[9px] bg-gradient-to-r from-black/45 via-white/20 to-transparent" />
        <div className="absolute inset-0 bg-gradient-to-br from-white/20 via-transparent to-black/25" />
      </div>
      <Ribbon book={book} side="bottom" left={FACE_W + 1} />
    </>
  );
  const cls = cn(
    "relative block shrink-0 origin-bottom transition-transform duration-300 ease-out",
    interactive && "hover:-translate-y-2 active:-translate-y-2",
  );
  const st = { width: (FACE_W + FACE_DEPTH) * scale, height: FACE_H * scale };
  const scaled = (
    <Scaled s={scale} w={FACE_W + FACE_DEPTH} h={FACE_H}>
      {inner}
    </Scaled>
  );
  if (interactive && mediaKind(book))
    return (
      <Link
        to="/media/$mediaId"
        params={{ mediaId: book.id }}
        aria-label={book.title}
        className={cls}
        style={st}
      >
        {scaled}
      </Link>
    );
  return interactive ? (
    <Link
      to="/book/$bookId"
      params={{ bookId: book.id }}
      aria-label={`${book.title} by ${book.author}`}
      className={cls}
      style={st}
    >
      {scaled}
    </Link>
  ) : (
    <div className={cls} style={st} aria-label={`${book.title} by ${book.author}`}>
      {scaled}
    </div>
  );
}

/** A book lying flat, spine facing out, as part of a horizontal stack. */
function FlatBookImpl({
  book,
  geo,
  shift,
  interactive,
}: {
  book: Book;
  geo: SpineGeometry;
  shift: number;
  interactive: boolean;
}) {
  const colors = useSpineColors(book.cover_url, geo.fallback);
  const base = colors.base;
  const light = luminance(base) > 0.58;
  const ink = light ? "#1d1410" : "#fbf5ea";
  const w = Math.round(geo.height * 0.86);
  const h = geo.width;
  const surname = book.author.split(",")[0]?.trim().split(/\s+/).pop() ?? "";
  return (
    <FlatLink
      book={book}
      interactive={interactive}
      style={{ width: w, height: h, marginLeft: shift }}
    >
      {book.cover_url ? (
        // Same printed spine as a standing copy, turned on its side so the title reads left to right.
        <div
          className="absolute"
          style={{
            width: h,
            height: w,
            left: (w - h) / 2,
            top: (h - w) / 2,
            transform: "rotate(-90deg)",
          }}
        >
          <EditionSpine book={book} w={h} h={w} colors={colors} interactive={false} />
        </div>
      ) : (
        <div
          className="absolute inset-0 overflow-hidden rounded-[2px]"
          style={{ background: base }}
        >
          <div
            className="absolute inset-0"
            style={{
              background:
                "linear-gradient(180deg, rgba(255,255,255,.22) 0%, rgba(255,255,255,.04) 30%, rgba(0,0,0,.1) 70%, rgba(0,0,0,.45) 100%)",
            }}
          />
          <div className="grain absolute inset-0 opacity-[0.14]" />
          <div className="absolute inset-0 flex items-center justify-between gap-2 px-[7%]">
            <span
              className="min-w-0 truncate font-semibold leading-none"
              style={{
                color: ink,
                fontSize: Math.min(11, Math.max(8, h * 0.42)),
                fontFamily: "var(--font-serif)",
              }}
            >
              {book.title}
            </span>
            {h >= 18 && (
              <span
                className="shrink-0 text-[7px] font-semibold uppercase tracking-wide"
                style={{ color: ink, opacity: 0.8 }}
              >
                {surname.slice(0, 10)}
              </span>
            )}
          </div>
        </div>
      )}
      <Ribbon book={book} side="end" />
    </FlatLink>
  );
}

function FlatLink({
  book,
  interactive,
  style,
  children,
}: {
  book: Book;
  interactive: boolean;
  style: CSSProperties;
  children: ReactNode;
}) {
  const cls = "relative block transition-transform duration-300";
  return interactive ? (
    <Link
      to="/book/$bookId"
      params={{ bookId: book.id }}
      aria-label={`${book.title} by ${book.author}`}
      draggable={false}
      className={cn(cls, "hover:-translate-x-1")}
      style={style}
    >
      {children}
    </Link>
  ) : (
    <div className={cls} style={style} aria-label={`${book.title} by ${book.author}`}>
      {children}
    </div>
  );
}

/** Books lying on their side, piled up (the first one at the bottom). */
function StackImpl({
  books,
  interactive,
}: {
  books: { book: Book; geo: SpineGeometry }[];
  interactive: boolean;
}) {
  return (
    <div className="flex shrink-0 flex-col-reverse items-start">
      {books.map(({ book, geo }, i) => (
        <FlatBook
          key={book.id}
          book={book}
          geo={geo}
          interactive={interactive}
          shift={books.length > 1 ? (hash(book.id) % 7) - 3 + (i % 2 ? 2 : 0) : 0}
        />
      ))}
    </div>
  );
}

/** Width a lying book takes on the shelf. */
const flatWidth = (geo: SpineGeometry) => Math.round(geo.height * 0.86) + 8;

const EditionSpine = memo(EditionSpineImpl);
export const Spine = memo(SpineImpl);
const CaseSpine = memo(CaseSpineImpl);
export const CaseFace = memo(CaseFaceImpl);
export const FaceOut = memo(FaceOutImpl);
const FlatBook = memo(FlatBookImpl);
const Stack = memo(StackImpl);

/** Put entry `key` on shelf `row` at `x` (thousandths of the shelf width). */
export type ShelfMove = { key: string; row: number; x: number };

export type ShelfEntry = { kind: "book"; book: Book } | { kind: "decor"; d: Decoration };
export const entryKey = (e: ShelfEntry) => (e.kind === "book" ? `b:${e.book.id}` : `d:${e.d.id}`);

type Item =
  | { kind: "book"; key: string; book: Book; geo: SpineGeometry; look: BookLook; w: number }
  | { kind: "face"; key: string; book: Book; w: number }
  | { kind: "case"; key: string; book: Book; w: number }
  | {
      kind: "stack";
      key: string;
      keys: string[];
      books: { book: Book; geo: SpineGeometry }[];
      w: number;
    }
  | { kind: "decor"; key: string; d: Decoration; w: number; h: number };

/** Decorations placed without a saved position get a stable spot between books. */
export function defaultEntries(books: Book[], decorations: Decoration[]): ShelfEntry[] {
  const out: ShelfEntry[] = books.map((book) => ({ kind: "book", book }));
  decorations.forEach((d, i) => {
    const pos = books.length ? (hash(d.id) + i * 7) % (out.length + 1) : i;
    out.splice(Math.min(pos + i, out.length), 0, { kind: "decor", d });
  });
  return out;
}

export function Bookcase({
  books,
  decorations,
  entries: entriesProp,
  decorating = false,
  onRemoveDecoration,
  plate,
  plateStyle = "brass",
  minRows = 3,
  variant = "case",
  view = "spines",
  editing = false,
  wall = "wood",
  board,
  onMove,
  onTapEntry,
  ordOf,
  onLongPress,
  selecting = false,
  selected,
  onToggleSelect,
  garland = false,
  ribbons = true,
  coverScale = 1,
  onAutoPin,
  caseStyle = "dvd",
}: {
  books?: Book[];
  decorations?: Decoration[];
  /** Explicit arrangement (books and props in shelf order). Overrides books/decorations. */
  entries?: ShelfEntry[];
  decorating?: boolean;
  onRemoveDecoration?: (id: string) => void;
  plate: string;
  plateStyle?: string;
  minRows?: number;
  /** "case": framed bookcase card. "wall": edge-to-edge lamp-lit wall of shelves. */
  variant?: "case" | "wall";
  /** Spines (default) or every book face-out showing its cover. Books can override with look:face. */
  view?: "spines" | "covers";
  /** Arrange mode: drag anything to move it; tap to customize. */
  editing?: boolean;
  wall?: string;
  board?: string;
  /** Drop onto shelf `row` at `x` (thousandths of the shelf width). `layout` is what's shown now: per shelf, each item's key and x. */
  onMove?: (moves: ShelfMove[], layout: { key: string; x: number }[][]) => void;
  onTapEntry?: (entry: ShelfEntry) => void;
  /** Saved position of an entry, if any. When every entry has one, items stay on their own shelf. */
  ordOf?: ((entry: ShelfEntry) => number | null) | undefined;
  /** Long-press on the shelf (not arranging): start arranging. */
  onLongPress?: (() => void) | undefined;
  /** Arranging with several books picked: tap books to pick them, then "Move here" on a shelf. */
  selecting?: boolean;
  selected?: ReadonlySet<string>;
  onToggleSelect?: (keys: string[]) => void;
  /** Drape a themed garland (blossoms, vines, string lights) along each shelf. */
  garland?: boolean;
  /** Status bookmark ribbons (reading / want to read / DNF). */
  ribbons?: boolean;
  /** Size of face-out covers and posters: 1 = regular, 0.8 = compact. */
  coverScale?: number;
  /** No book has a saved spot yet: called once with the layout shown, so it can be kept from then on. */
  onAutoPin?: ((layout: { key: string; x: number }[][]) => void) | undefined;
  /** Films & TV: default case for titles without their own choice. */
  caseStyle?: "dvd" | "vhs";
}) {
  const themeKey = useThemeKey();
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(340);
  const [measured, setMeasured] = useState(false);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    setWidth(Math.floor(el.getBoundingClientRect().width) || 340);
    setMeasured(true);
    // (a hidden or collapsing page can briefly report no width; ignore that so the shelves never reflow into one-book rows)
    const ro = new ResizeObserver(([e]) => {
      const w = e ? Math.floor(e.contentRect.width) : 0;
      if (w > 120) setWidth(w);
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const entries = useMemo(
    () => entriesProp ?? defaultEntries(books ?? [], decorations ?? []),
    [entriesProp, books, decorations],
  );

  const rows = useMemo(() => {
    const items: Item[] = [];
    for (let i = 0; i < entries.length; i++) {
      const e = entries[i]!;
      if (e.kind === "decor") {
        const ph = 104 + (hash(e.d.id) % 4) * 10;
        items.push({
          kind: "decor",
          key: entryKey(e),
          d: e.d,
          w: Math.round(ph * propRatio(e.d.kind)) + 10,
          h: ph,
        });
        continue;
      }
      const book = e.book;
      const look = readLook(book.genres);
      const face = look.face ? look.face === "cover" : view === "covers";
      if (face) {
        items.push({
          kind: "face",
          key: entryKey(e),
          book,
          w: Math.round((mediaKind(book) ? 112 : FACE_W + FACE_DEPTH + 6) * coverScale),
        });
        continue;
      }
      if (mediaKind(book)) {
        const vhs = (look.case ?? caseStyle) === "vhs";
        const ph = readSpinePhoto(book.genres);
        const caseH = vhs ? 158 : mediaKind(book) === "tv" ? 172 : 166;
        items.push({
          kind: "case",
          key: entryKey(e),
          book,
          w: ph ? photoSpineWidth(ph.ratio, caseH) : vhs ? 33 : 19,
        });
        continue;
      }
      // Lying on its side. Lying books next to each other on the same shelf pile up.
      if (look.pose === "flat") {
        const geo = spineGeometry(book);
        const prev = items[items.length - 1];
        const prevEntry = entries[i - 1];
        const sameShelf =
          !ordOf ||
          (prevEntry &&
            Math.floor((ordOf(prevEntry) ?? -1) / SHELF_ORD) ===
              Math.floor((ordOf(e) ?? -2) / SHELF_ORD));
        const pile = prev?.kind === "stack" ? prev.books.reduce((t, g) => t + g.geo.width, 0) : 0;
        if (
          prev?.kind === "stack" &&
          sameShelf &&
          prev.books.length < 8 &&
          pile + geo.width <= SHELF_INNER - 20
        ) {
          prev.books.push({ book, geo });
          prev.keys.push(entryKey(e));
          prev.w = Math.max(prev.w, flatWidth(geo));
        } else
          items.push({
            kind: "stack",
            key: entryKey(e),
            keys: [entryKey(e)],
            books: [{ book, geo }],
            w: flatWidth(geo),
          });
        continue;
      }
      const geo = spineGeometry(book);
      const ph = readSpinePhoto(book.genres);
      const sizeMul = look.size === "s" ? 0.88 : look.size === "l" ? 1.12 : 1;
      const bh = Math.round(Math.min(SHELF_INNER - 8, geo.height * sizeMul));
      items.push({
        kind: "book",
        key: entryKey(e),
        book,
        geo,
        look,
        w: ph ? photoSpineWidth(ph.ratio, bh) : Math.round(geo.width),
      });
    }
    const inner = width - (variant === "wall" ? 20 : 44);
    const out: Item[][] = [];
    const ords = ordOf ? entries.map(ordOf) : [];
    const lefts = new Map<string, number>();
    const pinned = !!ordOf && ords.some((o) => o !== null);
    if (pinned) {
      // Each item lives on its saved shelf; if a shelf overflows, the extra spills to the next one.
      // Items without a saved spot yet (just added) go on new shelves after the arranged ones,
      // so adding books never shuffles an arrangement.
      const ordByKey = new Map(entries.map((e, i) => [entryKey(e), ords[i] ?? null]));
      const savedRows = [...ordByKey.values()]
        .filter((o): o is number => o !== null)
        .map((o) => Math.floor(o / SHELF_ORD));
      const lastSaved = Math.max(0, ...savedRows);
      const groups = new Map<number, Item[]>();
      const fresh: Item[] = [];
      for (const it of items) {
        const o = ordByKey.get(it.key) ?? null;
        if (o === null) fresh.push(it);
        else
          groups.set(Math.max(0, Math.floor(o / SHELF_ORD)), [
            ...(groups.get(Math.max(0, Math.floor(o / SHELF_ORD))) ?? []),
            it,
          ]);
      }
      const xOf = new Map(
        [...ordByKey].map(([k, o]) => [k, o === null ? 0 : (o % SHELF_ORD) / 10]),
      );
      if (fresh.length) {
        // Pack them left to right on fresh shelves.
        let r = lastSaved + 1;
        let used = 0;
        for (const it of fresh) {
          if (used && used + it.w > inner) {
            r++;
            used = 0;
          }
          xOf.set(it.key, (used / Math.max(1, inner)) * 1000);
          groups.set(r, [...(groups.get(r) ?? []), it]);
          used += it.w + GAP;
        }
      }
      const last = Math.max(0, ...groups.keys());
      let carry: Item[] = [];
      for (let r = 0; r <= last || carry.length; r++) {
        const { kept: queue, stepDown } = fitRow(
          groups.get(r) ?? [],
          carry,
          inner,
          GAP,
          (it) => xOf.get(it.key) ?? 0,
        );
        carry = stepDown;
        // Left to right at each one's saved spot (pushed right if it would overlap)...
        const xs: number[] = [];
        let cursor = 0;
        for (const it of queue) {
          const want = Math.round(((xOf.get(it.key) ?? 0) / 1000) * inner);
          const x = Math.max(cursor, Math.min(want, inner - it.w));
          xs.push(x);
          cursor = x + it.w + GAP;
        }
        // ...then back from the right edge so nothing hangs off the shelf end.
        let limit = inner;
        for (let i = queue.length - 1; i >= 0; i--) {
          xs[i] = Math.min(xs[i]!, limit - queue[i]!.w);
          limit = xs[i]! - GAP;
        }
        queue.forEach((it, i) => lefts.set(it.key, Math.max(0, xs[i]!)));
        out.push(queue);
      }
      if (editing) out.push([]); // always a free shelf to drop onto
    } else {
      let row: Item[] = [];
      let used = 0;
      for (const it of items) {
        if (row.length && used + it.w > inner) {
          out.push(row);
          row = [];
          used = 0;
        }
        lefts.set(it.key, used);
        row.push(it);
        used += it.w + GAP;
      }
      if (row.length) out.push(row);
      if (editing) out.push([]);
    }
    while (out.length < minRows) out.push([]);
    return out.map((r) => ({
      items: r,
      free: inner - r.reduce((n, it) => n + it.w + GAP, 0),
      lefts,
      inner,
    }));
  }, [entries, width, minRows, variant, view, editing, ordOf, caseStyle, coverScale]);

  // ---------- draw only the shelves near the screen ----------
  const virtual = variant === "wall";
  const [vis, setVis] = useState({ a: 0, b: 9 });
  useLayoutEffect(() => {
    if (!virtual) return;
    let raf = 0;
    const calc = () => {
      raf = 0;
      const el = ref.current;
      if (!el) return;
      const R = SHELF_INNER + BOARD;
      const top = el.getBoundingClientRect().top;
      const vh = window.innerHeight;
      // About a screen above and a screen and a half below stay drawn; shelves come and go one at a time.
      const a = Math.max(0, Math.floor((-top - vh * 0.8) / R));
      const b = Math.ceil((vh * 1.6 - top) / R);
      setVis((o) => (o.a === a && o.b === b ? o : { a, b }));
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(calc);
    };
    calc();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      if (raf) cancelAnimationFrame(raf);
    };
  }, [virtual, rows.length]);

  // First time with no saved arrangement: keep what's on screen, so later additions never reshuffle it.
  const pinnedOnce = useRef(false);
  useEffect(() => {
    if (!onAutoPin || !ordOf || !measured || editing || pinnedOnce.current || !entries.length)
      return;
    if (entries.some((e) => ordOf(e) !== null)) return;
    pinnedOnce.current = true;
    onAutoPin(layoutOf(rows));
  }, [onAutoPin, ordOf, measured, editing, entries, rows]); // eslint-disable-line react-hooks/exhaustive-deps

  // ---------- drag to arrange ----------
  const lastPoint = useRef({ x: 0, y: 0 });
  /** What's shown now: per shelf, each entry's key and x (thousandths of the shelf width). */
  const layoutOf = (rs: typeof rows) =>
    rs.map((r) =>
      r.items.flatMap((it) => {
        const x = Math.round(((r.lefts.get(it.key) ?? 0) / Math.max(1, r.inner)) * 1000);
        return (it.kind === "stack" ? it.keys : [it.key]).map((key) => ({ key, x }));
      }),
    );

  /** Picked items go to the end of shelf `ri`, in their current order. */
  function moveSelectedTo(ri: number) {
    if (!onMove || !selected?.size) return;
    const target = rows[ri];
    if (!target) return;
    const inner = target.inner;
    const picked = rows.flatMap((r) => r.items).filter((it) => selected.has(it.key));
    const stay = target.items.filter((it) => !selected.has(it.key));
    let cursor = stay.reduce(
      (m, it) => Math.max(m, (target.lefts.get(it.key) ?? 0) + it.w + GAP),
      0,
    );
    const moves: ShelfMove[] = [];
    for (const it of picked) {
      const x = Math.round(
        (Math.min(cursor, Math.max(0, inner - it.w)) / Math.max(1, inner)) * 1000,
      );
      (it.kind === "stack" ? it.keys : [it.key]).forEach((key) => moves.push({ key, row: ri, x }));
      cursor += it.w + GAP;
    }
    onMove(moves, layoutOf(rows));
  }

  // Long-press a book (when not arranging) to start arranging, like an iPhone home screen.
  const press = useRef<{ timer: ReturnType<typeof setTimeout>; x: number; y: number } | null>(null);
  const suppressClick = useRef(false);
  const cancelPress = () => {
    if (press.current) clearTimeout(press.current.timer);
    press.current = null;
  };
  const [drag, setDrag] = useState<{ key: string; x: number; y: number } | null>(null);
  const [target, setTarget] = useState<{ row: number; index: number; xp: number } | null>(null);
  const start = useRef<{
    key: string;
    x: number;
    y: number;
    moved: boolean;
    armed: boolean;
    dragged: boolean;
    touch: boolean;
    timer?: ReturnType<typeof setTimeout>;
  } | null>(null);
  const targetRef = useRef<{ row: number; index: number; xp: number } | null>(null);
  const justDragged = useRef(false);
  const rowsRef = useRef(rows);
  rowsRef.current = rows;

  /** Which shelf is under the finger, and where along it. Works for empty shelves too. */
  const findTarget = useCallback(
    (x: number, y: number, dragKey: string): { row: number; index: number; xp: number } | null => {
      const root = ref.current;
      if (!root) return null;
      const shelves = [...root.querySelectorAll<HTMLElement>("[data-row]")];
      if (!shelves.length) return null;
      let row = -1;
      shelves.forEach((el, i) => {
        const r = el.getBoundingClientRect();
        if (y >= r.top && y < r.bottom) row = i;
      });
      if (row < 0) row = y < shelves[0]!.getBoundingClientRect().top ? 0 : shelves.length - 1;
      const items = [...shelves[row]!.querySelectorAll<HTMLElement>("[data-key]")].filter(
        (el) => el.dataset["key"] !== dragKey,
      );
      const index = items.filter((el) => {
        const r = el.getBoundingClientRect();
        return r.left + r.width / 2 < x;
      }).length;
      // Where along the shelf it lands, as thousandths of the shelf width (so it holds on any screen).
      const lane = shelves[row]!.querySelector<HTMLElement>("[data-lane]")!.getBoundingClientRect();
      const dragged = root
        .querySelector<HTMLElement>(`[data-key="${CSS.escape(dragKey)}"]`)
        ?.getBoundingClientRect();
      const half = (dragged?.width ?? 20) / 2;
      const xp = Math.round(
        Math.max(0, Math.min(1, (x - half - lane.left) / Math.max(1, lane.width))) * 1000,
      );
      return { row, index, xp };
    },
    [],
  );

  useEffect(() => {
    if (!editing) return;
    const move = (ev: PointerEvent) => {
      const s = start.current;
      if (!s) return;
      lastPoint.current = { x: ev.clientX, y: ev.clientY };
      const dist = Math.abs(ev.clientX - s.x) + Math.abs(ev.clientY - s.y);
      if (!s.armed) {
        // A finger that moves before the hold is up is scrolling the page: let it.
        if (dist > 10) {
          clearTimeout(s.timer);
          start.current = null;
        }
        return;
      }
      if (!s.dragged && dist < (s.touch ? 6 : 8)) return;
      s.dragged = true;
      s.moved = true;
      ev.preventDefault();
      setDrag({ key: s.key, x: ev.clientX, y: ev.clientY });
      const t = findTarget(ev.clientX, ev.clientY, s.key);
      targetRef.current = t;
      setTarget(t);
    };
    // Once a book is lifted, the page must not scroll under the finger.
    const block = (ev: TouchEvent) => {
      if (start.current?.armed && start.current.touch && ev.cancelable) ev.preventDefault();
    };
    const up = () => {
      const s = start.current;
      start.current = null;
      if (s) clearTimeout(s.timer);
      const t = targetRef.current;
      targetRef.current = null;
      if (s?.moved) {
        justDragged.current = true;
        setTimeout(() => (justDragged.current = false), 50);
        if (t && onMove) {
          const rowsNow = rowsRef.current;
          const dragged = rowsNow.flatMap((r) => r.items).find((it) => it.key === s.key);
          const keys = dragged?.kind === "stack" ? dragged.keys : [s.key];
          onMove(
            keys.map((key) => ({ key, row: t.row, x: t.xp })),
            layoutOf(rowsNow),
          );
        }
      } else if (s?.armed && s.touch) {
        // lifted and put back without moving: nothing to do, and no accidental tap
        justDragged.current = true;
        setTimeout(() => (justDragged.current = false), 50);
      }
      if (s?.armed && s.dragged) haptic("light");
      setDrag(null);
      setTarget(null);
    };
    // While a book is held near the top or bottom of the screen the page scrolls steadily (faster the
    // closer to the edge), even with the finger still, so any shelf can be reached in one drag.
    let raf = 0;
    const autoScroll = () => {
      raf = requestAnimationFrame(autoScroll);
      const s = start.current;
      if (!s || !s.armed || !s.dragged) return;
      const { x, y } = lastPoint.current;
      const vh = window.innerHeight;
      const top = 170;
      const bottom = 190;
      let v = 0;
      if (y < top) v = -Math.min(1, (top - y) / top) * 26;
      else if (y > vh - bottom) v = Math.min(1, (y - (vh - bottom)) / bottom) * 26;
      if (!v) return;
      const before = window.scrollY;
      window.scrollBy(0, v);
      if (window.scrollY !== before) {
        // the shelves moved under the finger: re-aim the drop spot
        const t = findTarget(x, y, s.key);
        targetRef.current = t;
        setTarget(t);
      }
    };
    raf = requestAnimationFrame(autoScroll);
    window.addEventListener("pointermove", move, { passive: false });
    window.addEventListener("touchmove", block, { passive: false });
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("pointermove", move);
      window.removeEventListener("touchmove", block);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
    };
  }, [editing, findTarget, onMove]);

  const render = (
    it: Item,
    i: number,
    r: { items: Item[]; free: number; lefts: Map<string, number>; inner: number },
    ghost = false,
  ): ReactNode => {
    const lastIt = r.items[r.items.length - 1];
    const beside = r.items[r.items.length - 2];
    const lastLeft = lastIt ? (r.lefts.get(lastIt.key) ?? 0) : 0;
    const touching =
      !!beside &&
      beside.kind === "book" &&
      lastLeft - ((r.lefts.get(beside.key) ?? 0) + beside.w) <= 4;
    const roomRight = r.inner - (lastLeft + (lastIt?.w ?? 0));
    // Only the book at the very end of a shelf leans (inward, against its neighbour); never mid-shelf, never while arranging.
    const leanLast =
      !ghost &&
      !editing &&
      lastIt?.kind === "book" &&
      r.items.length > 2 &&
      touching &&
      roomRight <= 8;
    const interactive = !editing && !ghost;
    if (it.kind === "book")
      return (
        <Spine
          book={it.book}
          geo={it.geo}
          look={it.look}
          lean={leanLast && i === r.items.length - 1}
          interactive={interactive}
        />
      );
    if (it.kind === "face")
      return (
        <div className="px-[3px]">
          {mediaKind(it.book) ? (
            <CaseFace
              book={it.book}
              interactive={interactive}
              caseStyle={caseStyle}
              scale={coverScale}
            />
          ) : (
            <FaceOut book={it.book} interactive={interactive} scale={coverScale} />
          )}
        </div>
      );
    if (it.kind === "stack") return <Stack books={it.books} interactive={interactive} />;
    if (it.kind === "case")
      return <CaseSpine book={it.book} interactive={interactive} caseStyle={caseStyle} />;
    return (
      <button
        type="button"
        disabled={!decorating || editing}
        onClick={() => onRemoveDecoration?.(it.d.id)}
        aria-label={decorating ? "Remove decoration" : "Decoration"}
        className={cn(
          "flex shrink-0 items-end justify-center",
          decorating && !editing && "animate-pulse",
        )}
        style={{ width: it.w }}
        tabIndex={editing ? -1 : undefined}
      >
        <Prop kind={it.d.kind} height={it.h} />
      </button>
    );
  };

  const wallLook =
    variant === "wall"
      ? wallStyle(wall)
      : { className: "bookcase relative rounded-[10px] px-[12px] pb-[12px] pt-3" };
  const boardDef = BOARDS.find((b) => b.key === board && b.key !== "theme");
  const boardVars = boardDef
    ? ({ "--wood": boardDef.top, "--wood-dark": boardDef.bottom } as CSSProperties)
    : undefined;
  const dragItem = drag
    ? rows.flatMap((r) => r.items.map((it, i) => ({ it, i, r }))).find((x) => x.it.key === drag.key)
    : undefined;

  return (
    <RibbonsContext.Provider value={ribbons}>
      <div
        ref={ref}
        className={cn(wallLook.className, "shelf-touch overflow-x-clip")}
        style={{ ...wallLook.style, ...boardVars }}
        onDragStart={(e) => e.preventDefault()}
        onContextMenu={(e) => e.preventDefault()}
      >
        {variant === "case" && (
          <div className="mb-2.5 flex justify-center">
            <span className={PLATE_CLASS[plateStyle] ?? PLATE_CLASS["brass"]}>{plate}</span>
          </div>
        )}
        <div className={variant === "wall" ? "" : "overflow-hidden rounded-[3px]"}>
          {rows.map((r, ri) => (
            <div
              key={ri}
              data-row={ri}
              className={variant === "wall" ? "relative" : "shelf-bay relative"}
              style={{ height: SHELF_INNER + BOARD }}
            >
              {editing &&
                drag &&
                target?.row === ri &&
                r.items.filter((x) => x.key !== drag.key).length === 0 && (
                  <div
                    aria-hidden
                    className="pointer-events-none absolute inset-x-[10px] top-[12%] rounded-xl border-2 border-dashed border-primary/70"
                    style={{ bottom: BOARD + 4 }}
                  />
                )}
              {variant === "wall" && (
                <div
                  aria-hidden
                  className="pointer-events-none absolute inset-x-0 top-0 h-6 bg-gradient-to-b from-black/45 to-transparent"
                />
              )}
              {editing && selecting && !!selected?.size && (
                <button
                  type="button"
                  onClick={() => moveSelectedTo(ri)}
                  className="bg-magic glow absolute right-3 top-3 z-20 rounded-full px-3 py-1.5 text-xs font-semibold text-primary-foreground"
                >
                  Move {selected.size} here
                </button>
              )}
              <div
                data-lane
                className="absolute inset-x-[10px] flex items-end"
                style={{ bottom: BOARD - 1 }}
              >
                {editing && drag && target?.row === ri && (
                  <span
                    aria-hidden
                    className="glow pointer-events-none absolute bottom-0 top-[-150px] z-20 w-[3px] rounded-full bg-primary"
                    style={{ left: `${target.xp / 10}%` }}
                  />
                )}
                {(!virtual || (ri >= vis.a && ri <= vis.b)) &&
                  r.items.map((it, i) => {
                    const isDragged = drag?.key === it.key;
                    const others = r.items.filter((x) => x.key !== drag?.key);
                    const pos = others.findIndex((x) => x.key === it.key);
                    const barBefore =
                      !!drag && !isDragged && target?.row === ri && target.index === pos;
                    const barAfter =
                      !!drag &&
                      !isDragged &&
                      target?.row === ri &&
                      target.index === others.length &&
                      pos === others.length - 1;
                    const showBar: boolean = false; // drop-position bar is off; neighbours part to show the gap instead
                    const prev = r.items[i - 1];
                    const left = r.lefts.get(it.key) ?? 0;
                    const ml =
                      Math.max(
                        0,
                        prev ? left - ((r.lefts.get(prev.key) ?? 0) + prev.w + GAP) : left,
                      ) + (i > 0 ? GAP : 0);
                    return (
                      <div
                        key={it.key}
                        data-key={it.key}
                        className={cn(
                          it.kind === "decor"
                            ? isLightProp(it.d.kind)
                              ? "relative shrink-0"
                              : "book-shadow relative shrink-0"
                            : "spine-shadow relative shrink-0",
                          editing && "cursor-grab touch-pan-y select-none",
                          isDragged && "opacity-25",
                          editing &&
                            !drag &&
                            !selecting &&
                            "animate-[wiggle_2.4s_ease-in-out_infinite]",
                          selecting &&
                            selected?.has(it.key) &&
                            "rounded-[3px] outline outline-2 outline-offset-2 outline-primary",
                          selecting && !selected?.has(it.key) && "opacity-70",
                        )}
                        style={{
                          marginLeft: ml,
                          ...(editing ? { animationDelay: `${(hash(it.key) % 10) * -0.24}s` } : {}),
                        }}
                        onPointerDown={(ev) => {
                          if (editing) {
                            if (selecting) return;
                            const touch = ev.pointerType !== "mouse";
                            const st: NonNullable<typeof start.current> = {
                              key: it.key,
                              x: ev.clientX,
                              y: ev.clientY,
                              moved: false,
                              armed: !touch,
                              dragged: false,
                              touch,
                            };
                            if (touch)
                              st.timer = setTimeout(() => {
                                if (start.current !== st) return;
                                // held still long enough: the book lifts and follows the finger
                                st.armed = true;
                                navigator.vibrate?.(10);
                                haptic("medium");
                                setDrag({ key: st.key, x: st.x, y: st.y });
                                setTarget(findTarget(st.x, st.y, st.key));
                              }, 260);
                            start.current = st;
                            return;
                          }
                          if (!onLongPress) return;
                          cancelPress();
                          suppressClick.current = false;
                          press.current = {
                            x: ev.clientX,
                            y: ev.clientY,
                            timer: setTimeout(() => {
                              press.current = null;
                              suppressClick.current = true;
                              navigator.vibrate?.(12);
                              onLongPress();
                            }, 450),
                          };
                        }}
                        onPointerMove={(ev) => {
                          const p0 = press.current;
                          if (p0 && Math.abs(ev.clientX - p0.x) + Math.abs(ev.clientY - p0.y) > 10)
                            cancelPress();
                        }}
                        onPointerUp={cancelPress}
                        onPointerCancel={cancelPress}
                        onClickCapture={(ev) => {
                          if (!suppressClick.current) return;
                          suppressClick.current = false;
                          ev.preventDefault();
                          ev.stopPropagation();
                        }}
                        onClick={
                          editing
                            ? () => {
                                if (justDragged.current) return;
                                if (selecting)
                                  return onToggleSelect?.(it.kind === "stack" ? it.keys : [it.key]);
                                const e = entries.find((x) => entryKey(x) === it.key);
                                if (e && onTapEntry) onTapEntry(e);
                              }
                            : undefined
                        }
                      >
                        {render(it, i, r)}
                        {showBar && (
                          <span
                            aria-hidden
                            className={cn(
                              "glow pointer-events-none absolute bottom-0 top-[-6px] w-[3px] rounded-full bg-primary",
                              barAfter ? "-right-[3px]" : "-left-[3px]",
                            )}
                          />
                        )}
                      </div>
                    );
                  })}
              </div>
              <div className="shelf-board absolute inset-x-0 bottom-0" style={{ height: BOARD }} />
              {garland && (!virtual || (ri >= vis.a && ri <= vis.b)) && (
                <ShelfGarland theme={themeKey} width={width} row={ri} />
              )}
            </div>
          ))}
        </div>

        {dragItem && drag && (
          <div
            className="pointer-events-none fixed left-0 top-0 z-[60]"
            style={{
              transform: `translate(${drag.x - dragItem.it.w / 2}px, ${drag.y - 90}px) rotate(-4deg) scale(1.06)`,
            }}
          >
            <div className="drop-shadow-[0_18px_22px_rgba(0,0,0,.55)]">
              {render(dragItem.it, dragItem.i, dragItem.r, true)}
            </div>
          </div>
        )}
      </div>
    </RibbonsContext.Provider>
  );
}
