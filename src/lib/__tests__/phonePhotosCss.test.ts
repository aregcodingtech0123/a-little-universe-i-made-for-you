import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { PHOTOS } from "../photoWall";
import { PHASE3_PHONE_PORTRAIT_VIEWPORTS } from "../viewportTier";

const overlayCss = readFileSync(join(process.cwd(), "src/components/ui/Overlay.module.css"), "utf8");
const photosCss = readFileSync(join(process.cwd(), "src/components/ui/photos/Photos.module.css"), "utf8");
const overlayTsx = readFileSync(join(process.cwd(), "src/components/ui/Overlay.tsx"), "utf8");

const PHONE_GATE = "@media (max-width: 767px) and (orientation: portrait)";

describe("Task 4.5.3 phone photo wall CSS gates", () => {
  it("scopes photo panel rules to the phone portrait gate in Overlay", () => {
    expect(overlayCss).toContain("Task 4.5.3");
    const block = overlayCss.slice(overlayCss.indexOf("Task 4.5.3"));
    expect(block).toContain(PHONE_GATE);
    expect(block).toMatch(/\.panel\[data-for="photos"\]/);
    expect(block).toMatch(/var\(--phone-sheet-max-height\)/);
    expect(block).toMatch(/overscroll-behavior:\s*contain/);
    expect(block).toMatch(/overflow-x:\s*hidden/);
    expect(block).toMatch(/var\(--phone-sheet-max-height-photos-short\)/);
  });

  it("defines short-phone photo sheet height token", () => {
    expect(overlayCss).toContain("--phone-sheet-max-height-photos-short: 210px");
  });

  it("scopes 3×3 grid rules to the phone portrait gate in Photos.module.css", () => {
    expect(photosCss).toContain("Task 4.5.3");
    const block = photosCss.slice(photosCss.indexOf("Task 4.5.3"));
    expect(block).toContain(PHONE_GATE);
    expect(block).toMatch(/repeat\(3,\s*minmax\(44px,\s*1fr\)\)/);
    expect(block).toMatch(/min-height:\s*44px/);
    expect(block).toMatch(/min-width:\s*44px/);
  });

  it("keeps nine photo buttons in data order", () => {
    expect(PHOTOS).toHaveLength(9);
    expect(PHOTOS.map((p) => p.id)).toEqual([
      "p1",
      "p2",
      "p3",
      "p4",
      "p5",
      "p6",
      "p7",
      "p8",
      "p9",
    ]);
  });

  it("does not widen photo panel rules outside the phone gate", () => {
    expect(overlayCss).not.toMatch(
      /@media \(orientation: portrait\) \{\s*\n\s*\.panel\[data-for="photos"\]/,
    );
    for (const [w] of PHASE3_PHONE_PORTRAIT_VIEWPORTS) {
      expect(w).toBeLessThanOrEqual(767);
    }
  });

  it("does not change tablet-only portrait panel base selectors for photos", () => {
    const beforeTask = overlayCss.slice(0, overlayCss.indexOf("Task 4.5.3"));
    expect(beforeTask).toMatch(/@media \(orientation: portrait\) \{\s*\n\s*\.panel \{/);
    expect(beforeTask).not.toMatch(/\.panel\[data-for="photos"\]/);
  });

  it("preserves photoOut panel hide logic in Overlay", () => {
    expect(overlayTsx).toMatch(
      /const photoOut = selected === "photos" && \(photos\.stage > 0 \|\| photos\.settled > 0\)/,
    );
    expect(overlayTsx).toMatch(/panelVisible = panelOpen && !readable && !bookInHand && !drawerOut && !photoOut/);
    expect(overlayTsx).toMatch(/data-visible=\{panelVisible\}/);
  });
});