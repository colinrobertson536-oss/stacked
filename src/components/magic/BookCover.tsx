import { useState } from "react";
import { cn } from "@/lib/utils";

const HUES = [352, 320, 300, 280, 10, 335];

export function BookCover({
  title,
  author,
  src,
  className,
}: {
  title: string;
  author?: string;
  src?: string | null;
  className?: string;
}) {
  const [failed, setFailed] = useState(false);
  const hue = HUES[(title.length + (author?.length ?? 0)) % HUES.length] ?? 352;
  return (
    <div
      className={cn(
        "relative aspect-[2/3] overflow-hidden rounded-md shadow-lg shadow-black/60",
        className,
      )}
    >
      {src && !failed ? (
        <img
          src={src}
          alt={title}
          loading="lazy"
          onError={() => setFailed(true)}
          className="h-full w-full object-cover"
        />
      ) : (
        <div
          className="flex h-full w-full flex-col items-center justify-between p-2 text-center"
          style={{
            background: `linear-gradient(160deg, oklch(0.32 0.12 ${hue}), oklch(0.16 0.06 ${hue + 20}))`,
          }}
        >
          <span className="text-gold text-xs">☾ ✦ ☽</span>
          <span className="font-display line-clamp-4 text-[11px] leading-tight text-foreground">
            {title}
          </span>
          <span className="font-serif line-clamp-1 text-[10px] italic text-muted-foreground">
            {author}
          </span>
        </div>
      )}
      <div className="pointer-events-none absolute inset-y-0 left-0 w-1.5 bg-gradient-to-r from-black/40 to-transparent" />
    </div>
  );
}
