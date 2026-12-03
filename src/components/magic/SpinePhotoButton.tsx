import { useEffect, useRef, useState, type PointerEvent as RPointerEvent } from "react";
import { toast } from "sonner";
import { Camera, Loader2, RotateCcw, RotateCw, Trash2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { uploadSpine, deleteSpine } from "@/lib/spinePhoto";
import type { SpinePhoto } from "@/lib/look";

type Rect = { l: number; t: number; r: number; b: number }; // fractions of the rotated image

/** Draw the source image rotated by `deg` into a canvas sized to the rotated bounds. */
function rotated(img: HTMLImageElement, deg: number, maxSide: number): HTMLCanvasElement {
  const rad = (deg * Math.PI) / 180;
  const scale = Math.min(1, maxSide / Math.max(img.naturalWidth, img.naturalHeight));
  const w = img.naturalWidth * scale;
  const h = img.naturalHeight * scale;
  const cw = Math.abs(w * Math.cos(rad)) + Math.abs(h * Math.sin(rad));
  const ch = Math.abs(w * Math.sin(rad)) + Math.abs(h * Math.cos(rad));
  const c = document.createElement("canvas");
  c.width = Math.round(cw);
  c.height = Math.round(ch);
  const ctx = c.getContext("2d")!;
  ctx.translate(cw / 2, ch / 2);
  ctx.rotate(rad);
  ctx.drawImage(img, -w / 2, -h / 2, w, h);
  return c;
}

function toBlob(c: HTMLCanvasElement): Promise<Blob> {
  return new Promise((res, rej) =>
    c.toBlob(
      (b) => {
        if (b && b.type === "image/webp") return res(b);
        c.toBlob(
          (j) => (j ? res(j) : rej(new Error("Couldn't save the image"))),
          "image/jpeg",
          0.86,
        );
      },
      "image/webp",
      0.86,
    ),
  );
}

/**
 * "Photograph the real spine": pick/take a photo, turn it upright, straighten it, crop to the spine,
 * and upload it privately. Calls onChange with the stored photo (or null when removed).
 */
export function SpinePhotoButton({
  bookId,
  current,
  onChange,
  label = "Photograph the real spine",
}: {
  bookId: string;
  current: SpinePhoto | null;
  onChange: (p: SpinePhoto | null) => void;
  label?: string;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [img, setImg] = useState<HTMLImageElement | null>(null);
  const [quarter, setQuarter] = useState(0); // 0/90/180/270
  const [tilt, setTilt] = useState(0); // fine straighten, −15…15°
  const [rect, setRect] = useState<Rect>({ l: 0.38, t: 0.05, r: 0.62, b: 0.95 });
  const [canvas, setCanvas] = useState<HTMLCanvasElement | null>(null);
  const [busy, setBusy] = useState(false);
  const stage = useRef<HTMLDivElement>(null);
  const preview = useRef<HTMLCanvasElement>(null);

  function open(file: File) {
    const url = URL.createObjectURL(file);
    const im = new Image();
    im.onload = () => {
      setImg(im);
      // Spines are tall; if the photo is landscape, start it turned upright.
      setQuarter(im.naturalWidth > im.naturalHeight * 1.2 ? 90 : 0);
      setTilt(0);
      setRect({ l: 0.38, t: 0.05, r: 0.62, b: 0.95 });
    };
    im.src = url;
  }

  useEffect(() => {
    if (img) setCanvas(rotated(img, quarter + tilt, 1600));
  }, [img, quarter, tilt]);

  // Live preview of the cropped spine.
  useEffect(() => {
    if (!canvas || !preview.current) return;
    const sx = rect.l * canvas.width;
    const sy = rect.t * canvas.height;
    const sw = (rect.r - rect.l) * canvas.width;
    const sh = (rect.b - rect.t) * canvas.height;
    const p = preview.current;
    p.height = 260;
    p.width = Math.max(8, Math.round((sw / sh) * 260));
    p.getContext("2d")!.drawImage(canvas, sx, sy, sw, sh, 0, 0, p.width, p.height);
  }, [canvas, rect]);

  const drag = useRef<{ edge: keyof Rect | "move"; x: number; y: number; start: Rect } | null>(
    null,
  );
  const onDown = (edge: keyof Rect | "move") => (e: RPointerEvent) => {
    e.stopPropagation();
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
    drag.current = { edge, x: e.clientX, y: e.clientY, start: rect };
  };
  const onMove = (e: RPointerEvent) => {
    const d = drag.current;
    const box = stage.current?.querySelector("img,canvas[data-stage]")?.getBoundingClientRect();
    if (!d || !box) return;
    const dx = (e.clientX - d.x) / box.width;
    const dy = (e.clientY - d.y) / box.height;
    const s = d.start;
    const min = 0.03;
    const clamp = (v: number) => Math.max(0, Math.min(1, v));
    if (d.edge === "move") {
      const w = s.r - s.l;
      const h = s.b - s.t;
      const l = clamp(Math.min(s.l + dx, 1 - w));
      const t = clamp(Math.min(s.t + dy, 1 - h));
      setRect({ l, t, r: l + w, b: t + h });
    } else if (d.edge === "l") setRect({ ...s, l: clamp(Math.min(s.l + dx, s.r - min)) });
    else if (d.edge === "r") setRect({ ...s, r: clamp(Math.max(s.r + dx, s.l + min)) });
    else if (d.edge === "t") setRect({ ...s, t: clamp(Math.min(s.t + dy, s.b - min)) });
    else setRect({ ...s, b: clamp(Math.max(s.b + dy, s.t + min)) });
  };

  async function save() {
    if (!canvas) return;
    setBusy(true);
    try {
      const sx = rect.l * canvas.width;
      const sy = rect.t * canvas.height;
      const sw = (rect.r - rect.l) * canvas.width;
      const sh = (rect.b - rect.t) * canvas.height;
      const out = document.createElement("canvas");
      out.height = Math.min(900, Math.round(sh));
      out.width = Math.max(8, Math.round((sw / sh) * out.height));
      out.getContext("2d")!.drawImage(canvas, sx, sy, sw, sh, 0, 0, out.width, out.height);
      const blob = await toBlob(out);
      const photo = await uploadSpine(bookId, blob, out.width / out.height);
      if (current) deleteSpine(current.path);
      onChange(photo);
      setImg(null);
      toast.success("Real spine saved 📸");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't save the spine");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <div className="flex flex-wrap items-center gap-2">
        <Button
          type="button"
          variant="secondary"
          className="rounded-full"
          onClick={() => input.current?.click()}
        >
          <Camera className="size-4" /> {current ? "Retake spine photo" : label}
        </Button>
        {current && (
          <button
            type="button"
            className="flex items-center gap-1 text-xs text-muted-foreground underline"
            onClick={() => {
              deleteSpine(current.path);
              onChange(null);
            }}
          >
            <Trash2 className="size-3.5" /> Use the drawn spine
          </button>
        )}
      </div>
      <input
        ref={input}
        type="file"
        accept="image/*"
        capture="environment"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) open(f);
          e.target.value = "";
        }}
      />

      {img && canvas && (
        <div className="fixed inset-0 z-[70] flex flex-col bg-black p-4 pt-[max(env(safe-area-inset-top),1rem)] text-white">
          <div className="mb-3 flex items-center justify-between">
            <button onClick={() => setImg(null)} aria-label="Cancel" className="p-1">
              <X className="size-6" />
            </button>
            <p className="text-sm text-white/80">Drag the edges to fit just the spine</p>
            <span className="w-8" />
          </div>
          <div className="flex min-h-0 flex-1 items-center justify-center gap-4">
            <div
              ref={stage}
              className="relative max-h-full touch-none select-none"
              onPointerMove={onMove}
              onPointerUp={() => (drag.current = null)}
            >
              <img
                src={canvas.toDataURL("image/jpeg", 0.8)}
                alt=""
                data-stage
                className="block max-h-[62dvh] max-w-[70vw] object-contain"
                draggable={false}
              />
              {/* dim everything outside the crop */}
              <div
                className="absolute border-2 border-[#ff7ab8] shadow-[0_0_0_9999px_rgba(0,0,0,.55)]"
                style={{
                  left: `${rect.l * 100}%`,
                  top: `${rect.t * 100}%`,
                  width: `${(rect.r - rect.l) * 100}%`,
                  height: `${(rect.b - rect.t) * 100}%`,
                }}
                onPointerDown={onDown("move")}
              >
                {(["l", "r"] as const).map((e) => (
                  <span
                    key={e}
                    onPointerDown={onDown(e)}
                    className="absolute top-1/2 h-12 w-5 -translate-y-1/2 cursor-ew-resize rounded-full bg-[#ff7ab8]"
                    style={e === "l" ? { left: -11 } : { right: -11 }}
                  />
                ))}
                {(["t", "b"] as const).map((e) => (
                  <span
                    key={e}
                    onPointerDown={onDown(e)}
                    className="absolute left-1/2 h-5 w-12 -translate-x-1/2 cursor-ns-resize rounded-full bg-[#ff7ab8]"
                    style={e === "t" ? { top: -11 } : { bottom: -11 }}
                  />
                ))}
              </div>
            </div>
            <div className="flex flex-col items-center gap-1">
              <canvas ref={preview} className="max-h-[260px] rounded-[2px] shadow-lg" />
              <span className="text-[10px] text-white/60">Preview</span>
            </div>
          </div>
          <div className="mt-3 space-y-3">
            <div className="flex items-center gap-3">
              <button
                onClick={() => setQuarter((q) => (q + 270) % 360)}
                className="rounded-full bg-white/10 p-2"
                aria-label="Rotate left"
              >
                <RotateCcw className="size-5" />
              </button>
              <label className="flex flex-1 items-center gap-2 text-xs text-white/70">
                Straighten
                <input
                  type="range"
                  min={-15}
                  max={15}
                  step={0.5}
                  value={tilt}
                  onChange={(e) => setTilt(Number(e.target.value))}
                  className="flex-1 accent-[#ff7ab8]"
                />
              </label>
              <button
                onClick={() => setQuarter((q) => (q + 90) % 360)}
                className="rounded-full bg-white/10 p-2"
                aria-label="Rotate right"
              >
                <RotateCw className="size-5" />
              </button>
            </div>
            <Button
              onClick={save}
              disabled={busy}
              className="bg-magic w-full rounded-full py-6 font-display"
            >
              {busy ? <Loader2 className="size-5 animate-spin" /> : "Use this spine"}
            </Button>
          </div>
        </div>
      )}
    </>
  );
}
