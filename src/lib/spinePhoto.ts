import { useEffect, useState } from "react";
import { getSpine, putSpine, removeSpine } from "@/lib/db/client";
import type { SpinePhoto } from "@/lib/look";

/** Spine photos are kept on this computer next to the library; each path maps to a viewable object URL. */
const urls = new Map<string, string>();

/** A viewable link for a spine photo. */
export function useSpinePhotoUrl(path: string | null): string | null {
  const [url, setUrl] = useState<string | null>(path ? (urls.get(path) ?? null) : null);
  useEffect(() => {
    if (!path) return setUrl(null);
    const hit = urls.get(path);
    if (hit) return setUrl(hit);
    let live = true;
    void getSpine(path).then((blob) => {
      if (!blob) return;
      const u = URL.createObjectURL(blob);
      urls.set(path, u);
      if (live) setUrl(u);
    });
    return () => {
      live = false;
    };
  }, [path]);
  return url;
}

/** Save a cropped spine image (already a Blob) for one book; returns the tag data to store. */
export async function uploadSpine(bookId: string, blob: Blob, ratio: number): Promise<SpinePhoto> {
  const path = `${bookId}-${Math.random().toString(36).slice(2, 10)}.webp`;
  await putSpine(path, blob);
  return { path, ratio };
}

export async function deleteSpine(path: string) {
  await removeSpine(path);
  const u = urls.get(path);
  if (u) URL.revokeObjectURL(u);
  urls.delete(path);
}
