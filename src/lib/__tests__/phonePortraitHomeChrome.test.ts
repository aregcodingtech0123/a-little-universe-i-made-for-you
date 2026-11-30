import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const overlayCssPath = join(process.cwd(), "src/components/ui/Overlay.module.css");
const overlayCss = readFileSync(overlayCssPath, "utf8");

const PHONE_GATE = "@media (max-width: 767px) and (orientation: portrait)";

describe("Task 4.1 phone portrait home chrome", () => {
  it("styles home chrome only inside the phone portrait gate", () => {
    const task41 = overlayCss.indexOf("Task 4.1");
    expect(task41).toBeGreaterThan(-1);
    const slice = overlayCss.slice(task41);
    expect(slice).toContain(PHONE_GATE);
    expect(slice).toMatch(/\.chips\s*\{[\s\S]*grid-template-columns:\s*repeat\(2,/);
    expect(slice).toMatch(/\.nav\s*\{[\s\S]*var\(--phone-nav-bottom\)/);
    expect(slice).toMatch(/\.back\s*\{[\s\S]*var\(--phone-back-top\)/);
  });

  it("does not restyle panels inside the phone gate", () => {
    expect(overlayCss).not.toMatch(
      /@media \(max-width: 767px\) and \(orientation: portrait\) \{\s*\n\s*\.panel \{/,
    );
  });

  it("keeps 44px minimum touch targets on chips and back", () => {
    const task41 = overlayCss.slice(overlayCss.indexOf("Task 4.1"));
    expect(task41).toMatch(/\.chip\s*\{[\s\S]*min-height:\s*44px/);
    expect(task41).toMatch(/\.back\s*\{[\s\S]*min-height:\s*44px/);
  });

  it("confines Task 4.1 layout selectors to the phone portrait gate", () => {
    const task41Start = overlayCss.indexOf("Task 4.1");
    expect(task41Start).toBeGreaterThan(-1);
  const after41 = overlayCss.slice(task41Start);
    const beforeReducedMotion = after41.indexOf("@media (prefers-reduced-motion");
    const task41Block = beforeReducedMotion > -1 ? after41.slice(0, beforeReducedMotion) : after41;
    expect(task41Block).toMatch(/@media \(max-width: 767px\) and \(orientation: portrait\)/);
    expect(task41Block).toMatch(/\.title\s*\{[\s\S]*position:\s*absolute/);
    expect(task41Block).not.toMatch(/@media \(orientation: portrait\) \{\s*\n\s*\.title\s*\{/);
    expect(overlayCss).not.toMatch(
      /@media \(orientation: landscape\)[^}]*\.title\s*\{[\s\S]*position:\s*absolute/,
    );
  });
});