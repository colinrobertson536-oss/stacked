import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { X } from "lucide-react";
import { GOODREADS_EVENT, goodreadsLink } from "@/lib/goodreadsSync";

const HIDDEN = "grimoire-goodreads-reminder-hidden";

/** Shown while Goodreads can't be read: make the shelves public, or bring the books in with the CSV. */
export function GoodreadsReminder() {
  const [failed, setFailed] = useState(false);
  const [hidden, setHidden] = useState(true);
  useEffect(() => {
    const read = () => {
      setFailed(!!goodreadsLink()?.error);
      setHidden(sessionStorage.getItem(HIDDEN) === "1");
    };
    read();
    window.addEventListener(GOODREADS_EVENT, read);
    return () => window.removeEventListener(GOODREADS_EVENT, read);
  }, []);
  if (!failed || hidden) return null;
  return (
    <div className="glass-strong relative mx-auto mt-2 max-w-xl rounded-2xl p-3.5 pr-9 text-sm">
      <button
        aria-label="Dismiss"
        className="absolute right-2.5 top-2.5 text-muted-foreground"
        onClick={() => {
          sessionStorage.setItem(HIDDEN, "1");
          setHidden(true);
        }}
      >
        <X className="size-4" />
      </button>
      <p className="font-serif text-base">Your Goodreads books aren't coming over yet.</p>
      <p className="mt-1 text-muted-foreground">
        On Goodreads, set <b>Settings → Privacy → Who can view my profile</b> to <b>Anyone</b> and
        make your shelves public, <i>or</i> import your Goodreads CSV file. Doing both is best: the
        CSV also brings custom shelves.
      </p>
      <Link to="/import" className="mt-2 inline-block text-primary underline">
        Open import
      </Link>
    </div>
  );
}
