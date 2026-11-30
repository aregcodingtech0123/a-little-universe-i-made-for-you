import { describe, expect, it } from "vitest";
import { readerRect, slipReach } from "../readerLayout";
import { PHASE3_PHONE_PORTRAIT_VIEWPORTS } from "../viewportTier";

describe("readerLayout phone outputs (Task 4.2.1 reference)", () => {
  it("records letter and notebook rects for all seven phones", () => {
    for (const [w, h] of PHASE3_PHONE_PORTRAIT_VIEWPORTS) {
      const letter = readerRect("letter", w, h);
      const notebook = readerRect("notebook", w, h);
      const reach = slipReach(notebook, w, h);
      expect(letter.y).toBeGreaterThanOrEqual(118);
      expect(letter.width).toBeLessThanOrEqual(w - 40);
      expect(notebook.width).toBeLessThanOrEqual(Math.min(460, w - 48));
      expect(reach.left).toBe(0);
      // Anchor: 320×568 letter is 280×430 at (20,118).
      if (w === 320 && h === 568) {
        expect(letter).toEqual({ x: 20, y: 118, width: 280, height: 430 });
        expect(notebook.height).toBeCloseTo(375.36, 1);
      }
      if (w === 390 && h === 844) {
        expect(letter).toEqual({ x: 20, y: 118, width: 350, height: 706 });
      }
    }
  });
});