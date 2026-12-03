import { describe, expect, it } from "vitest";
import { keySubjects, lovedBooks } from "@/lib/discover";
import type { Book } from "@/lib/library";

describe("Discover from favorites", () => {
  it("picks telling subjects and drops noise", () => {
    const subs = [
      "Fantasy",
      "Mythology",
      "Historical Fiction",
      "Retellings",
      "Gods",
      "Fiction",
      "nyt:combined=2018",
      "New York Times bestseller",
      "Circe",
      "Witches--fiction",
      "813/.6",
    ];
    expect(keySubjects(subs, "Circe")).toEqual(["Mythology", "Retellings"]);
    expect(keySubjects(["Fiction", "Fantasy", "Magic"], "X")).toEqual(["Magic", "Fantasy"]);
  });

  it("loved books are 4+ moons (or favorites), best first", () => {
    const b = (id: string, rating: number | null, extra: Partial<Book> = {}) =>
      ({
        id,
        title: id,
        status: "read",
        rating,
        favorite: false,
        date_finished: "2024-01-01",
        ...extra,
      }) as Book;
    const loved = lovedBooks([
      b("meh", 3),
      b("great", 5),
      b("good", 4),
      b("fav", null, { favorite: true }),
      b("unrated", null),
    ]);
    expect(loved.map((x) => x.id)).toEqual(["great", "good", "fav"]);
  });
});
