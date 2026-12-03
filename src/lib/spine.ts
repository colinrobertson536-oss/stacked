import { useEffect, useState } from "react";
import type { Book } from "@/lib/library";

/** Book-cloth colors used when a cover color can't be read. */
const CLOTH = [
  "#6b1f2a",
  "#1f3a5f",
  "#2f4a32",
  "#8a6a1f",
  "#e8dcc2",
  "#4a2545",
  "#b5536b",
  "#1f5c5c",
  "#2b2b2e",
  "#7a3b1d",
  "#c99a9e",
  "#3d3366",
  "#d9c7a7",
  "#5c1a3c",
];

export function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

import type { SpineStyleKey } from "@/lib/look";
export type SpineStyle = SpineStyleKey;

export type SpineGeometry = { width: number; height: number; style: SpineStyle; fallback: string };

export function spineGeometry(b: Pick<Book, "id" | "title" | "page_count">): SpineGeometry {
  const h = hash(b.id + b.title);
  const pages = b.page_count ?? 220 + (h % 260);
  return {
    width: Math.round(Math.min(42, Math.max(17, 11 + pages / 18))),
    height: 118 + (h % 44),
    // Only used for books with no cover image: an old cloth or paper-label binding.
    style: (["classic", "label", "classic"] as const)[(h >>> 5) % 3]!,
    fallback: CLOTH[(h >>> 9) % CLOTH.length]!,
  };
}

export function luminance(hex: string): number {
  const n = Number.parseInt(hex.replace("#", ""), 16);
  return (0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255;
}

export function readableOn(hex: string): { ink: string; soft: string } {
  const n = Number.parseInt(hex.replace("#", ""), 16);
  const r = (n >> 16) & 255;
  const g = (n >> 8) & 255;
  const b = n & 255;
  const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return lum > 0.6
    ? { ink: "#2a1a14", soft: "rgba(42,26,20,0.65)" }
    : { ink: "#f6ecdc", soft: "rgba(246,236,220,0.7)" };
}

export function shade(hex: string, amt: number): string {
  const n = Number.parseInt(hex.replace("#", ""), 16);
  const f = (v: number) => Math.max(0, Math.min(255, Math.round(v + amt * 255)));
  const r = f((n >> 16) & 255);
  const g = f((n >> 8) & 255);
  const b = f(n & 255);
  return `#${((r << 16) | (g << 8) | b).toString(16).padStart(6, "0")}`;
}

const CACHE_KEY = "grimoire-spine-colors";
let memo: Record<string, string> | null = null;
function cache(): Record<string, string> {
  if (memo) return memo;
  try {
    memo = JSON.parse(localStorage.getItem(CACHE_KEY) ?? "{}") as Record<string, string>;
  } catch {
    memo = {};
  }
  return memo;
}
let saveTimer: ReturnType<typeof setTimeout> | undefined;
function remember(url: string, color: string) {
  cache()[url] = color;
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => localStorage.setItem(CACHE_KEY, JSON.stringify(cache())), 500);
}

function toHex(r: number, g: number, b: number) {
  return `#${[r, g, b]
    .map((v) =>
      Math.max(0, Math.min(255, Math.round(v)))
        .toString(16)
        .padStart(2, "0"),
    )
    .join("")}`;
}

function lum(r: number, g: number, b: number) {
  const f = (v: number) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
}
function contrast(a: readonly number[], b: readonly number[]) {
  const la = lum(a[0]!, a[1]!, a[2]!);
  const lb = lum(b[0]!, b[1]!, b[2]!);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

export type SpineColors = { base: string; accent: string; ink: string };

/**
 * Colors of this exact edition, read from its cover:
 *  - base: the dominant color of the cover's left edge (where a wraparound jacket runs onto the spine)
 *  - ink: the cover's own lettering color (the most common color that stands out from base)
 *  - accent: the most vivid color that differs from base
 */
function sampleCover(url: string): Promise<SpineColors | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      try {
        const W = 48;
        const H = 72;
        const c = document.createElement("canvas");
        c.width = W;
        c.height = H;
        const ctx = c.getContext("2d", { willReadFrequently: true })!;
        ctx.drawImage(img, 0, 0, W, H);
        const d = ctx.getImageData(0, 0, W, H).data;
        const q = (v: number) => Math.min(15, v >> 4);
        const keyOf = (r: number, g: number, b: number) => (q(r) << 8) | (q(g) << 4) | q(b);
        // Base: most common color in the left edge strip (robust to a stray letter or highlight).
        const edge = new Map<number, { n: number; r: number; g: number; b: number }>();
        for (let y = 0; y < H; y++)
          for (let x = 0; x < 4; x++) {
            const i = (y * W + x) * 4;
            const k = keyOf(d[i]!, d[i + 1]!, d[i + 2]!);
            const e = edge.get(k) ?? { n: 0, r: 0, g: 0, b: 0 };
            e.n++;
            e.r += d[i]!;
            e.g += d[i + 1]!;
            e.b += d[i + 2]!;
            edge.set(k, e);
          }
        const top = [...edge.values()].sort((a, b) => b.n - a.n)[0]!;
        const base = [top.r / top.n, top.g / top.n, top.b / top.n] as const;
        // Ink and accent from the whole cover.
        const all = new Map<number, { n: number; r: number; g: number; b: number }>();
        let best = -1;
        let acc: readonly [number, number, number] = [base[0], base[1], base[2]];
        for (let i = 0; i < d.length; i += 4) {
          const pr = d[i]!;
          const pg = d[i + 1]!;
          const pb = d[i + 2]!;
          const k = keyOf(pr, pg, pb);
          const e = all.get(k) ?? { n: 0, r: 0, g: 0, b: 0 };
          e.n++;
          e.r += pr;
          e.g += pg;
          e.b += pb;
          all.set(k, e);
          const max = Math.max(pr, pg, pb);
          const min = Math.min(pr, pg, pb);
          const sat = max ? (max - min) / max : 0;
          const dist = Math.abs(pr - base[0]) + Math.abs(pg - base[1]) + Math.abs(pb - base[2]);
          const score = sat * 1.4 + dist / 300 + (max > 60 ? 0.2 : 0);
          if (score > best) {
            best = score;
            acc = [pr, pg, pb];
          }
        }
        const total = W * H;
        let ink: readonly number[] | null = null;
        let inkScore = 0;
        for (const e of all.values()) {
          if (e.n < total * 0.004) continue;
          const col = [e.r / e.n, e.g / e.n, e.b / e.n];
          const cr = contrast(col, base);
          if (cr < 3) continue;
          const sc = Math.sqrt(e.n) * Math.min(cr, 9);
          if (sc > inkScore) {
            inkScore = sc;
            ink = col;
          }
        }
        const inkHex = ink
          ? toHex(ink[0]!, ink[1]!, ink[2]!)
          : lum(...base) > 0.35
            ? "#16120f"
            : "#f7f3ea";
        resolve({ base: toHex(...base), accent: toHex(...acc), ink: inkHex });
      } catch {
        resolve(null);
      }
    };
    img.onerror = () => resolve(null);
    img.src = url;
  });
}

function parseCached(v: string | undefined): SpineColors | null {
  if (!v) return null;
  const [base, accent, ink] = v.split("|");
  if (!base || !ink) return null; // older cache entries lack ink: resample
  return { base, accent: accent ?? shade(base, 0.25), ink };
}

export function useSpineColors(
  coverUrl: string | null,
  fallback: string,
): SpineColors & { sampled: boolean } {
  const [c, setC] = useState(() => {
    const hit = coverUrl ? parseCached(cache()[coverUrl]) : null;
    return hit
      ? { ...hit, sampled: true }
      : {
          base: fallback,
          accent: shade(fallback, luminance(fallback) > 0.5 ? -0.35 : 0.3),
          ink: luminance(fallback) > 0.58 ? "#16120f" : "#f7f3ea",
          sampled: false,
        };
  });
  useEffect(() => {
    if (!coverUrl || parseCached(cache()[coverUrl])) return;
    let live = true;
    sampleCover(coverUrl).then((res) => {
      if (!res) return;
      remember(coverUrl, `${res.base}|${res.accent}|${res.ink}`);
      if (live) setC({ ...res, sampled: true });
    });
    return () => {
      live = false;
    };
  }, [coverUrl]);
  return c;
}

export function useSpineColor(coverUrl: string | null, fallback: string): string {
  return useSpineColors(coverUrl, fallback).base;
}
