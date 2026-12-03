import { describe, expect, it } from "vitest";
import { readTraits, writeTraits, genresFromSubjects } from "@/lib/tags";
import { computeStats } from "@/lib/stats";
import { mapGoodreadsCsv } from "@/lib/goodreads";
import type { Book, ReadingSession } from "@/lib/library";

const book = (p: Partial<Book>): Book => ({
  id: Math.random().toString(36),
  user_id: "u",
  title: "T",
  author: "A",
  cover_url: null,
  created_at: "",
  current_page: 0,
  custom_shelves: [],
  date_added: "2026-01-01T00:00:00Z",
  date_finished: null,
  date_started: null,
  favorite: false,
  genres: [],
  goodreads_id: null,
  isbn: null,
  isbn13: null,
  ol_key: null,
  page_count: null,
  rating: null,
  review: null,
  series_name: null,
  series_number: null,
  status: "to-read",
  ...p,
});

describe("traits", () => {
  it("round-trips moods, pace, type and genres through the genres column", () => {
    const tags = writeTraits({
      moods: ["dark", "romantic"],
      pace: "fast",
      type: "fiction",
      genres: ["Fantasy"],
    });
    expect(tags).toEqual(["mood:dark", "mood:romantic", "pace:fast", "type:fiction", "fantasy"]);
    expect(readTraits(tags)).toMatchObject({
      moods: ["dark", "romantic"],
      pace: "fast",
      type: "fiction",
      genres: ["fantasy"],
      owned: false,
    });
  });

  it("guesses romantasy and fiction from Open Library subjects", () => {
    const g = genresFromSubjects(["Fiction", "Fantasy fiction", "Love stories"]);
    expect(g.genres).toContain("romantasy");
    expect(g.type).toBe("fiction");
  });
});

describe("computeStats", () => {
  const books = [
    book({
      status: "read",
      date_finished: "2026-03-04",
      date_started: "2026-02-25",
      page_count: 420,
      rating: 4.5,
      author: "Sarah",
      genres: ["mood:dark", "pace:fast", "type:fiction", "fantasy"],
    }),
    book({
      status: "read",
      date_finished: "2026-03-20",
      page_count: 250,
      rating: 3,
      author: "Sarah",
      genres: ["mood:dark", "pace:slow"],
    }),
    book({ status: "read", date_finished: "2025-12-01", page_count: 600 }),
    book({ status: "currently-reading" }),
  ];
  const sessions: ReadingSession[] = [
    {
      id: "1",
      user_id: "u",
      book_id: null,
      session_date: "2026-11-28",
      duration_seconds: 1800,
      pages_read: 20,
      created_at: "",
    },
    {
      id: "2",
      user_id: "u",
      book_id: null,
      session_date: "2026-11-29",
      duration_seconds: 1200,
      pages_read: 10,
      created_at: "",
    },
  ];

  it("counts a year's finished books, pages, moods and pace", () => {
    const s = computeStats(books, sessions, 2026, "2026-11-29");
    expect(s.booksRead).toBe(2);
    expect(s.pages).toBe(670);
    expect(s.avgRating).toBe(3.75);
    expect(s.monthly[2]?.books).toBe(2);
    expect(s.moods[0]).toMatchObject({ key: "dark", value: 2 });
    expect(s.paces.map((p) => p.key).sort()).toEqual(["fast", "slow"]);
    expect(s.authors[0]).toMatchObject({ key: "Sarah", value: 2 });
    expect(s.avgDaysToFinish).toBe(7);
    expect(s.streak).toBe(2);
    expect(s.minutes).toBe(50);
  });

  it("all time includes every finished book", () => {
    expect(computeStats(books, sessions, null, "2026-11-29").booksRead).toBe(3);
  });
});

describe("Goodreads import", () => {
  it("maps shelves, series, ratings and ISBN wrappers", () => {
    const csv = [
      "Book Id,Title,Author,ISBN,ISBN13,My Rating,Number of Pages,Date Read,Date Added,Bookshelves,Exclusive Shelf,My Review",
      '1,"A Court of Thorns and Roses (A Court of Thorns and Roses, #1)",Sarah J. Maas,"=""1619634449""","=""9781619634442""",5,419,2024/05/14,2024/05/01,"favorites, read",read,Loved it',
      "2,Fourth Wing,Rebecca Yarros,,,0,,,2024/06/01,,to-read,",
    ].join("\n");
    const { books: out, customShelves } = mapGoodreadsCsv(csv);
    expect(out[0]).toMatchObject({
      title: "A Court of Thorns and Roses",
      series_name: "A Court of Thorns and Roses",
      series_number: 1,
      isbn13: "9781619634442",
      rating: 5,
      status: "read",
      date_finished: "2024-05-14",
    });
    expect(out[1]).toMatchObject({ status: "to-read", rating: null });
    expect(customShelves).toEqual(["favorites"]);
  });
});
