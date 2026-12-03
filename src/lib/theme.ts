import { useEffect, useState } from "react";

export const THEMES = [
  {
    key: "grimoire",
    name: "Midnight Grimoire",
    blurb: "Pink starlight & dark magic",
    swatch: ["#1d0f20", "#ff5fa8", "#9b5ad9"],
    dark: true,
    meta: "#1a0e1c",
  },
  {
    key: "rose-quartz",
    name: "Rose Quartz",
    blurb: "Soft pink daylight",
    swatch: ["#fbeef3", "#d63d84", "#b07ad6"],
    dark: false,
    meta: "#fbeef3",
  },
  {
    key: "forest",
    name: "Enchanted Forest",
    blurb: "Moss, fireflies & old oak",
    swatch: ["#0f2219", "#4cc983", "#a9b84a"],
    dark: true,
    meta: "#0f2219",
  },
  {
    key: "moonlit",
    name: "Moonlit Library",
    blurb: "Silver moon on midnight blue",
    swatch: ["#111832", "#9cb8f2", "#a57de0"],
    dark: true,
    meta: "#111832",
  },
  {
    key: "cafe",
    name: "Cozy Café",
    blurb: "Caramel, cream & candlelight",
    swatch: ["#2a1d14", "#e3a35a", "#b56b4c"],
    dark: true,
    meta: "#2a1d14",
  },
] as const;

export type ThemeKey = (typeof THEMES)[number]["key"];
export type ThemePrefs = { theme: ThemeKey; accent: string | null };

const KEY = "grimoire-theme";
const DEFAULT: ThemePrefs = { theme: "grimoire", accent: null };

export function loadTheme(): ThemePrefs {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const p = JSON.parse(raw) as Partial<ThemePrefs>;
      if (THEMES.some((t) => t.key === p.theme))
        return { theme: p.theme as ThemeKey, accent: p.accent ?? null };
    }
  } catch {
    /* ignore */
  }
  return DEFAULT;
}

export function applyTheme(p: ThemePrefs) {
  const t = THEMES.find((x) => x.key === p.theme) ?? THEMES[0];
  const root = document.documentElement;
  root.setAttribute("data-theme", t.key);
  root.classList.toggle("dark", t.dark);
  if (p.accent) {
    root.style.setProperty("--primary", p.accent);
    root.style.setProperty("--accent", `color-mix(in oklch, ${p.accent} 70%, ${t.swatch[2]})`);
  } else {
    root.style.removeProperty("--primary");
    root.style.removeProperty("--accent");
  }
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", t.meta);
}

export function useTheme() {
  const [prefs, setPrefs] = useState<ThemePrefs>(DEFAULT);
  useEffect(() => setPrefs(loadTheme()), []);
  const update = (patch: Partial<ThemePrefs>) => {
    setPrefs((prev) => {
      const next = { ...prev, ...patch };
      localStorage.setItem(KEY, JSON.stringify(next));
      applyTheme(next);
      return next;
    });
  };
  return { prefs, update };
}

/** Inline, render-blocking script so the saved theme paints on first frame. */
export const THEME_BOOT_SCRIPT = `(function(){try{var p=JSON.parse(localStorage.getItem(${JSON.stringify(KEY)})||"null");if(!p)return;var d=document.documentElement;var light=${JSON.stringify(
  THEMES.filter((t) => !t.dark).map((t) => t.key),
)};d.dataset.theme=p.theme;if(light.indexOf(p.theme)>-1)d.classList.remove("dark");if(p.accent)d.style.setProperty("--primary",p.accent);}catch(e){}})();`;
