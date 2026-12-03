import { useState } from "react";
import { Camera, Loader2 } from "lucide-react";

/** Photograph a page and turn it into editable text, recognized in the browser (no upload). */
export function PhotoQuoteButton({ onText }: { onText: (text: string) => void }) {
  const [progress, setProgress] = useState<number | null>(null);

  async function read(file: File) {
    setProgress(0);
    try {
      const { createWorker } = await import("tesseract.js");
      const worker = await createWorker("eng", 1, {
        logger: (m: { status: string; progress: number }) => {
          if (m.status === "recognizing text") setProgress(Math.round(m.progress * 100));
        },
      });
      const { data } = await worker.recognize(file);
      await worker.terminate();
      const text = data.text
        .replace(/-\n(\p{Ll})/gu, "$1") // re-join hyphenated line breaks
        .replace(/\s*\n\s*/g, " ")
        .replace(/\s{2,}/g, " ")
        .trim();
      if (text) onText(text);
      else alert("Couldn't make out any words. Try a brighter, flatter photo.");
    } catch {
      alert(
        "Couldn't read that photo. Check your connection the first time; the reading spell downloads once.",
      );
    } finally {
      setProgress(null);
    }
  }

  return (
    <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs text-muted-foreground">
      <input
        type="file"
        accept="image/*"
        capture="environment"
        className="hidden"
        disabled={progress !== null}
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) read(f);
          e.target.value = "";
        }}
      />
      {progress === null ? (
        <>
          <Camera className="size-3.5" /> From a photo
        </>
      ) : (
        <>
          <Loader2 className="size-3.5 animate-spin" /> Reading page… {progress}%
        </>
      )}
    </label>
  );
}
