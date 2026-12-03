import { useState, type ReactNode } from "react";

/** Illustrated shelf props. Each is drawn in a 40×56 box and stands on its bottom edge. */
export const PROPS = [
  { kind: "candle", label: "Candle" },
  { kind: "crystal", label: "Crystal ball" },
  { kind: "gem", label: "Crystals" },
  { kind: "potion", label: "Potion" },
  { kind: "cat", label: "Cat figurine" },
  { kind: "plant", label: "Potted plant" },
  { kind: "moon", label: "Moon lamp" },
  { kind: "hourglass", label: "Hourglass" },
  { kind: "vase", label: "Rose vase" },
  { kind: "frame", label: "Picture frame" },
  { kind: "globe", label: "Globe" },
  { kind: "lantern", label: "Lantern" },
] as const;

/** Older saved decoration kinds map onto the closest prop. */
const ALIAS: Record<string, string> = {
  rose: "vase",
  mushroom: "plant",
  cactus: "plant",
  owl: "cat",
  teddy: "cat",
  dragon: "cat",
  wand: "gem",
  shell: "gem",
  skull: "gem",
  mirror: "frame",
  teacup: "vase",
  butterfly: "frame",
};

const BRASS = (
  <linearGradient id="p-brass" x1="0" x2="1">
    <stop offset="0" stopColor="#6e5320" />
    <stop offset=".35" stopColor="#f1d68a" />
    <stop offset=".6" stopColor="#c59b45" />
    <stop offset="1" stopColor="#5d4418" />
  </linearGradient>
);

const ART: Record<string, ReactNode> = {
  candle: (
    <>
      <defs>
        {BRASS}
        <linearGradient id="p-wax" x1="0" x2="1">
          <stop offset="0" stopColor="#c9b79a" />
          <stop offset=".4" stopColor="#fff8ea" />
          <stop offset="1" stopColor="#b9a583" />
        </linearGradient>
        <radialGradient id="p-glow">
          <stop offset="0" stopColor="#ffd98a" stopOpacity=".75" />
          <stop offset="1" stopColor="#ffb14a" stopOpacity="0" />
        </radialGradient>
      </defs>
      <circle cx="20" cy="14" r="13" fill="url(#p-glow)" />
      <ellipse cx="20" cy="53" rx="13" ry="3" fill="url(#p-brass)" />
      <rect x="15" y="47" width="10" height="6" rx="1" fill="url(#p-brass)" />
      <rect x="13" y="22" width="14" height="26" rx="2" fill="url(#p-wax)" />
      <path d="M13 26q3 4 2 9M27 25q-2 5-1 8" stroke="#e7d9bd" strokeWidth="1.2" fill="none" />
      <path d="M20 22v-4" stroke="#3a2a1a" strokeWidth="1" />
      <path d="M20 5c4 5 4 9 0 13c-4-4-4-8 0-13z" fill="#ffb53d" />
      <path d="M20 10c2 3 2 5 0 7c-2-2-2-4 0-7z" fill="#fff3c2" />
    </>
  ),
  crystal: (
    <>
      <defs>
        {BRASS}
        <radialGradient id="p-orb" cx=".35" cy=".3" r=".8">
          <stop offset="0" stopColor="#fff" />
          <stop offset=".25" stopColor="#f6b6dd" />
          <stop offset=".65" stopColor="#9a55c9" />
          <stop offset="1" stopColor="#3a1a5e" />
        </radialGradient>
      </defs>
      <path d="M9 55h22l-3-8H12z" fill="url(#p-brass)" />
      <ellipse cx="20" cy="46" rx="9" ry="2.5" fill="#5d4418" />
      <circle cx="20" cy="29" r="16" fill="url(#p-orb)" />
      <path d="M11 36q9 8 19-2" stroke="#fff" strokeOpacity=".25" strokeWidth="2" fill="none" />
      <ellipse
        cx="14"
        cy="21"
        rx="4"
        ry="2.5"
        fill="#fff"
        opacity=".7"
        transform="rotate(-35 14 21)"
      />
    </>
  ),
  gem: (
    <>
      <defs>
        <linearGradient id="p-gem" x1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#fbd0ee" />
          <stop offset=".5" stopColor="#c56fd0" />
          <stop offset="1" stopColor="#5a2a8a" />
        </linearGradient>
      </defs>
      <path d="M6 55l3-22l5-6l4 7l1 21z" fill="url(#p-gem)" />
      <path d="M15 55l2-38l5-9l5 10l1 37z" fill="url(#p-gem)" />
      <path d="M26 55l1-18l4-5l4 6l-1 17z" fill="url(#p-gem)" />
      <path d="M22 8v47M14 27v28M31 32v23" stroke="#fff" strokeOpacity=".4" />
      <path d="M17 17l5-9v47h-7z" fill="#fff" opacity=".18" />
      <ellipse cx="20" cy="55" rx="16" ry="1.5" fill="#2a1840" opacity=".6" />
    </>
  ),
  potion: (
    <>
      <defs>
        <radialGradient id="p-liq" cx=".4" cy=".35">
          <stop offset="0" stopColor="#ffc3e6" />
          <stop offset=".6" stopColor="#e3479a" />
          <stop offset="1" stopColor="#7c1b57" />
        </radialGradient>
      </defs>
      <rect x="16" y="6" width="8" height="6" rx="1.5" fill="#a9794a" />
      <path
        d="M16 12h8v9c7 3 11 9 11 17a15 15 0 0 1-30 0c0-8 4-14 11-17z"
        fill="#dff3f6"
        fillOpacity=".3"
        stroke="#eafcff"
        strokeOpacity=".7"
      />
      <path d="M6.5 36h27a13.5 13.500 0 0 1-27 0z" fill="url(#p-liq)" />
      <ellipse cx="20" cy="36" rx="13.500" ry="2.500" fill="#ff9fd2" />
      <circle cx="15" cy="43" r="1.500" fill="#fff" opacity=".6" />
      <circle cx="24" cy="46" r="1" fill="#fff" opacity=".6" />
      <path
        d="M10 30q2-6 7-8"
        stroke="#fff"
        strokeOpacity=".7"
        strokeWidth="1.500"
        fill="none"
        strokeLinecap="round"
      />
    </>
  ),
  cat: (
    <>
      <defs>
        <linearGradient id="p-cat" x1="0" x2="1">
          <stop offset="0" stopColor="#3b3640" />
          <stop offset=".45" stopColor="#17141a" />
          <stop offset="1" stopColor="#050406" />
        </linearGradient>
      </defs>
      <path
        d="M30 55c7-1 8-9 4-13"
        stroke="#17141a"
        strokeWidth="3.500"
        fill="none"
        strokeLinecap="round"
      />
      <path
        d="M10 55c-3-12 0-22 5-27c-3-4-3-9-2-14l5 5c2-1 5-1 7 0l5-5c1 5 1 10-2 14c5 5 8 15 5 27z"
        fill="url(#p-cat)"
      />
      <path
        d="M13 30q-3 10-1 22"
        stroke="#6a6470"
        strokeWidth="1.500"
        fill="none"
        strokeLinecap="round"
        opacity=".7"
      />
      <ellipse cx="17.500" cy="22" rx="1.600" ry="2" fill="#f0c95a" />
      <ellipse cx="25" cy="22" rx="1.600" ry="2" fill="#f0c95a" />
      <path d="M20 25.500l1.200 1.200l1.200-1.200z" fill="#d98aa6" />
      <path d="M15 33h12" stroke="#d8b86a" strokeWidth="1.500" />
      <circle cx="21" cy="35" r="1.500" fill="#d8b86a" />
    </>
  ),
  plant: (
    <>
      <defs>
        <linearGradient id="p-pot" x1="0" x2="1">
          <stop offset="0" stopColor="#8a4326" />
          <stop offset=".4" stopColor="#d98556" />
          <stop offset="1" stopColor="#7a3a20" />
        </linearGradient>
        <linearGradient id="p-leaf" x1="0" y1="1" x2="1" y2="0">
          <stop offset="0" stopColor="#1f5a35" />
          <stop offset="1" stopColor="#6fc47d" />
        </linearGradient>
      </defs>
      <path
        d="M20 38C10 34 5 26 6 15c8 3 13 11 14 23zM20 38c8-5 13-13 13-24c-8 4-13 12-13 24zM20 38C16 26 17 14 21 4c4 10 4 23-1 34zM20 38C12 38 6 35 3 30c7-1 13 2 17 8zM20 38c8 0 14-3 17-8c-7-1-13 2-17 8z"
        fill="url(#p-leaf)"
      />
      <path
        d="M20 38C17 28 18 16 21 6M20 38C13 33 9 25 7 17M20 38c6-6 10-13 12-21"
        stroke="#bfe9c0"
        strokeOpacity=".5"
        strokeWidth=".7"
        fill="none"
      />
      <path d="M9 38h22l-3 17H12z" fill="url(#p-pot)" />
      <rect x="7.500" y="36" width="25" height="5" rx="1.500" fill="url(#p-pot)" />
      <rect x="7.500" y="40" width="25" height="1.200" fill="#000" opacity=".25" />
    </>
  ),
  moon: (
    <>
      <defs>
        {BRASS}
        <radialGradient id="p-moon" cx=".35" cy=".35">
          <stop offset="0" stopColor="#fffdf2" />
          <stop offset=".7" stopColor="#f3dfa2" />
          <stop offset="1" stopColor="#c7a55a" />
        </radialGradient>
        <radialGradient id="p-mglow">
          <stop offset="0" stopColor="#ffeeb0" stopOpacity=".55" />
          <stop offset="1" stopColor="#ffeeb0" stopOpacity="0" />
        </radialGradient>
      </defs>
      <circle cx="20" cy="24" r="20" fill="url(#p-mglow)" />
      <path d="M27 6a19 19 0 1 0 8 32a15 15 0 1 1-8-32z" fill="url(#p-moon)" />
      <circle cx="13" cy="22" r="2" fill="#c7a55a" opacity=".4" />
      <circle cx="17" cy="32" r="1.300" fill="#c7a55a" opacity=".4" />
      <rect x="18.500" y="43" width="3" height="8" fill="url(#p-brass)" />
      <ellipse cx="20" cy="53" rx="10" ry="2.500" fill="url(#p-brass)" />
    </>
  ),
  hourglass: (
    <>
      <defs>
        <linearGradient id="p-wood" x1="0" x2="1">
          <stop offset="0" stopColor="#4a2a14" />
          <stop offset=".5" stopColor="#9a6234" />
          <stop offset="1" stopColor="#40230f" />
        </linearGradient>
      </defs>
      <rect x="7" y="5" width="26" height="5" rx="1.500" fill="url(#p-wood)" />
      <rect x="7" y="50" width="26" height="5" rx="1.500" fill="url(#p-wood)" />
      <rect x="9" y="10" width="2" height="40" fill="url(#p-wood)" />
      <rect x="29" y="10" width="2" height="40" fill="url(#p-wood)" />
      <path
        d="M12 10h16c0 10-6 16-7 20c1 4 7 10 7 20H12c0-10 6-16 7-20c-1-4-7-10-7-20z"
        fill="#e8f6fa"
        fillOpacity=".28"
        stroke="#f3fdff"
        strokeOpacity=".7"
      />
      <path d="M14.500 17h11c-1 5-4.500 9-5.500 12c-1-3-4.500-7-5.500-12z" fill="#f2a9cf" />
      <path d="M12.500 50c0-6 4-10 7.500-13c3.500 3 7.500 7 7.500 13z" fill="#f2a9cf" />
      <path d="M20 29v9" stroke="#f2a9cf" strokeWidth="1" />
      <path d="M14 13q0 8 4 13" stroke="#fff" strokeOpacity=".6" fill="none" />
    </>
  ),
  vase: (
    <>
      <defs>
        <linearGradient id="p-cer" x1="0" x2="1">
          <stop offset="0" stopColor="#8f9bb0" />
          <stop offset=".35" stopColor="#f6f8fb" />
          <stop offset="1" stopColor="#77839a" />
        </linearGradient>
        <radialGradient id="p-rose" cx=".4" cy=".35">
          <stop offset="0" stopColor="#ff9db6" />
          <stop offset="1" stopColor="#a3123f" />
        </radialGradient>
      </defs>
      <path d="M20 30c-1-8 0-14 1-18" stroke="#2f6b3c" strokeWidth="1.800" fill="none" />
      <path d="M20 22c-5-1-8-4-9-8c5 0 8 3 9 8z" fill="#3f8a4d" />
      <circle cx="21" cy="9" r="7.500" fill="url(#p-rose)" />
      <path
        d="M21 9c-3-3 0-6 3-4c3 2 2 6-2 7c-5 1-7-4-4-8"
        stroke="#7a0c2e"
        strokeWidth=".9"
        fill="none"
      />
      <path
        d="M16 28h8v4c6 3 9 8 9 13c0 6-4 10-13 10S7 51 7 45c0-5 3-10 9-13z"
        fill="url(#p-cer)"
      />
      <rect x="14.500" y="26" width="11" height="3" rx="1.500" fill="url(#p-cer)" />
      <path d="M9 44q11 5 22 0" stroke="#5a78b8" strokeWidth="1.500" fill="none" opacity=".7" />
    </>
  ),
  frame: (
    <>
      <defs>
        {BRASS}
        <linearGradient id="p-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#2a2350" />
          <stop offset=".6" stopColor="#c8679a" />
          <stop offset="1" stopColor="#f6b98a" />
        </linearGradient>
      </defs>
      <path d="M30 55l5-30" stroke="#5d4418" strokeWidth="2.500" strokeLinecap="round" />
      <rect x="3" y="12" width="30" height="43" rx="2" fill="url(#p-brass)" />
      <rect x="6.500" y="15.500" width="23" height="36" fill="#f7f1e3" />
      <rect x="8.500" y="17.500" width="19" height="32" fill="url(#p-sky)" />
      <circle cx="22" cy="26" r="3" fill="#fff3c8" />
      <path d="M8.500 43l6-8l5 6l4-4l4 5v7.500h-19z" fill="#1d1730" />
      <path d="M4 13h28" stroke="#fff" strokeOpacity=".5" />
    </>
  ),
  globe: (
    <>
      <defs>
        {BRASS}
        <radialGradient id="p-sea" cx=".35" cy=".3">
          <stop offset="0" stopColor="#bfe6f5" />
          <stop offset=".6" stopColor="#3f7fb5" />
          <stop offset="1" stopColor="#173a63" />
        </radialGradient>
      </defs>
      <path d="M33 10a17 17 0 0 1-9 29" stroke="url(#p-brass)" strokeWidth="2.200" fill="none" />
      <circle cx="19" cy="22" r="14.500" fill="url(#p-sea)" />
      <path
        d="M10 15c4-3 8-2 9 1c1 4-4 4-4 8c0 3-4 2-6-1c-2-3-1-6 1-8zM22 24c4-1 8 1 8 5c-1 3-4 5-6 4c-2-2-4-6-2-9zM23 10c3 0 5 2 6 4c-3 1-6 0-6-4z"
        fill="#7fbf7a"
        opacity=".9"
      />
      <ellipse
        cx="13"
        cy="14"
        rx="4"
        ry="2.500"
        fill="#fff"
        opacity=".5"
        transform="rotate(-35 13 14)"
      />
      <rect x="17.500" y="38" width="3" height="11" fill="url(#p-brass)" />
      <ellipse cx="19" cy="52" rx="11" ry="3" fill="url(#p-brass)" />
    </>
  ),
  lantern: (
    <>
      <defs>
        <linearGradient id="p-iron" x1="0" x2="1">
          <stop offset="0" stopColor="#15151a" />
          <stop offset=".45" stopColor="#5a5a66" />
          <stop offset="1" stopColor="#0c0c10" />
        </linearGradient>
        <radialGradient id="p-lamp">
          <stop offset="0" stopColor="#fff6cf" />
          <stop offset=".5" stopColor="#ffc35a" />
          <stop offset="1" stopColor="#c2671a" />
        </radialGradient>
        <radialGradient id="p-lglow">
          <stop offset="0" stopColor="#ffcf7a" stopOpacity=".6" />
          <stop offset="1" stopColor="#ffcf7a" stopOpacity="0" />
        </radialGradient>
      </defs>
      <circle cx="20" cy="33" r="20" fill="url(#p-lglow)" />
      <path d="M14 8a6 6 0 0 1 12 0" stroke="url(#p-iron)" strokeWidth="2" fill="none" />
      <path d="M10 17l10-8l10 8z" fill="url(#p-iron)" />
      <rect x="10" y="17" width="20" height="32" fill="url(#p-lamp)" />
      <path d="M20 40c3-4 3-8 0-12c-3 4-3 8 0 12z" fill="#fff8dc" />
      <path d="M10 17v32M30 17v32M20 17v32M10 33h20" stroke="url(#p-iron)" strokeWidth="2" />
      <rect x="8" y="48" width="24" height="7" rx="1.500" fill="url(#p-iron)" />
    </>
  ),
};

/** Width ÷ height of each photo prop, so the shelf can reserve the right space. */
const RATIO: Record<string, number> = {
  candle: 0.654,
  crystal: 0.434,
  gem: 0.667,
  potion: 0.7,
  cat: 0.411,
  plant: 0.773,
  moon: 0.627,
  hourglass: 0.512,
  vase: 0.379,
  frame: 0.832,
  globe: 0.563,
  lantern: 0.427,
};
export function propRatio(kind: string): number {
  return RATIO[ALIAS[kind] ?? kind] ?? 0.6;
}

export function propLabel(kind: string): string {
  const k = ALIAS[kind] ?? kind;
  return PROPS.find((p) => p.kind === k)?.label ?? "Decoration";
}

/** Photo prop (public/props/<kind>.png, transparent cut-out); falls back to the drawn version. */
/**
 * Light sources and where their flame/bulb sits in the image (fractions of width/height),
 * the glow color, and how it moves: "flame" flickers, "breathe" swells slowly.
 */
const LIGHTS: Record<
  string,
  { x: number; y: number; color: string; motion: "flame" | "breathe"; reach: number }
> = {
  candle: { x: 0.5, y: 0.1, color: "255, 190, 110", motion: "flame", reach: 2.6 },
  lantern: { x: 0.5, y: 0.6, color: "255, 186, 100", motion: "flame", reach: 2.8 },
  moon: { x: 0.45, y: 0.38, color: "255, 226, 160", motion: "breathe", reach: 3 },
  crystal: { x: 0.5, y: 0.3, color: "230, 150, 255", motion: "breathe", reach: 1.8 },
};

export function isLightProp(kind: string): boolean {
  return !!LIGHTS[ALIAS[kind] ?? kind];
}

/** Glow cast onto the wall and shelf around a lamp, candle or moon light. */
function Glow({ kind, height, width }: { kind: string; height: number; width: number }) {
  const l = LIGHTS[kind];
  if (!l) return null;
  const size = height * l.reach;
  const seed = (kind.length * 37) % 10;
  return (
    <>
      {/* wide ambient light on the wall */}
      <span
        aria-hidden
        className={
          l.motion === "flame"
            ? "animate-[flame-glow_2.8s_ease-in-out_infinite]"
            : "animate-[breathe-glow_5s_ease-in-out_infinite]"
        }
        style={{
          position: "absolute",
          left: width * l.x - size / 2,
          top: height * l.y - size / 2,
          width: size,
          height: size,
          borderRadius: "50%",
          background: `radial-gradient(circle, rgba(${l.color}, .5) 0%, rgba(${l.color}, .22) 30%, rgba(${l.color}, .07) 52%, rgba(${l.color}, 0) 70%)`,
          pointerEvents: "none",
          animationDelay: `${-seed * 0.31}s`,
        }}
      />
      {/* bright core right at the flame */}
      <span
        aria-hidden
        className={
          l.motion === "flame"
            ? "animate-[flame-core_0.9s_ease-in-out_infinite_alternate]"
            : "animate-[breathe-glow_5s_ease-in-out_infinite]"
        }
        style={{
          position: "absolute",
          left: width * l.x - height * 0.22,
          top: height * l.y - height * 0.22,
          width: height * 0.44,
          height: height * 0.44,
          borderRadius: "50%",
          background: `radial-gradient(circle, rgba(255, 245, 220, .85) 0%, rgba(${l.color}, .45) 38%, rgba(${l.color}, 0) 70%)`,
          pointerEvents: "none",
          animationDelay: `${-seed * 0.17}s`,
        }}
      />
    </>
  );
}

/** Photo prop (public/props/<kind>.png, transparent cut-out); falls back to the drawn version. Lights glow. */
export function Prop({ kind, height = 52 }: { kind: string; height?: number }) {
  const k = ALIAS[kind] ?? kind;
  const [failed, setFailed] = useState(false);
  const width = Math.round(height * propRatio(kind));
  const photo = !failed && PROPS.some((p) => p.kind === k);
  const art = photo ? (
    <img
      src={`/props/${k}.png`}
      alt={propLabel(kind)}
      height={height}
      loading="lazy"
      draggable={false}
      onError={() => setFailed(true)}
      className="relative block w-auto max-w-none select-none"
      style={{ height }}
    />
  ) : (
    <svg
      viewBox="0 0 40 56"
      height={height}
      width={(height * 40) / 56}
      role="img"
      aria-label={propLabel(kind)}
      className="relative block overflow-visible"
    >
      {ART[k] ?? ART["gem"]}
    </svg>
  );
  if (!LIGHTS[k]) return art;
  return (
    <span className="relative block" style={{ height }}>
      <Glow kind={k} height={height} width={photo ? width : (height * 40) / 56} />
      {art}
    </span>
  );
}
