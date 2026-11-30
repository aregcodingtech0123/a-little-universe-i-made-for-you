import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { photoRect } from "../photoLayout";
import { PHASE3_PHONE_PORTRAIT_VIEWPORTS, PHASE3_FROZEN_DESKTOP, PHASE3_FROZEN_LANDSCAPE_PHONE } from "../viewportTier";

const photosCss = readFileSync(join(process.cwd(), "src/components/ui/photos/Photos.module.css"), "utf8");
const photoLayoutTs = readFileSync(join(process.cwd(), "src/lib/photoLayout.ts"), "utf8");

const PHONE_GATE = "@media (max-width: 767px) and (orientation: portrait)";

describe("Task 4.5.4 phone held-photo CSS", () => {
  it("scopes held-photo polish to the phone portrait gate", () => {
    expect(photosCss).toContain("Task 4.5.4");
    const block = photosCss.slice(photosCss.indexOf("Task 4.5.4"));
    expect(block).toContain(PHONE_GATE);
    expect(block).toMatch(/\.caption/);
    expect(block).toMatch(/\.back/);
    expect(block).toMatch(/\.pill\s*\{/);
    expect(block).not.toMatch(/\.grid/);
  });

  it("uses responsive caption clamp tied to --w", () => {
    const block = photosCss.slice(photosCss.indexOf("Task 4.5.4"));
    expect(block).toMatch(/\.caption[\s\S]*clamp\(12px,\s*calc\(var\(--w\) \* 0\.08\),\s*24px\)/);
    expect(block).toMatch(/overflow-wrap:\s*break-word/);
  });

  it("preserves back-note scroll container and overscroll containment", () => {
    const block = photosCss.slice(photosCss.indexOf("Task 4.5.4"));
    expect(block).toMatch(/\.back[\s\S]*overscroll-behavior:\s*contain/);
    expect(block).toMatch(/data-more="true"/);
  });

  it("keeps PhotoPill at least 48px tall and above nav (4.5.2.1 offsets untouched)", () => {
    expect(photosCss).toMatch(/\.pillWrap[\s\S]*\+ 171px \+ 8px/);
    expect(photosCss).toMatch(/\.pillWrap[\s\S]*\+ 160px \+ 8px/);
    const block = photosCss.slice(photosCss.indexOf("Task 4.5.4"));
    expect(block).toMatch(/min-height:\s*48px/);
    const phonePillShort = photosCss.match(
      /@media \(max-width: 767px\) and \(orientation: portrait\) and \(max-height: 600px\)[\s\S]*?\.pillWrap[\s\S]*?bottom:\s*calc/,
    );
    expect(phonePillShort).toBeTruthy();
  });

  it("leaves Task 4.5.3 grid rules intact", () => {
    const gridBlock = photosCss.slice(photosCss.indexOf("Task 4.5.3"));
    const heldStart = gridBlock.indexOf("Task 4.5.4");
    const gridOnly = gridBlock.slice(0, heldStart);
    expect(gridOnly).toMatch(/repeat\(3,\s*minmax\(44px,\s*1fr\)\)/);
  });

  it("does not apply held-photo caption rules outside the phone gate", () => {
    const beforeHeld = photosCss.slice(0, photosCss.indexOf("Task 4.5.4"));
    expect(beforeHeld).toMatch(/\.caption[\s\S]*clamp\(18px,\s*calc\(var\(--w\) \* 0\.075\),\s*30px\)/);
    expect(beforeHeld).not.toContain("Task 4.5.4");
  });

  it("does not change photoLayout calculations", () => {
    expect(photoLayoutTs).toContain("phonePhotoTopReserve");
    expect(photoLayoutTs).toContain("phonePhotoBottomReserve");
    expect(photoLayoutTs).not.toContain("Task 4.5.4");
    const reference320 = photoRect(320, 568);
    expect(reference320.width).toBeCloseTo(164.1667, 2);
    expect(reference320.height).toBeCloseTo(197, 0);
  });

  it.each(PHASE3_PHONE_PORTRAIT_VIEWPORTS)("photoRect still in viewport at %ix%i", (width, height) => {
    const rect = photoRect(width, height);
    expect(rect.x).toBeGreaterThanOrEqual(0);
    expect(rect.y + rect.height).toBeLessThanOrEqual(height);
  });

  it("tablet and desktop layout tiers unchanged", () => {
    for (const [w, h] of [...PHASE3_FROZEN_DESKTOP, PHASE3_FROZEN_LANDSCAPE_PHONE[0], [768, 1024] as const]) {
      const rect = photoRect(w, h);
      expect(rect.width).toBeGreaterThan(0);
      expect(rect.height).toBeGreaterThan(0);
    }
  });
});