import { useEffect, useRef, useState } from "react";
import { Camera, ImageUp, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";

function isIsbn(v: string) {
  return /^(97[89]\d{10}|\d{9}[\dX])$/.test(v);
}

async function detector() {
  // Native API where available (Chrome/Android); WebAssembly ZXing fallback elsewhere (Safari).
  const { BarcodeDetector } = await import("barcode-detector/ponyfill");
  return new BarcodeDetector({ formats: ["ean_13", "upc_a", "ean_8"] });
}

/** Live camera ISBN scanner, with a "take a photo" fallback for when live video is unavailable. */
export function BarcodeScanner({ onIsbn }: { onIsbn: (isbn: string) => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const [status, setStatus] = useState<"starting" | "scanning" | "nocamera">("starting");
  const done = useRef(false);

  useEffect(() => {
    let stream: MediaStream | null = null;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let cancelled = false;
    (async () => {
      try {
        const det = await detector();
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: "environment" },
          audio: false,
        });
        if (cancelled || !video.current) return;
        video.current.srcObject = stream;
        await video.current.play();
        setStatus("scanning");
        const tick = async () => {
          if (cancelled || done.current || !video.current) return;
          try {
            const codes = await det.detect(video.current);
            const hit = codes.map((c) => c.rawValue).find(isIsbn);
            if (hit) {
              done.current = true;
              navigator.vibrate?.(40);
              onIsbn(hit);
              return;
            }
          } catch {
            /* frame not ready */
          }
          timer = setTimeout(tick, 250);
        };
        tick();
      } catch {
        if (!cancelled) setStatus("nocamera");
      }
    })();
    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, [onIsbn]);

  async function fromPhoto(file: File) {
    const det = await detector();
    const bmp = await createImageBitmap(file);
    const hit = (await det.detect(bmp)).map((c) => c.rawValue).find(isIsbn);
    if (hit) onIsbn(hit);
    else
      alert(
        "No ISBN barcode found in that photo. Try again closer to the barcode on the back cover.",
      );
  }

  return (
    <div className="space-y-3">
      <div className="relative aspect-[4/3] overflow-hidden rounded-xl bg-black">
        <video ref={video} playsInline muted className="h-full w-full object-cover" />
        <div className="pointer-events-none absolute inset-x-8 top-1/2 h-20 -translate-y-1/2 rounded-lg border-2 border-primary glow" />
        {status === "starting" && (
          <p className="absolute inset-0 flex items-center justify-center gap-2 text-sm text-white">
            <Loader2 className="size-4 animate-spin" /> Waking the camera…
          </p>
        )}
        {status === "nocamera" && (
          <p className="absolute inset-0 flex items-center justify-center px-6 text-center text-sm text-white">
            <Camera className="mr-2 size-4 shrink-0" /> Live camera isn't available here. Take a
            photo of the barcode instead.
          </p>
        )}
      </div>
      <p className="font-serif text-center text-sm italic text-muted-foreground">
        Point at the barcode on the back cover.
      </p>
      <label className="block">
        <input
          type="file"
          accept="image/*"
          capture="environment"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) fromPhoto(f);
            e.target.value = "";
          }}
        />
        <Button asChild variant="secondary" className="w-full rounded-full">
          <span>
            <ImageUp className="size-4" /> Use a photo instead
          </span>
        </Button>
      </label>
    </div>
  );
}
