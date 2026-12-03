import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Link2, Loader2, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useInvalidate } from "@/lib/library";
import { goodreadsUserId } from "@/lib/goodreadsFeed";
import { describeSync, goodreadsLink, setGoodreadsLink, syncGoodreads } from "@/lib/goodreadsSync";
import { timeAgo } from "@/lib/dates";

/** Link a public Goodreads profile so new reads show up here on their own. */
export function GoodreadsSync() {
  const invalidate = useInvalidate();
  const [link, setLink] = useState<ReturnType<typeof goodreadsLink>>(null);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => setLink(goodreadsLink()), []);

  async function run(userId: string) {
    if (!navigator.onLine) {
      toast("You're offline. Try again when you have a signal.");
      return;
    }
    setBusy(true);
    try {
      const r = await syncGoodreads(userId);
      const next = { userId, lastSync: Date.now() };
      setGoodreadsLink(next);
      setLink(next);
      await invalidate("books");
      toast.success(describeSync(r));
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't reach Goodreads");
    } finally {
      setBusy(false);
    }
  }

  function connect() {
    const id = goodreadsUserId(input);
    if (!id) {
      toast.error("Paste the link to your Goodreads profile (it has a number in it).");
      return;
    }
    run(id);
  }

  return (
    <div className="tarot space-y-3 p-4">
      <div className="flex items-center gap-2">
        <Link2 className="size-4 text-gold" />
        <h2 className="font-display text-xs uppercase tracking-[0.25em] text-gold">
          Keep in sync with Goodreads
        </h2>
      </div>
      {link ? (
        <>
          <p className="font-serif text-base">
            Linked to Goodreads profile <b>#{link.userId}</b>. New books and finished reads come
            over by themselves whenever you open the app.
          </p>
          {link.error && <p className="rounded-xl bg-destructive/15 p-2.5 text-sm">{link.error}</p>}
          <p className="text-xs text-muted-foreground">
            {link.lastSync
              ? `Last synced ${timeAgo(new Date(link.lastSync).toISOString())}`
              : "Not synced yet"}
          </p>
          <div className="flex items-center gap-3">
            <Button
              onClick={() => run(link.userId)}
              disabled={busy}
              className="bg-magic rounded-full"
            >
              {busy ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <RefreshCw className="size-4" />
              )}{" "}
              Sync now
            </Button>
            <button
              className="text-xs text-muted-foreground underline"
              onClick={() => {
                setGoodreadsLink(null);
                setLink(null);
              }}
            >
              Unlink
            </button>
          </div>
        </>
      ) : (
        <>
          <ol className="font-serif list-decimal space-y-1 pl-5 text-base">
            <li>
              On Goodreads, open your profile (tap your picture → <b>Profile</b>) and copy the link.
              It looks like <span className="text-rose">goodreads.com/user/show/12345-name</span>.
            </li>
            <li>
              Make sure your profile is public: Goodreads{" "}
              <b>Settings → Privacy → Who can view my profile → anyone</b>.
            </li>
            <li>Paste it here.</li>
          </ol>
          <div className="flex gap-2">
            <Input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="goodreads.com/user/show/…"
              inputMode="url"
              autoCapitalize="off"
              autoCorrect="off"
            />
            <Button
              onClick={connect}
              disabled={busy || !input.trim()}
              className="bg-magic shrink-0 rounded-full"
            >
              {busy ? <Loader2 className="size-4 animate-spin" /> : "Link"}
            </Button>
          </div>
        </>
      )}
      <p className="text-xs text-muted-foreground">
        Syncing brings shelves, ratings, read dates and reviews. For your custom shelves too, do the
        one-time export below as well. Reading on Kindle? Turn on Goodreads in your Kindle settings
        so finished Kindle books reach Goodreads, and from there they come here.
      </p>
    </div>
  );
}
