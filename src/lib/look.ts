/**
 * Per-book shelf customization and arrangement, stored as tags in books.genres:
 *   look:face=cover  look:style=classic  look:color=#aa3355  look:font=serif  look:size=l
 *   ord:12.5   (position on the shelf wall; lower comes first). This is the "All books" arrangement.
 *   ord@read:12.5   (the same, but for one shelf tab: every tab keeps its own arrangement)
 */
export const SPINE_STYLES = [
  { key: "edition", label: "From the cover" },
  { key: "classic", label: "Classic" },
  { key: "modern", label: "Modern" },
  { key: "art", label: "Cover art" },
  { key: "label", label: "Vintage" },
  { key: "stripe", label: "Striped" },
] as const;
export type SpineStyleKey = (typeof SPINE_STYLES)[number]["key"];

export const SPINE_FONTS = [
  { key: "serif", label: "Serif", family: "var(--font-serif)" },
  { key: "display", label: "Engraved", family: "var(--font-display)" },
  { key: "sans", label: "Modern", family: "var(--font-sans)" },
  { key: "script", label: "Script", family: "var(--font-serif)" },
] as const;
export type SpineFontKey = (typeof SPINE_FONTS)[number]["key"];

export const SPINE_COLORS = [
  "#1f2a44",
  "#6b1f2a",
  "#2f4a32",
  "#0f0f12",
  "#e9dfc9",
  "#b5536b",
  "#3d3366",
  "#1f5c5c",
  "#c58a2c",
  "#f2b8c6",
  "#7a3b1d",
  "#5a6b7a",
];

export type BookLook = {
  face?: "spine" | "cover";
  style?: SpineStyleKey;
  color?: string;
  font?: SpineFontKey;
  size?: "s" | "m" | "l";
  /** Standing up (default) or lying on its side, spine out. Lying books next to each other pile up. */
  pose?: "flat";
  /** Films & TV only: which case the title stands in. */
  case?: "dvd" | "vhs";
};

export function readLook(tags: readonly string[] | null | undefined): BookLook {
  const look: BookLook = {};
  for (const t of tags ?? []) {
    if (!t.startsWith("look:")) continue;
    const [k, v] = t.slice(5).split("=");
    if (!v) continue;
    if (k === "face" && (v === "spine" || v === "cover")) look.face = v;
    else if (k === "style" && SPINE_STYLES.some((s) => s.key === v))
      look.style = v as SpineStyleKey;
    else if (k === "color" && /^#[0-9a-f]{6}$/i.test(v)) look.color = v;
    else if (k === "font" && SPINE_FONTS.some((f) => f.key === v)) look.font = v as SpineFontKey;
    else if (k === "size" && (v === "s" || v === "m" || v === "l")) look.size = v;
    else if (k === "case" && (v === "dvd" || v === "vhs")) look.case = v;
    else if (k === "pose" && v === "flat") look.pose = v;
  }
  return look;
}

export function writeLook(tags: readonly string[], look: BookLook): string[] {
  const rest = tags.filter((t) => !t.startsWith("look:"));
  const add = Object.entries(look)
    .filter(([, v]) => v !== undefined && v !== null && v !== "")
    .map(([k, v]) => `look:${k}=${v}`);
  return [...rest, ...add];
}

export function readOrd(tags: readonly string[] | null | undefined): number | null {
  const t = (tags ?? []).find((x) => x.startsWith("ord:"));
  if (!t) return null;
  const n = Number(t.slice(4));
  return Number.isFinite(n) ? n : null;
}

export function withOrd(tags: readonly string[], ord: number): string[] {
  return [...tags.filter((t) => !t.startsWith("ord:")), `ord:${Math.round(ord * 1000) / 1000}`];
}

/** Where a book sits on one shelf tab ("all" is the All books arrangement; each other tab keeps its own). */
export function readOrdFor(
  tags: readonly string[] | null | undefined,
  shelf: string,
): number | null {
  if (shelf === "all") return readOrd(tags);
  const prefix = `ord@${shelf}:`;
  const t = (tags ?? []).find(
    (x) => x.startsWith(prefix) && Number.isFinite(Number(x.slice(prefix.length))),
  );
  return t ? Number(t.slice(prefix.length)) : null;
}
export function withOrdFor(tags: readonly string[], shelf: string, ord: number): string[] {
  if (shelf === "all") return withOrd(tags, ord);
  const prefix = `ord@${shelf}:`;
  const rest = tags.filter(
    (t) => !(t.startsWith(prefix) && Number.isFinite(Number(t.slice(prefix.length)))),
  );
  return [...rest, `${prefix}${Math.round(ord * 1000) / 1000}`];
}

/** Decorations keep their shelf and position together in shelf_key: "<shelf>#<ord>". */
export function decorShelf(shelfKey: string): string {
  return shelfKey.split("#")[0] ?? shelfKey;
}
export function decorOrd(shelfKey: string): number | null {
  const v = shelfKey.split("#")[1];
  const n = v === undefined ? NaN : Number(v);
  return Number.isFinite(n) ? n : null;
}

/** A photo of the real spine, stored privately as "spineimg:<storage path>|<width/height ratio>". */
export type SpinePhoto = { path: string; ratio: number };

export function readSpinePhoto(tags: readonly string[] | null | undefined): SpinePhoto | null {
  const t = (tags ?? []).find((x) => x.startsWith("spineimg:"));
  if (!t) return null;
  const [path, r] = t.slice(9).split("|");
  const ratio = Number(r);
  return path && ratio > 0 ? { path, ratio } : null;
}

export function withSpinePhoto(tags: readonly string[], photo: SpinePhoto | null): string[] {
  const rest = tags.filter((t) => !t.startsWith("spineimg:"));
  return photo
    ? [...rest, `spineimg:${photo.path}|${Math.round(photo.ratio * 1000) / 1000}`]
    : rest;
}
