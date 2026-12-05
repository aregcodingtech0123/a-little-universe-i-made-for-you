import { describe, expect, it } from "vitest";
import {
  GARDEN_SIZE,
  LAYOUT_COUNT,
  STAR_COUNT,
  gardenReducer,
  gardenStart,
  gardenStatus,
  starSpots,
  type GardenAction,
  type GardenState,
} from "../garden";

const run = (state: GardenState, ...actions: GardenAction[]) => actions.reduce(gardenReducer, state);
const collectAll = (s: GardenState) =>
  run(s, ...Array.from({ length: STAR_COUNT }, (_, i): GardenAction => ({ type: "collect", index: i })));

describe("garden state machine", () => {
  it("starts collecting with nothing in hand", () => {
    expect(gardenStart()).toEqual({ phase: "collecting", collected: [], round: 0 });
  });

  it("collects one star at a time and is ready after the fifth", () => {
    let s = gardenStart();
    for (let i = 0; i < STAR_COUNT - 1; i++) {
      s = run(s, { type: "collect", index: i });
      expect(s.phase).toBe("collecting");
      expect(s.collected).toHaveLength(i + 1);
    }
    s = run(s, { type: "collect", index: STAR_COUNT - 1 });
    expect(s.phase).toBe("ready");
    expect(s.collected).toHaveLength(STAR_COUNT);
  });

  it("ignores a star that is already collected, or does not exist", () => {
    const s = run(gardenStart(), { type: "collect", index: 2 });
    expect(run(s, { type: "collect", index: 2 })).toBe(s);
    for (const index of [-1, STAR_COUNT, 1.5, NaN]) expect(run(s, { type: "collect", index })).toBe(s);
  });

  it("only lets you give the stars once all five are collected", () => {
    const partial = run(gardenStart(), { type: "collect", index: 0 });
    expect(run(partial, { type: "give" })).toBe(partial);
    expect(run(gardenStart(), { type: "given" }).phase).toBe("collecting");
    expect(run(collectAll(gardenStart()), { type: "give" }).phase).toBe("giving");
  });

  it("goes collecting → ready → giving → celebrating and nothing can skip a step", () => {
    const ready = collectAll(gardenStart());
    expect(run(ready, { type: "given" })).toBe(ready);
    expect(run(ready, { type: "replay" })).toBe(ready);
    const giving = run(ready, { type: "give" });
    expect(run(giving, { type: "replay" })).toBe(giving);
    expect(run(giving, { type: "collect", index: 0 })).toBe(giving);
    expect(run(giving, { type: "give" })).toBe(giving);
    expect(run(giving, { type: "given" }).phase).toBe("celebrating");
  });

  it("can be played again, as often as wished, with no way to lose", () => {
    let s = gardenStart();
    for (let round = 0; round < 7; round++) {
      expect(s.round).toBe(round);
      expect(s.phase).toBe("collecting");
      s = run(collectAll(s), { type: "give" }, { type: "given" }, { type: "replay" });
    }
    expect(s.round).toBe(7);
    expect(s.collected).toEqual([]);
  });

  it("describes where you are in plain words", () => {
    expect(gardenStatus(gardenStart())).toBe("0 of 5 stars collected");
    expect(gardenStatus(run(gardenStart(), { type: "collect", index: 0 }, { type: "collect", index: 3 }))).toBe(
      "2 of 5 stars collected",
    );
    expect(gardenStatus(collectAll(gardenStart()))).toMatch(/all 5/i);
  });
});

describe("star layouts", () => {
  it("has five stars in every layout, and varies between rounds", () => {
    expect(LAYOUT_COUNT).toBeGreaterThan(1);
    for (let round = 0; round < LAYOUT_COUNT; round++) expect(starSpots(round)).toHaveLength(STAR_COUNT);
    expect(starSpots(0)).not.toEqual(starSpots(1));
    expect(starSpots(LAYOUT_COUNT)).toEqual(starSpots(0));
    expect(starSpots(-1)).toHaveLength(STAR_COUNT);
  });

  it("keeps every star on the stage, clear of the edge and of each other (≥ 26 px: a comfortable tap)", () => {
    for (let round = 0; round < LAYOUT_COUNT; round++) {
      const spots = starSpots(round);
      for (const [x, y] of spots) {
        expect(x).toBeGreaterThanOrEqual(10);
        expect(x).toBeLessThanOrEqual(GARDEN_SIZE.width - 10);
        expect(y).toBeGreaterThanOrEqual(10);
        // above the ground strip, where Corverde walks
        expect(y).toBeLessThanOrEqual(GARDEN_SIZE.height - 28);
      }
      for (let i = 0; i < spots.length; i++)
        for (let j = i + 1; j < spots.length; j++)
          expect(Math.hypot(spots[i][0] - spots[j][0], spots[i][1] - spots[j][1])).toBeGreaterThanOrEqual(26);
    }
  });
});
