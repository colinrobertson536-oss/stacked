import { describe, expect, it } from "vitest";
import {
  decorOrd,
  decorShelf,
  readLook,
  readOrd,
  readOrdFor,
  withOrd,
  withOrdFor,
  writeLook,
} from "@/lib/look";
import { readTraits, writeTraits } from "@/lib/tags";

describe("book look tags", () => {
  it("round-trips a book's shelf look", () => {
    const tags = writeLook(["fantasy", "mood:dark"], {
      face: "cover",
      style: "classic",
      color: "#aa3355",
      font: "script",
      size: "l",
    });
    expect(readLook(tags)).toEqual({
      face: "cover",
      style: "classic",
      color: "#aa3355",
      font: "script",
      size: "l",
    });
    expect(tags).toContain("fantasy");
    expect(readLook(writeLook(tags, {}))).toEqual({});
  });

  it("ignores malformed values", () => {
    expect(readLook(["look:color=red", "look:style=nope", "look:size=xl"])).toEqual({});
  });

  it("stores and replaces shelf position", () => {
    const t = withOrd(withOrd(["romance"], 10), 15.5);
    expect(readOrd(t)).toBe(15.5);
    expect(t.filter((x) => x.startsWith("ord:"))).toHaveLength(1);
  });

  it("keeps look and position when the book page saves its traits", () => {
    const tags = withOrd(writeLook(["mood:dark", "fantasy"], { style: "modern" }), 42);
    const saved = writeTraits({ ...readTraits(tags), moods: ["dark", "romantic"] });
    expect(readLook(saved)).toEqual({ style: "modern" });
    expect(readOrd(saved)).toBe(42);
    expect(readTraits(saved).genres).toEqual(["fantasy"]);
  });

  it("reads prop shelf and position from shelf_key", () => {
    expect(decorShelf("all#12.5")).toBe("all");
    expect(decorOrd("all#12.5")).toBe(12.5);
    expect(decorOrd("read")).toBeNull();
    expect(decorShelf("custom:Cozy#3")).toBe("custom:Cozy");
  });
});

import { readSpinePhoto, withSpinePhoto } from "@/lib/look";
describe("spine photos", () => {
  it("stores, replaces and removes a spine photo, and survives book edits", () => {
    let t = withSpinePhoto(["fantasy"], { path: "u1/b1-abc.webp", ratio: 0.1234 });
    expect(readSpinePhoto(t)).toEqual({ path: "u1/b1-abc.webp", ratio: 0.123 });
    t = withSpinePhoto(t, { path: "u1/b1-def.webp", ratio: 0.2 });
    expect(t.filter((x) => x.startsWith("spineimg:"))).toHaveLength(1);
    const saved = writeTraits({ ...readTraits(t), moods: ["dark"] });
    expect(readSpinePhoto(saved)?.path).toBe("u1/b1-def.webp");
    expect(readSpinePhoto(withSpinePhoto(saved, null))).toBeNull();
  });
});

describe("lying on the side", () => {
  it("round-trips the pose and leaves other tags alone", () => {
    const tags = ["mood:dark", "look:color=#aa3355", "ord:1200"];
    const flat = writeLook(tags, { ...readLook(tags), pose: "flat" });
    expect(readLook(flat)).toMatchObject({ color: "#aa3355", pose: "flat" });
    expect(flat).toContain("mood:dark");
    expect(flat).toContain("ord:1200");
    const look = { ...readLook(flat) };
    delete look.pose;
    const standing = writeLook(flat, look);
    expect(readLook(standing).pose).toBeUndefined();
    expect(readLook(standing).color).toBe("#aa3355");
  });
});

describe("each shelf tab keeps its own arrangement", () => {
  it("reads and writes a position per shelf without touching the others", () => {
    let tags = ["mood:dark"];
    tags = withOrdFor(tags, "all", 1200);
    tags = withOrdFor(tags, "read", 305000);
    tags = withOrdFor(tags, "custom:Cozy: Fall", 7);
    expect(readOrdFor(tags, "all")).toBe(1200);
    expect(readOrdFor(tags, "read")).toBe(305000);
    expect(readOrdFor(tags, "custom:Cozy: Fall")).toBe(7);
    expect(readOrdFor(tags, "to-read")).toBeNull();
    // moving in one tab leaves the others alone
    tags = withOrdFor(tags, "read", 99);
    expect(readOrdFor(tags, "read")).toBe(99);
    expect(readOrdFor(tags, "all")).toBe(1200);
    expect(tags.filter((t) => t.startsWith("ord@read:"))).toHaveLength(1);
    expect(tags).toContain("mood:dark");
  });

  it("keeps the per-shelf tags when a book's other settings are saved", () => {
    const tags = withOrdFor(["look:color=#112233"], "read", 42);
    const out = writeTraits(readTraits(tags));
    expect(readOrdFor(out, "read")).toBe(42);
    expect(readTraits(tags).genres).toEqual([]);
  });
});
