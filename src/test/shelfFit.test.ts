import { describe, expect, it } from "vitest";
import { fitRow } from "@/lib/shelfFit";

type Book = { key: string; w: number; x: number };
const mk = (key: string, w: number, x: number): Book => ({ key, w, x });
const run = (own: Book[], carried: Book[] = [], inner = 347) =>
  fitRow(own, carried, inner, 1, (b) => b.x);

describe("what fits on a shelf", () => {
  it("keeps everything when it fits", () => {
    const { kept, stepDown } = run([mk("a", 40, 100), mk("b", 40, 300)]);
    expect(kept.map((k) => k.key)).toEqual(["a", "b"]);
    expect(stepDown).toEqual([]);
  });

  it("her top shelf on a phone: wide covers step down, small books keep the room", () => {
    const own = [
      mk("hailmary", 115, 0),
      mk("prop", 79, 0),
      mk("a", 17, 236),
      mk("b", 25, 259),
      mk("c", 22, 437),
      mk("pile", 120, 672),
      mk("hunger", 115, 684),
      mk("perks", 24, 732),
      mk("keeper", 39, 790),
    ];
    const { kept, stepDown } = run(own);
    expect(stepDown.map((s) => s.key)).toEqual(["pile", "hunger"]);
    expect(kept.map((k) => k.key)).toEqual(["hailmary", "prop", "a", "b", "c", "perks", "keeper"]);
    // and it really does fit
    expect(kept.reduce((n, k) => n + k.w + 1, -1)).toBeLessThanOrEqual(347);
  });

  it("puts books saved to this shelf before ones that stepped down from above", () => {
    const own = [mk("mine1", 150, 100), mk("mine2", 150, 400)];
    const carried = [mk("fromAbove", 60, 50)];
    const { kept, stepDown } = run(own, carried);
    expect(kept.map((k) => k.key)).toEqual(["mine1", "mine2"]);
    expect(stepDown.map((s) => s.key)).toEqual(["fromAbove"]);
  });

  it("never leaves a shelf empty, even for something wider than the shelf", () => {
    const { kept, stepDown } = run([mk("huge", 500, 0), mk("small", 20, 500)]);
    expect(kept.map((k) => k.key)).toEqual(["huge"]);
    expect(stepDown.map((s) => s.key)).toEqual(["small"]);
  });
});
