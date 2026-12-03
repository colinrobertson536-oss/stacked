import { Check } from "lucide-react";
import { THEMES, useTheme } from "@/lib/theme";

const ACCENTS = ["#ff5fa8", "#ff8a65", "#ffd166", "#4cc983", "#5ab0ff", "#a57de0", "#e05a7a"];

export function ThemePicker() {
  const { prefs, update } = useTheme();
  return (
    <section className="tarot space-y-3 p-4">
      <h2 className="font-display text-xs uppercase tracking-[0.25em] text-gold">Theme</h2>
      <div className="grid grid-cols-1 gap-2">
        {THEMES.map((t) => {
          const active = prefs.theme === t.key;
          return (
            <button
              key={t.key}
              type="button"
              onClick={() => update({ theme: t.key })}
              aria-pressed={active}
              className={`flex items-center gap-3 rounded-xl border p-2.5 text-left transition ${active ? "border-primary glow" : "border-border"}`}
            >
              <span
                className="flex h-10 w-14 shrink-0 overflow-hidden rounded-lg border border-border"
                aria-hidden
              >
                <span className="flex-[2]" style={{ background: t.swatch[0] }} />
                <span className="flex-1" style={{ background: t.swatch[1] }} />
                <span className="flex-1" style={{ background: t.swatch[2] }} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="font-display block text-sm">{t.name}</span>
                <span className="font-serif block text-sm italic text-muted-foreground">
                  {t.blurb}
                </span>
              </span>
              {active && <Check className="size-4 text-primary" />}
            </button>
          );
        })}
      </div>
      <div>
        <p className="mb-2 text-sm text-muted-foreground">Accent color</p>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => update({ accent: null })}
            className={`rounded-full border px-3 py-1 text-xs ${prefs.accent === null ? "bg-magic border-transparent text-primary-foreground" : "text-muted-foreground"}`}
          >
            Theme default
          </button>
          {ACCENTS.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => update({ accent: c })}
              aria-label={`Accent ${c}`}
              aria-pressed={prefs.accent === c}
              className={`size-8 rounded-full border-2 ${prefs.accent === c ? "border-foreground" : "border-transparent"}`}
              style={{ background: c }}
            />
          ))}
          <label
            className="relative size-8 cursor-pointer overflow-hidden rounded-full border border-border bg-[conic-gradient(red,yellow,lime,cyan,blue,magenta,red)]"
            aria-label="Pick any accent color"
          >
            <input
              type="color"
              value={prefs.accent ?? "#ff5fa8"}
              onChange={(e) => update({ accent: e.target.value })}
              className="absolute inset-0 opacity-0"
            />
          </label>
        </div>
      </div>
    </section>
  );
}
