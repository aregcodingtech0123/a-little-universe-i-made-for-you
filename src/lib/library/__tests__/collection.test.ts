import { describe, expect, it } from "vitest";
import { findBook, LIBRARY } from "../index";
import { layoutBooks } from "@/components/scene/library/slots";

describe("LIBRARY collection", () => {
  it("contains exactly three active books in shelf order", () => {
    expect(LIBRARY).toHaveLength(3);
    expect(LIBRARY.map((b) => b.id)).toEqual(["little-moments", "places", "someday"]);
  });

  it("titles and subtitles match the curated collection", () => {
    expect(findBook("little-moments")).toMatchObject({
      title: "Moments to Remember",
      subtitle: "Little moments, slowly becoming memories.",
    });
    expect(findBook("places")).toMatchObject({
      title: "Places We Could Visit",
      subtitle: "A few possibilities, no promises",
    });
    expect(findBook("someday")).toMatchObject({
      title: "Someday",
      subtitle: "Little things that could be fun, whenever",
    });
  });

  it("does not include removed books", () => {
    expect(findBook("little-things")).toBeUndefined();
    expect(findBook("things-that-make-me-smile")).toBeUndefined();
    expect(LIBRARY.some((b) => b.title === "The Little Things")).toBe(false);
    expect(LIBRARY.some((b) => b.title === "Things That Make Me Smile")).toBe(false);
  });

  it("has no duplicate book identifiers", () => {
    const ids = LIBRARY.map((b) => b.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("layoutBooks centres three books without gaps in the slot array", () => {
    const { slots } = layoutBooks(LIBRARY);
    expect(slots).toHaveLength(3);
    expect(slots[0].x).toBeLessThan(slots[1].x);
    expect(slots[1].x).toBeLessThan(slots[2].x);
  });
});