import { haptic } from "@/lib/native";
import { createContext, useCallback, useContext, useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";

type Ctx = { reveal: (message: string, title?: string) => void };
const LoveNoteContext = createContext<Ctx>({ reveal: () => {} });
export const useLoveNote = () => useContext(LoveNoteContext);

export function LoveNoteProvider({ children }: { children: ReactNode }) {
  const [note, setNote] = useState<{ message: string; title: string } | null>(null);
  const reveal = useCallback(
    (message: string, title = "A note for you") => {
      haptic("success");
      setNote({ message, title });
    },
    [],
  );
  return (
    <LoveNoteContext.Provider value={{ reveal }}>
      {children}
      {note && (
        <div
          role="dialog"
          aria-label={note.title}
          className="fixed inset-0 z-[100] flex items-center justify-center bg-background/80 p-6 backdrop-blur-md"
          onClick={() => setNote(null)}
        >
          {Array.from({ length: 18 }, (_, i) => (
            <span
              key={i}
              aria-hidden
              className="animate-float-up absolute text-primary"
              style={{
                left: `${(i * 53) % 100}%`,
                bottom: `${10 + ((i * 29) % 40)}%`,
                animationDelay: `${(i % 6) * 0.25}s`,
                fontSize: 12 + (i % 4) * 6,
              }}
            >
              {i % 3 === 0 ? "✦" : i % 3 === 1 ? "♡" : "✧"}
            </span>
          ))}
          <div
            className="tarot animate-reveal relative w-full max-w-sm px-6 py-10 text-center"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="text-5xl">🌙</div>
            <p className="font-display mt-4 text-xs uppercase tracking-[0.3em] text-gold">
              {note.title}
            </p>
            <p className="font-serif text-glow mt-4 text-2xl leading-snug italic">{note.message}</p>
            <Button className="bg-magic glow mt-8 rounded-full px-8" onClick={() => setNote(null)}>
              ♡ Close
            </Button>
          </div>
        </div>
      )}
    </LoveNoteContext.Provider>
  );
}
