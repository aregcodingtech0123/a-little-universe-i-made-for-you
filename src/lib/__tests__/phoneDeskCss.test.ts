import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const overlayCss = readFileSync(join(process.cwd(), "src/components/ui/Overlay.module.css"), "utf8");
const readerCss = readFileSync(join(process.cwd(), "src/components/ui/desk/Reader.module.css"), "utf8");

const PHONE_GATE = "@media (max-width: 767px) and (orientation: portrait)";

describe("Task 4.2 phone desk CSS gates", () => {
  it("scopes desk panel rules to the phone portrait gate in Overlay", () => {
    expect(overlayCss).toContain("Task 4.2");
    const block = overlayCss.slice(overlayCss.indexOf("Task 4.2"));
    expect(block).toContain(PHONE_GATE);
    expect(block).toMatch(/\.panel\[data-for="desk"\]/);
    expect(block).toMatch(/var\(--phone-sheet-max-height\)/);
    expect(overlayCss).not.toMatch(
      /@media \(orientation: portrait\) \{\s*\n\s*\.panel\[data-for="desk"\]/,
    );
  });

  it("scopes reader rules to the phone portrait gate in Reader.module.css", () => {
    expect(readerCss).toContain("Task 4.2");
    const block = readerCss.slice(readerCss.indexOf("Task 4.2"));
    expect(block).toContain(PHONE_GATE);
    expect(block).toMatch(/\.letter\s*\{/);
    expect(block).toMatch(/\.ruled\s*\{/);
    expect(block).toMatch(/\.entry\s*\{[\s\S]*min-height:\s*44px/);
  });
});