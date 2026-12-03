/** Draws a themed 1080×1350 share image for recaps (Instagram/Stories friendly). */
export type RecapCard = {
  kicker: string; // e.g. "NOVEMBER 2026" / "2026 IN REVIEW"
  headline: string; // e.g. "8 books"
  lines: { label: string; value: string }[];
  covers: string[];
  footer?: string;
};

function themeColors() {
  const cs = getComputedStyle(document.documentElement);
  const v = (n: string, f: string) => cs.getPropertyValue(n).trim() || f;
  return {
    bg: v("--background", "#1d0f20"),
    card: v("--card", "#2a1430"),
    fg: v("--foreground", "#fbe6f0"),
    muted: v("--muted-foreground", "#c9a6bb"),
    primary: v("--primary", "#ff5fa8"),
    accent: v("--accent", "#9b5ad9"),
    gold: v("--gold", "#e8c882"),
  };
}

function loadImg(src: string): Promise<HTMLImageElement | null> {
  return new Promise((res) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => res(img);
    img.onerror = () => res(null);
    img.src = src;
    setTimeout(() => res(null), 4000);
  });
}

export async function drawRecap(card: RecapCard): Promise<Blob> {
  await document.fonts.ready;
  const W = 1080;
  const H = 1350;
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const ctx = c.getContext("2d")!;
  const t = themeColors();

  ctx.fillStyle = t.bg;
  ctx.fillRect(0, 0, W, H);
  const glow = ctx.createRadialGradient(W / 2, 0, 40, W / 2, 200, 900);
  glow.addColorStop(0, t.accent);
  glow.addColorStop(1, "transparent");
  ctx.globalAlpha = 0.35;
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, H);
  ctx.globalAlpha = 1;
  for (let i = 0; i < 80; i++) {
    ctx.globalAlpha = Math.random() * 0.6;
    ctx.fillStyle = t.fg;
    ctx.beginPath();
    ctx.arc(Math.random() * W, Math.random() * H, Math.random() * 2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.strokeStyle = t.gold;
  ctx.lineWidth = 3;
  ctx.strokeRect(56, 56, W - 112, H - 112);

  ctx.textAlign = "center";
  ctx.fillStyle = t.gold;
  ctx.font = "36px Cinzel, serif";
  ctx.fillText(card.kicker, W / 2, 170);
  ctx.fillStyle = t.primary;
  ctx.font = "bold 120px Cinzel, serif";
  ctx.fillText(card.headline, W / 2, 310);

  // Cover fan
  const imgs = (await Promise.all(card.covers.slice(0, 5).map(loadImg))).filter(
    (x): x is HTMLImageElement => !!x,
  );
  const cw = 170;
  const ch = 255;
  imgs.forEach((img, i) => {
    const n = imgs.length;
    const x = W / 2 + (i - (n - 1) / 2) * (cw * 0.78);
    ctx.save();
    ctx.translate(x, 560);
    ctx.rotate(((i - (n - 1) / 2) * 6 * Math.PI) / 180);
    ctx.shadowColor = "rgba(0,0,0,0.5)";
    ctx.shadowBlur = 24;
    ctx.drawImage(img, -cw / 2, -ch / 2, cw, ch);
    ctx.restore();
  });

  let y = imgs.length ? 790 : 460;
  card.lines.slice(0, 6).forEach((l) => {
    ctx.fillStyle = t.muted;
    ctx.font = `italic 34px "Cormorant Garamond", serif`;
    ctx.fillText(l.label, W / 2, y);
    ctx.fillStyle = t.fg;
    ctx.font = "44px Cinzel, serif";
    ctx.fillText(l.value, W / 2, y + 52, W - 200);
    y += 112;
  });

  ctx.fillStyle = t.gold;
  ctx.font = "24px Cinzel, serif";
  ctx.fillText(card.footer ?? "STACKED", W / 2, H - 100);

  return new Promise((res, rej) =>
    c.toBlob((b) => (b ? res(b) : rej(new Error("Couldn't draw"))), "image/png"),
  );
}

export async function shareBlob(blob: Blob, name: string, title: string) {
  const file = new File([blob], name, { type: "image/png" });
  if (navigator.canShare?.({ files: [file] })) {
    await navigator.share({ files: [file], title });
    return;
  }
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
