import { memo, useEffect, useMemo, useState, type ReactElement } from "react";

/** Current theme key from <html data-theme>, kept in sync when she switches themes. */
export function useThemeKey(): string {
  const [key, setKey] = useState("grimoire");
  useEffect(() => {
    const root = document.documentElement;
    const read = () => setKey(root.getAttribute("data-theme") ?? "grimoire");
    read();
    const mo = new MutationObserver(read);
    mo.observe(root, { attributes: true, attributeFilter: ["data-theme"] });
    return () => mo.disconnect();
  }, []);
  return key;
}

function rng(seed: number) {
  let s = seed * 9301 + 49297;
  return () => {
    s = (s * 9301 + 49297) % 233280;
    return s / 233280;
  };
}

/** Smooth wavy path along the shelf edge. */
function wave(width: number, y: number, amp: number, step: number, r: () => number) {
  const pts: [number, number][] = [];
  for (let x = -10; x <= width + step; x += step) pts.push([x, y + (r() - 0.5) * amp]);
  let d = `M ${pts[0]![0]} ${pts[0]![1]}`;
  for (let i = 1; i < pts.length; i++) {
    const [px, py] = pts[i - 1]!;
    const [x, yy] = pts[i]!;
    d += ` Q ${px + step / 2} ${py + (r() - 0.5) * amp * 1.6} ${(px + x) / 2} ${(py + yy) / 2}`;
  }
  return { d, pts };
}

function Blossom({
  x,
  y,
  s,
  petal,
  core,
  glow,
}: {
  x: number;
  y: number;
  s: number;
  petal: string;
  core: string;
  glow?: boolean;
}) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      {glow && <circle r="6.5" fill={petal} opacity="0.2" />}
      {[0, 72, 144, 216, 288].map((a) => (
        <ellipse
          key={a}
          cx="0"
          cy="-3.2"
          rx="2.4"
          ry="3.4"
          fill={petal}
          transform={`rotate(${a})`}
        />
      ))}
      <circle r="1.3" fill={core} />
    </g>
  );
}

function Leaf({ x, y, a, s, c }: { x: number; y: number; a: number; s: number; c: string }) {
  return (
    <path
      d="M0 0 C 3 -4, 9 -4, 12 0 C 9 4, 3 4, 0 0 Z"
      fill={c}
      transform={`translate(${x} ${y}) rotate(${a}) scale(${s})`}
    />
  );
}

/**
 * A themed garland draped along one shelf board: cherry blossoms (pink themes), vines (forest),
 * starlight strings (moonlit) or warm bulbs (café). Purely decorative; ignores pointer input.
 */
const artCache = new Map<string, { H: number; el: ReactElement }>();

function GarlandImpl({ theme, width, row }: { theme: string; width: number; row: number }) {
  const art = useMemo(() => {
    const cacheKey = `${theme}|${width}|${row}`;
    const hit = artCache.get(cacheKey);
    if (hit) return hit;
    const made = draw();
    if (artCache.size > 200) artCache.clear();
    artCache.set(cacheKey, made);
    return made;
    function draw() {
      const r = rng(row * 131 + width);
      const H = 70; // drawing height; y=14 is the board's top edge
      const edge = 14;
      if (theme === "grimoire" || theme === "rose-quartz") {
        const night = theme === "grimoire";
        const branch = wave(width, edge - 1, 6, 34, r);
        const petal = night ? "#ff9fcb" : "#ffc2d6";
        const petal2 = night ? "#f472b6" : "#ff9ebd";
        const core = night ? "#fff0a8" : "#e8a33d";
        const flowers: ReactElement[] = [];
        const twigs: ReactElement[] = [];
        branch.pts.forEach(([x, y], i) => {
          const n = 1 + Math.floor(r() * 3);
          for (let k = 0; k < n; k++)
            flowers.push(
              <Blossom
                key={`f${i}-${k}`}
                x={x + (r() - 0.5) * 22}
                y={y + (r() - 0.6) * 10}
                s={1.05 + r() * 0.7}
                petal={r() > 0.4 ? petal : petal2}
                core={core}
                glow={night}
              />,
            );
          if (r() > 0.55) {
            const len = 10 + r() * 22;
            const tx = x + (r() - 0.5) * 10;
            twigs.push(
              <path
                key={`t${i}`}
                d={`M ${x} ${y} Q ${tx + 4} ${y + len / 2} ${tx} ${y + len}`}
                stroke={night ? "#2a1620" : "#5b3a2c"}
                strokeWidth="1.2"
                fill="none"
              />,
            );
            flowers.push(
              <Blossom
                key={`h${i}`}
                x={tx}
                y={y + len}
                s={0.95 + r() * 0.5}
                petal={petal}
                core={core}
                glow={night}
              />,
            );
          }
        });
        const fallen = Array.from({ length: Math.round(width / 90) }, (_, i) => (
          <ellipse
            key={`p${i}`}
            cx={r() * width}
            cy={edge + 22 + r() * 36}
            rx="2.2"
            ry="1.3"
            fill={petal}
            opacity={0.55 + r() * 0.35}
            transform={`rotate(${r() * 180})`}
          />
        ));
        return {
          H,
          el: (
            <>
              {fallen}
              <path
                d={branch.d}
                stroke={night ? "#2a1620" : "#5b3a2c"}
                strokeWidth="3"
                fill="none"
                strokeLinecap="round"
              />
              {twigs}
              {flowers}
            </>
          ),
        };
      }
      if (theme === "forest") {
        const vine = wave(width, edge, 7, 30, r);
        const leaves: ReactElement[] = [];
        const greens = ["#2f7d46", "#3f9a55", "#5bb36a", "#24613a"];
        vine.pts.forEach(([x, y], i) => {
          for (let k = 0; k < 3; k++)
            leaves.push(
              <Leaf
                key={`l${i}-${k}`}
                x={x + (r() - 0.5) * 26}
                y={y + (r() - 0.5) * 6}
                a={r() * 360}
                s={0.7 + r() * 0.6}
                c={greens[Math.floor(r() * 4)]!}
              />,
            );
          if (r() > 0.5) {
            const len = 18 + r() * 40;
            const tx = x + (r() - 0.5) * 14;
            leaves.push(
              <path
                key={`d${i}`}
                d={`M ${x} ${y} C ${x + 8} ${y + len * 0.3}, ${tx - 8} ${y + len * 0.6}, ${tx} ${y + len}`}
                stroke="#2e6b3c"
                strokeWidth="1.4"
                fill="none"
              />,
              <Leaf
                key={`dl${i}`}
                x={tx}
                y={y + len * 0.55}
                a={70 + r() * 40}
                s={0.6}
                c={greens[1]!}
              />,
              <Leaf key={`dl2${i}`} x={tx} y={y + len} a={80 + r() * 30} s={0.7} c={greens[2]!} />,
            );
          }
        });
        const moss = Array.from({ length: Math.round(width / 14) }, (_, i) => (
          <circle
            key={`m${i}`}
            cx={r() * width}
            cy={edge - 1 + r() * 3}
            r={1.5 + r() * 2.5}
            fill={greens[Math.floor(r() * 4)]!}
            opacity={0.85}
          />
        ));
        return {
          H,
          el: (
            <>
              {moss}
              <path
                d={vine.d}
                stroke="#285c35"
                strokeWidth="2.6"
                fill="none"
                strokeLinecap="round"
              />
              {leaves}
            </>
          ),
        };
      }
      // String lights: catenary swags between pins.
      const warm = theme === "cafe";
      const span = 120;
      const swags: ReactElement[] = [];
      const bulbs: ReactElement[] = [];
      for (let x0 = -20, i = 0; x0 < width + 20; x0 += span, i++) {
        const x1 = x0 + span;
        const dip = 16 + r() * 10;
        swags.push(
          <path
            key={`s${i}`}
            d={`M ${x0} ${edge + 2} Q ${(x0 + x1) / 2} ${edge + 2 + dip * 2} ${x1} ${edge + 2}`}
            stroke={warm ? "#3a2a1c" : "#9aa6c8"}
            strokeWidth="1"
            fill="none"
            opacity="0.8"
          />,
        );
        for (let t = 0.12; t < 1; t += 0.19) {
          const bx = x0 + (x1 - x0) * t;
          const by = edge + 2 + 2 * dip * 2 * t * (1 - t);
          bulbs.push(
            warm ? (
              <g key={`b${i}-${t}`}>
                <circle cx={bx} cy={by + 4} r="6" fill="#ffd27a" opacity="0.25" />
                <ellipse cx={bx} cy={by + 4} rx="2.6" ry="3.4" fill="#ffd27a" />
              </g>
            ) : (
              <g key={`b${i}-${t}`} transform={`translate(${bx} ${by + 4})`}>
                <circle r="6" fill="#e6efff" opacity="0.22" />
                <path
                  d="M0 -4 L1.1 -1.1 L4 0 L1.1 1.1 L0 4 L-1.1 1.1 L-4 0 L-1.1 -1.1 Z"
                  fill="#e6efff"
                />
              </g>
            ),
          );
        }
      }
      return {
        H,
        el: (
          <>
            {swags}
            {bulbs}
          </>
        ),
      };
    }
  }, [theme, width, row]);

  return (
    <svg
      aria-hidden
      className="pointer-events-none absolute left-0 z-10 overflow-visible"
      style={{ bottom: -(art.H - 30), height: art.H, width }}
      width={width}
      height={art.H}
    >
      {art.el}
    </svg>
  );
}

export const ShelfGarland = memo(GarlandImpl);
