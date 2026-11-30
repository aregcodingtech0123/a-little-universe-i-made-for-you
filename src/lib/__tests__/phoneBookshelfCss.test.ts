import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { PHASE3_PHONE_PORTRAIT_VIEWPORTS } from "../viewportTier";

const overlayCss = readFileSync(join(process.cwd(), "src/components/ui/Overlay.module.css"), "utf8");
const bookCss = readFileSync(join(process.cwd(), "src/components/ui/library/Book.module.css"), "utf8");

const PHONE_GATE = "@media (max-width: 767px) and (orientation: portrait)";

describe("Task 4.3 phone bookshelf CSS gates", () => {
  it("scopes bookshelf panel rules to the phone portrait gate in Overlay", () => {
    expect(overlayCss).toContain("Task 4.3");
    const block = overlayCss.slice(overlayCss.indexOf("Task 4.3"));
    expect(block).toContain(PHONE_GATE);
    expect(block).toMatch(/\.panel\[data-for="bookshelf"\]/);
    expect(block).toMatch(/var\(--phone-sheet-max-height-bookshelf-short\)/);
    expect(block).toMatch(/min-height:\s*44px/);
    expect(overlayCss).toMatch(/max-height:\s*245px/);
  });

  it("scopes book page rules to the phone portrait gate in Book.module.css", () => {
    expect(bookCss).toContain("Task 4.3");
    const block = bookCss.slice(bookCss.indexOf("Task 4.3"));
    expect(block).toContain(PHONE_GATE);
    expect(block).toMatch(/\.face\s*\{/);
  });

  it("keeps the short-phone bookshelf sheet at 245px", () => {
    const shortBlock = overlayCss.match(
      /@media \(orientation: portrait\) and \(max-height: 600px\)[\s\S]*?\.panel\[data-for="bookshelf"\][\s\S]*?max-height:\s*245px/,
    );
    expect(shortBlock).toBeTruthy();
    expect(overlayCss).toContain("--phone-sheet-max-height-bookshelf-short: 245px");
  });

  it("does not widen bookshelf rules outside the phone gate", () => {
    expect(overlayCss).not.toMatch(
      /@media \(orientation: portrait\) \{\s*\n\s*\.panel\[data-for="bookshelf"\]\s*\{[\s\S]*Task 4\.3/,
    );
    for (const [w] of PHASE3_PHONE_PORTRAIT_VIEWPORTS) {
      expect(w).toBeLessThanOrEqual(767);
    }
  });
});