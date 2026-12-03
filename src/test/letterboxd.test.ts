import { describe, expect, it } from "vitest";
import { mapLetterboxd } from "@/lib/media";
import { readTraits } from "@/lib/tags";

const files = {
  "watched.csv":
    "Date,Name,Year,Letterboxd URI\n2024-01-05,Past Lives,2023,https://boxd.it/aaa\n2024-02-01,The Notebook,2004,https://boxd.it/bbb\n",
  "diary.csv":
    "Date,Name,Year,Letterboxd URI,Rating,Rewatch,Tags,Watched Date\n2024-01-06,Past Lives,2023,https://boxd.it/aaa1,4.5,,cry,2024-01-05\n2024-03-01,Past Lives,2023,https://boxd.it/aaa2,5,Yes,,2024-02-28\n",
  "ratings.csv":
    "Date,Name,Year,Letterboxd URI,Rating\n2024-02-02,The Notebook,2004,https://boxd.it/bbb,3.5\n",
  "reviews.csv":
    'Date,Name,Year,Letterboxd URI,Rating,Rewatch,Review,Tags,Watched Date\n2024-02-02,The Notebook,2004,https://boxd.it/bbb,3.5,,"Sobbed.<br>Again.",,2024-02-01\n',
  "watchlist.csv":
    "Date,Name,Year,Letterboxd URI\n2024-04-01,Challengers,2024,https://boxd.it/ccc\n",
};

describe("Letterboxd import", () => {
  it("merges watched, diary, ratings, reviews and watchlist", () => {
    const { books } = mapLetterboxd(files);
    const by = Object.fromEntries(books.map((b) => [b.title, b]));
    expect(Object.keys(by).sort()).toEqual(["Challengers", "Past Lives", "The Notebook"]);
    expect(by["The Notebook"]).toMatchObject({
      status: "read",
      rating: 3.5,
      review: "Sobbed.\nAgain.",
      date_finished: "2024-02-01",
    });
    expect(by["Challengers"]).toMatchObject({ status: "to-read" });
    expect(readTraits(by["Challengers"]!.genres ?? []).genres).toEqual([]);
    expect(by["Past Lives"]!.genres).toEqual(expect.arrayContaining(["media:movie", "year:2023"]));
  });
});
