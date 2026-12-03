import { useSyncExternalStore } from "react";
import { db } from "@/lib/db/client";

/**
 * Everything is stored on this computer, so saving never waits on a network and there is
 * no outbox. These helpers keep the small surface the screens already use.
 */
type Table = "books" | "decorations";
type Op = { table: Table; id: string; patch: Record<string, unknown> };

/** Save row updates. Returns an error message, or null on success. */
export async function saveUpdates(ops: Op[]): Promise<string | null> {
  for (const op of ops) {
    const { error } = await db
      .from(op.table)
      .update(op.patch as never)
      .eq("id", op.id);
    if (error) return error.message;
  }
  return null;
}

/** Edits still waiting to be saved: always none. */
export function usePendingEdits() {
  return 0;
}

export function useOnline() {
  return useSyncExternalStore(
    (l) => {
      window.addEventListener("online", l);
      window.addEventListener("offline", l);
      return () => {
        window.removeEventListener("online", l);
        window.removeEventListener("offline", l);
      };
    },
    () => navigator.onLine,
    () => true,
  );
}
