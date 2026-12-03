import { cn } from "@/lib/utils";

/** 5 moons; tap the left half for a half moon. Full = 🌕, half = 🌗, empty = 🌑 */
export function MoonRating({
  value,
  onChange,
  size = "md",
}: {
  value: number | null;
  onChange?: (v: number | null) => void;
  size?: "sm" | "md" | "lg";
}) {
  const v = value ?? 0;
  const text = size === "sm" ? "text-sm" : size === "lg" ? "text-3xl" : "text-xl";
  return (
    <div className={cn("flex items-center gap-0.5", text)} aria-label={`Rating ${v} of 5`}>
      {[1, 2, 3, 4, 5].map((i) => {
        const glyph = v >= i ? "🌕" : v >= i - 0.5 ? "🌗" : "🌑";
        return (
          <span
            key={i}
            className={cn("relative inline-block leading-none", v < i - 0.5 && "opacity-40")}
          >
            {glyph}
            {onChange && (
              <>
                <button
                  type="button"
                  aria-label={`${i - 0.5} moons`}
                  className="absolute inset-y-0 left-0 w-1/2"
                  onClick={() => onChange(v === i - 0.5 ? null : i - 0.5)}
                />
                <button
                  type="button"
                  aria-label={`${i} moons`}
                  className="absolute inset-y-0 right-0 w-1/2"
                  onClick={() => onChange(v === i ? null : i)}
                />
              </>
            )}
          </span>
        );
      })}
    </div>
  );
}
