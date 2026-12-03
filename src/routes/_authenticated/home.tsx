import { createFileRoute, Link } from "@tanstack/react-router";
import { useBooks, useMedia, useSessions, progressOf } from "@/lib/library";
import { computeStreak, localDateStr, readingDays } from "@/lib/dates";
import { BookCover } from "@/components/magic/BookCover";
import { HoursToday } from "@/components/magic/HoursToday";

export const Route = createFileRoute("/_authenticated/home")({ component: Home });

function Home() {
  const books = useBooks();
  const sessions = useSessions();
  const media = useMedia();
  const fresh = books.isSuccess && media.isSuccess && !books.data.length && !media.data.length;
  const current = books.data?.find((b) => b.status === "currently-reading");
  const streak = computeStreak(readingDays(books.data ?? [], sessions.data ?? []), localDateStr());
  return (
    <div className="space-y-5">
      <h1 className="text-magic text-glow text-2xl font-bold">
        {fresh ? "Welcome" : "Welcome back"}
      </h1>
      {fresh && (
        <div className="tarot space-y-3 p-5">
          <p className="font-display text-xs uppercase tracking-[0.25em] text-gold">
            Fill your shelves
          </p>
          <p className="font-serif text-lg italic">
            Bring your books over from Goodreads or StoryGraph, and your films from Letterboxd. It
            takes a couple of minutes.
          </p>
          <Link
            to="/import"
            className="bg-magic glow block rounded-full py-3 text-center font-display text-primary-foreground"
          >
            Import my books & films
          </Link>
          <Link to="/shelf" className="block text-center text-sm text-muted-foreground underline">
            Or start fresh and add books one by one
          </Link>
        </div>
      )}
      <div className="tarot flex items-center gap-3 p-4">
        <span className="animate-flicker text-3xl">🔥</span>
        <p className="font-serif text-xl italic">{streak}-day reading streak</p>
      </div>
      {!fresh && <HoursToday />}
      {current ? (
        <Link to="/book/$bookId" params={{ bookId: current.id }} className="tarot flex gap-4 p-4">
          <BookCover
            title={current.title}
            author={current.author}
            src={current.cover_url}
            className="w-20 shrink-0"
          />
          <div className="min-w-0 flex-1">
            <p className="font-display text-xs uppercase tracking-[0.25em] text-gold">
              Currently reading
            </p>
            <p className="font-display mt-1 truncate">{current.title}</p>
            <p className="font-serif italic text-muted-foreground">{current.author}</p>
            <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-muted">
              <div className="bg-magic h-full" style={{ width: `${progressOf(current)}%` }} />
            </div>
            <p className="mt-1 text-sm">{progressOf(current)}% read</p>
          </div>
        </Link>
      ) : (
        <div className="tarot p-4 text-center">
          <p className="font-serif italic text-muted-foreground">No current read yet.</p>
          <div className="mt-3 flex justify-center gap-4 text-sm">
            <Link to="/shelf" className="text-rose underline">
              Pick one from your shelf
            </Link>
            {(books.data ?? []).length === 0 && (
              <Link to="/import" className="text-rose underline">
                Import from Goodreads
              </Link>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
