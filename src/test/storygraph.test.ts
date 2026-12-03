import { describe, expect, it } from "vitest";
import { isStoryGraphHeader, mapStoryGraphCsv } from "@/lib/storygraph";
import { readTraits } from "@/lib/tags";

const CSV = [
  "Title,Authors,Contributors,ISBN/UID,Format,Read Status,Date Added,Last Date Read,Dates Read,Read Count,Moods,Pace,Character- or Plot-Driven?,Strong Character Development?,Loveable Characters?,Diverse Characters?,Flawed Characters?,Star Rating,Review,Content Warnings,Content Warning Description,Tags,Owned?",
  'Circe,Madeline Miller,,9780316556347,hardcover,read,2024/01/02,2024/02/10,2024/01/20-2024/02/10,2,"emotional, reflective",slow,Character,Yes,It\'s complicated,No,Yes,4.75,Gorgeous,"Violence, Sexual assault (minor)",,favorites,Yes',
].join("\n");

describe("StoryGraph import", () => {
  it("recognizes the export", () => {
    expect(isStoryGraphHeader(CSV.split("\n")[0]!.split(","))).toBe(true);
  });

  it("keeps moods, pace, character questions, warnings, dates and re-reads", () => {
    const { books, customShelves } = mapStoryGraphCsv(CSV);
    const b = books[0]!;
    expect(b).toMatchObject({
      title: "Circe",
      status: "read",
      date_started: "2024-01-20",
      date_finished: "2024-02-10",
      rating: 5,
      isbn13: "9780316556347",
    });
    const t = readTraits(b.genres);
    expect(t.moods).toEqual(["emotional", "reflective"]);
    expect(t.pace).toBe("slow");
    expect(t.format).toBe("physical");
    expect(t.owned).toBe(true);
    expect(t.reads).toBe(2);
    expect(t.extra).toEqual(
      expect.arrayContaining([
        "sg:drive=character",
        "sg:dev=yes",
        "sg:loveable=mixed",
        "sg:diverse=no",
        "sg:flawed=yes",
        "cw:violence",
        "cw:sexual assault",
      ]),
    );
    expect(t.genres).toEqual([]);
    expect(customShelves).toEqual(["favorites"]);
  });
});
