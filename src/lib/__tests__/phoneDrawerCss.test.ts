import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { PHASE3_PHONE_PORTRAIT_VIEWPORTS } from "../viewportTier";

const overlayCss = readFileSync(join(process.cwd(), "src/components/ui/Overlay.module.css"), "utf8");
const drawerCss = readFileSync(join(process.cwd(), "src/components/ui/drawer/Drawer.module.css"), "utf8");
const overlayTsx = readFileSync(join(process.cwd(), "src/components/ui/Overlay.tsx"), "utf8");

const PHONE_GATE = "@media (max-width: 767px) and (orientation: portrait)";

describe("Task 4.6.2 phone drawer panel CSS gates", () => {
  it("scopes drawer panel rules to the phone portrait gate in Overlay", () => {
    expect(overlayCss).toContain("Task 4.6.2");
    const block = overlayCss.slice(overlayCss.indexOf("Task 4.6.2"));
    expect(block).toContain(PHONE_GATE);
    expect(block).toMatch(/\.panel\[data-for="drawer"\]/);
    expect(block).toMatch(/var\(--phone-sheet-max-height\)/);
    expect(block).toMatch(/overscroll-behavior:\s*contain/);
    expect(block).toMatch(/overflow-x:\s*hidden/);
  });

  it("scopes drawer control typography to the phone portrait gate in Drawer.module.css", () => {
    expect(drawerCss).toContain("Task 4.6.2");
    const block = drawerCss.slice(drawerCss.indexOf("Task 4.6.2"));
    expect(block).toContain(PHONE_GATE);
    expect(block).toMatch(/\.copy\s*\{/);
    expect(block).toMatch(/\.action\s*\{[\s\S]*min-height:\s*48px/);
  });

  it("does not widen drawer panel rules outside the phone gate", () => {
    expect(overlayCss).not.toMatch(
      /@media \(orientation: portrait\) \{\s*\n\s*\.panel\[data-for="drawer"\]/,
    );
    for (const [w] of PHASE3_PHONE_PORTRAIT_VIEWPORTS) {
      expect(w).toBeLessThanOrEqual(767);
    }
  });

  it("preserves drawerOut panel hide logic in Overlay", () => {
    expect(overlayTsx).toMatch(
      /const drawerOut = selected === "drawer" && \(drawer\.stage >= 2 \|\| drawer\.settled >= 2\)/,
    );
    expect(overlayTsx).toMatch(/shown === "drawer" \? \(/);
    expect(overlayTsx).toMatch(/<DrawerControls/);
  });
});

describe("Task 4.6.5 phone drawer note CSS gates", () => {
  const start = drawerCss.indexOf("Task 4.6.5");
  const block = drawerCss.slice(start, drawerCss.indexOf("prefers-reduced-motion", start));

  it("restores the compact note's type size only inside the phone portrait gate", () => {
    expect(start).toBeGreaterThan(-1);
    expect(block).toContain(PHONE_GATE);
    expect(block).toMatch(/\[data-compact="true"\]\s+\.noteBody\s*\{[^}]*font-size:\s*1em/);
  });

  it("keeps the base compact note rules (0.92em type, tight spacing) for short landscape screens", () => {
    const base = drawerCss.slice(0, start);
    expect(base).toMatch(/\[data-compact="true"\] \.noteBody \{\s*font-size:\s*0\.92em;/);
    expect(base).toMatch(/\[data-compact="true"\] \.note \{\s*padding:\s*16px 20px;/);
  });

  it("does not change the note's shared rectangle or interaction markup", () => {
    expect(block).not.toMatch(/(?:^|\n)\s*(?:height|width|top|left|position)\s*:/);
  });
});
