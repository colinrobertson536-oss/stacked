import { useMemo } from "react";

/** Deterministic twinkling stars (seeded so server and client render the same). */
export function Starfield({ count = 46 }: { count?: number }) {
  const stars = useMemo(() => {
    let seed = 7;
    const rnd = () => {
      seed = (seed * 9301 + 49297) % 233280;
      return seed / 233280;
    };
    return Array.from({ length: count }, (_, i) => ({
      id: i,
      left: rnd() * 100,
      top: rnd() * 100,
      size: 1 + rnd() * 2.2,
      delay: rnd() * 4,
      sparkle: rnd() > 0.88,
    }));
  }, [count]);
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
      {stars.map((s) =>
        s.sparkle ? (
          <span
            key={s.id}
            className="animate-twinkle absolute text-rose opacity-80"
            style={{
              left: `${s.left}%`,
              top: `${s.top}%`,
              fontSize: 10 + s.size * 3,
              animationDelay: `${s.delay}s`,
            }}
          >
            ✦
          </span>
        ) : (
          <span
            key={s.id}
            className="animate-twinkle absolute rounded-full bg-star"
            style={{
              left: `${s.left}%`,
              top: `${s.top}%`,
              width: s.size,
              height: s.size,
              animationDelay: `${s.delay}s`,
            }}
          />
        ),
      )}
    </div>
  );
}
