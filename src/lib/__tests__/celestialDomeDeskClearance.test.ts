import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { DOME_DESK_LOCAL } from "@/lib/celestialDomeFocus";
import {
  DESK_TOP_HALF,
  DOME_DESK_OBJECTS,
  DOME_FOOTPRINT_RADIUS,
  domeClearance,
  domeFootprintOverlaps,
  domeHitFootprint,
  footprintsOverlap,
} from "@/lib/celestialDomeDeskClearance";

const src = (p: string) => readFileSync(new URL(`../../${p}`, import.meta.url), "utf8");
const byId = (id: string) => DOME_DESK_OBJECTS.find((o) => o.id === id)!;

describe("celestialDomeDeskClearance", () => {
  it("places the dome on the desk without overlapping other objects", () => {
    expect(domeFootprintOverlaps(DOME_DESK_LOCAL.x, DOME_DESK_LOCAL.z)).toBeNull();
  });

  it("keeps a visible gap (≥ 2.5 cm) to every desk object and the desk edge", () => {
    const { gap } = domeClearance(DOME_DESK_LOCAL.x, DOME_DESK_LOCAL.z);
    expect(gap).toBeGreaterThan(0.025);
  });

  it("sits on the window side, away from the lamp", () => {
    const lamp = byId("lamp");
    expect(DOME_DESK_LOCAL.x).toBeLessThan(0);
    expect(Math.hypot(DOME_DESK_LOCAL.x - lamp.x, DOME_DESK_LOCAL.z - lamp.z)).toBeGreaterThan(0.6);
    expect(Math.abs(DOME_DESK_LOCAL.x)).toBeLessThan(DESK_TOP_HALF.halfW - DOME_FOOTPRINT_RADIUS);
  });

  it("keeps the dome's pointer volume off every other item's pointer volume", () => {
    const hit = domeHitFootprint(DOME_DESK_LOCAL.x, DOME_DESK_LOCAL.z, DOME_DESK_LOCAL.yaw);
    for (const o of DOME_DESK_OBJECTS) {
      expect(footprintsOverlap(hit, o), `dome hit volume overlaps ${o.id}`).toBe(false);
    }
  });

  it("detects a real overlap (sanity check of the footprint maths)", () => {
    const letter = byId("letter");
    expect(domeFootprintOverlaps(letter.x, letter.z)?.id).toBe("letter");
    expect(footprintsOverlap(domeHitFootprint(letter.x, letter.z, 0), letter)).toBe(true);
  });

  describe("footprints match the source constants", () => {
    it("letter + envelopes", () => {
      const s = src("components/scene/desk/LetterItem.tsx");
      expect(s).toContain("const W = 0.24;");
      expect(s).toContain("const H = 0.16;");
      expect(s).toContain("const REST = { x: -0.28, z: 0.06, turn: 0.14 };");
      expect(src("components/scene/objects/Desk.tsx")).toContain('<group position={[-0.28, SURFACE, 0.06]}>');
    });
    it("notebook", () => {
      const s = src("components/scene/desk/NotebookItem.tsx");
      expect(s).toContain("const W = 0.17;");
      expect(s).toContain("const H = 0.235;");
      expect(s).toContain("REST_POSITION: [number, number] = [0.08, 0.1];");
    });
    it("pen and crane", () => {
      const s = src("components/scene/desk/SmallItems.tsx");
      expect(s).toContain("const PEN = { x: 0.27, z: 0.1 };");
      expect(s).toContain("const CRANE = { x: 0.46, z: 0.13 };");
    });
    it("lamp, mug, books", () => {
      const s = src("components/scene/objects/Desk.tsx");
      expect(s).toContain("<group position={[0.46, SURFACE, -0.14]}>");
      expect(s).toContain("<Mug position={[0.12, SURFACE, -0.16]} />");
      expect(s).toContain("<BookStack position={[-0.5, SURFACE, -0.12]} />");
      expect(s).toContain("<boxGeometry args={[1.3, TOP_H, 0.62]} />");
    });
  });
});
