import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { PHASE3_PHONE_PORTRAIT_VIEWPORTS } from "../viewportTier";

const overlayCss = readFileSync(join(process.cwd(), "src/components/ui/Overlay.module.css"), "utf8");
const windowCss = readFileSync(join(process.cwd(), "src/components/ui/window/Window.module.css"), "utf8");

const PHONE_GATE = "@media (max-width: 767px) and (orientation: portrait)";

describe("Task 4.4 phone window CSS gates", () => {
  it("scopes window panel rules to the phone portrait gate in Overlay", () => {
    expect(overlayCss).toContain("Task 4.4");
    const block = overlayCss.slice(overlayCss.indexOf("Task 4.4"));
    expect(block).toContain(PHONE_GATE);
    expect(block).toMatch(/\.panel\[data-for="window"\]/);
    expect(block).toMatch(/var\(--phone-sheet-max-height\)/);
    expect(block).toMatch(/overscroll-behavior:\s*contain/);
  });

  it("scopes window control rules to the phone portrait gate in Window.module.css", () => {
    expect(windowCss).toContain("Task 4.4");
    const block = windowCss.slice(windowCss.indexOf("Task 4.4"));
    expect(block).toContain(PHONE_GATE);
    expect(block).toMatch(/\.atmBtn/);
    expect(block).toMatch(/min-height:\s*44px/);
    expect(block).toMatch(/\.msgBtn/);
    expect(block).toMatch(/\.notePaper/);
  });

  it("does not widen window rules outside the phone gate", () => {
    for (const [w] of PHASE3_PHONE_PORTRAIT_VIEWPORTS) {
      expect(w).toBeLessThanOrEqual(767);
    }
    const portraitOnlyWindow = overlayCss.match(
      /@media \(orientation: portrait\) \{\s*\n\s*\.panel\[data-for="window"\]/,
    );
    expect(portraitOnlyWindow).toBeFalsy();
  });
});