import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  PHASE3_FROZEN_DESKTOP,
  PHASE3_FROZEN_LANDSCAPE_PHONE,
  PHASE3_FROZEN_TABLET_PORTRAIT,
  PHASE3_PHONE_PORTRAIT_VIEWPORTS,
  PHONE_PORTRAIT_MAX_WIDTH,
  isPhonePortrait,
} from "../viewportTier";

const overlayCssPath = join(process.cwd(), "src/components/ui/Overlay.module.css");
const overlayCss = readFileSync(overlayCssPath, "utf8");

const PHONE_GATE = "@media (max-width: 767px) and (orientation: portrait)";

describe("Task 4.0 phone portrait CSS foundation", () => {
  it("defines the phone-only portrait gate aligned with viewportTier", () => {
    expect(PHONE_PORTRAIT_MAX_WIDTH).toBe(767);
    expect(overlayCss).toContain(PHONE_GATE);
  });

  it("keeps legacy portrait rules for tablet (unchanged selectors)", () => {
    expect(overlayCss).toMatch(/@media \(orientation: portrait\) \{\s*\n\s*\.panel \{/);
    expect(overlayCss).not.toMatch(
      /@media \(max-width: 767px\) and \(orientation: portrait\) \{\s*\n\s*\.panel \{/,
    );
  });

  it("documents foundation custom properties on .overlay inside the phone gate", () => {
    const gateIndex = overlayCss.indexOf(PHONE_GATE);
    expect(gateIndex).toBeGreaterThan(-1);
    const afterGate = overlayCss.slice(gateIndex);
    expect(afterGate).toMatch(/\.overlay\s*\{[\s\S]*--phone-nav-bottom/);
    expect(afterGate).toMatch(/--phone-sheet-max-height:\s*min\(40vh,\s*270px\)/);
    expect(afterGate).toMatch(/--phone-back-top:/);
    expect(afterGate).toMatch(/--phone-sheet-padding-inline:\s*22px/);
  });

  it("applies the phone gate only to ≤767 portrait widths (viewportTier parity)", () => {
    for (const [w, h] of PHASE3_PHONE_PORTRAIT_VIEWPORTS) {
      expect(isPhonePortrait(w, h)).toBe(true);
      expect(w).toBeLessThanOrEqual(PHONE_PORTRAIT_MAX_WIDTH);
    }

    for (const [w, h] of PHASE3_FROZEN_TABLET_PORTRAIT) {
      expect(isPhonePortrait(w, h)).toBe(false);
    }

    for (const [w, h] of [...PHASE3_FROZEN_DESKTOP, ...PHASE3_FROZEN_LANDSCAPE_PHONE]) {
      expect(isPhonePortrait(w, h)).toBe(false);
    }
  });
});