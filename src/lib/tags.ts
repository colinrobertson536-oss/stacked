/**
 * StoryGraph-style book traits (moods, pace, fiction/nonfiction) are stored as prefixed
 * tags in the existing `books.genres` text[] column, so no schema change is needed:
 *   "mood:dark", "pace:fast", "type:fiction", and plain genre names like "fantasy".
 */

export const MOODS = [
  { key: "adventurous", label: "Adventurous", glyph: "🗺️" },
  { key: "challenging", label: "Challenging", glyph: "🧩" },
  { key: "dark", label: "Dark", glyph: "🖤" },
  { key: "emotional", label: "Emotional", glyph: "💧" },
  { key: "funny", label: "Funny", glyph: "😹" },
  { key: "hopeful", label: "Hopeful", glyph: "🌅" },
  { key: "informative", label: "Informative", glyph: "📜" },
  { key: "inspiring", label: "Inspiring", glyph: "✨" },
  { key: "lighthearted", label: "Lighthearted", glyph: "🎀" },
  { key: "mysterious", label: "Mysterious", glyph: "🔮" },
  { key: "reflective", label: "Reflective", glyph: "🪞" },
  { key: "relaxing", label: "Relaxing", glyph: "🍵" },
  { key: "romantic", label: "Romantic", glyph: "💗" },
  { key: "sad", label: "Sad", glyph: "🥀" },
  { key: "tense", label: "Tense", glyph: "⚡" },
] as const;

export const PACES = [
  { key: "slow", label: "Slow" },
  { key: "medium", label: "Medium" },
  { key: "fast", label: "Fast" },
] as const;

export const BOOK_TYPES = [
  { key: "fiction", label: "Fiction" },
  { key: "nonfiction", label: "Nonfiction" },
] as const;

export const COMMON_GENRES = [
  "fantasy",
  "romance",
  "romantasy",
  "thriller",
  "mystery",
  "horror",
  "sci-fi",
  "contemporary",
  "historical",
  "literary",
  "young adult",
  "classics",
  "memoir",
  "self-help",
  "poetry",
] as const;

export const FORMATS = [
  { key: "physical", label: "Physical", glyph: "📖" },
  { key: "ebook", label: "E-book", glyph: "📱" },
  { key: "audio", label: "Audiobook", glyph: "🎧" },
] as const;

export type Traits = {
  moods: string[];
  pace: string | null;
  type: string | null;
  genres: string[];
  format?: string | null;
  owned?: boolean;
  /** Total times read, counting the first read. 0/undefined = not tracked. */
  reads?: number;
  /** Position in her Top 10, 1-based. */
  top?: number | null;
  /** Shelf look, arrangement and imported StoryGraph details (look:, ord:, sg:, cw:), carried through untouched. */
  extra?: string[];
};

export function readTraits(tags: readonly string[] | null | undefined): Traits {
  const t: Traits = {
    moods: [],
    pace: null,
    type: null,
    genres: [],
    format: null,
    owned: false,
    reads: 0,
    top: null,
    extra: [],
  };
  for (const raw of tags ?? []) {
    const tag = raw.trim();
    if (!tag) continue;
    if (tag.startsWith("mood:")) t.moods.push(tag.slice(5));
    else if (tag.startsWith("pace:")) t.pace = tag.slice(5);
    else if (tag.startsWith("type:")) t.type = tag.slice(5);
    else if (tag.startsWith("format:")) t.format = tag.slice(7);
    else if (tag === "owned") t.owned = true;
    else if (tag.startsWith("reads:")) t.reads = Number(tag.slice(6)) || 0;
    else if (tag.startsWith("top:")) t.top = Number(tag.slice(4)) || null;
    else if (
      tag.startsWith("look:") ||
      tag.startsWith("ord:") ||
      tag.startsWith("ord@") ||
      tag.startsWith("sg:") ||
      tag.startsWith("cw:") ||
      tag.startsWith("media:") ||
      tag.startsWith("year:") ||
      tag.startsWith("spineimg:")
    )
      t.extra!.push(tag);
    else t.genres.push(tag.toLowerCase());
  }
  return t;
}

export function writeTraits(t: Traits): string[] {
  const out = new Set<string>();
  t.moods.forEach((m) => out.add(`mood:${m}`));
  if (t.pace) out.add(`pace:${t.pace}`);
  if (t.type) out.add(`type:${t.type}`);
  if (t.format) out.add(`format:${t.format}`);
  if (t.owned) out.add("owned");
  if (t.reads && t.reads > 1) out.add(`reads:${t.reads}`);
  if (t.top) out.add(`top:${t.top}`);
  (t.extra ?? []).forEach((x) => out.add(x));
  t.genres
    .map((g) => g.trim().toLowerCase())
    .filter(Boolean)
    .forEach((g) => out.add(g));
  return [...out];
}

export function moodLabel(key: string): string {
  return MOODS.find((m) => m.key === key)?.label ?? key;
}

export function moodGlyph(key: string): string {
  return MOODS.find((m) => m.key === key)?.glyph ?? "✦";
}

/** Map Open Library subjects to a few friendly genres plus a fiction/nonfiction guess. */
export function genresFromSubjects(subjects: readonly string[] | undefined): {
  genres: string[];
  type: string | null;
} {
  const s = (subjects ?? []).map((x) => x.toLowerCase());
  const has = (...needles: string[]) => s.some((x) => needles.some((n) => x.includes(n)));
  const genres: string[] = [];
  if (has("fantasy", "magic", "wizard", "dragons", "fairies")) genres.push("fantasy");
  if (has("romance", "love stories")) genres.push("romance");
  if (genres.includes("fantasy") && genres.includes("romance")) genres.push("romantasy");
  if (has("thriller", "suspense")) genres.push("thriller");
  if (has("mystery", "detective", "crime")) genres.push("mystery");
  if (has("horror", "ghost", "vampire")) genres.push("horror");
  if (has("science fiction", "space", "dystopia")) genres.push("sci-fi");
  if (has("historical fiction", "history")) genres.push("historical");
  if (has("young adult", "juvenile")) genres.push("young adult");
  if (has("biography", "memoir", "autobiography")) genres.push("memoir");
  if (has("self-help", "self-actualization", "personal development")) genres.push("self-help");
  if (has("poetry", "poems")) genres.push("poetry");
  let type: string | null = null;
  if (has("fiction")) type = "fiction";
  else if (
    genres.some((g) => g === "memoir" || g === "self-help") ||
    has("nonfiction", "non-fiction")
  )
    type = "nonfiction";
  return { genres: [...new Set(genres)], type };
}
