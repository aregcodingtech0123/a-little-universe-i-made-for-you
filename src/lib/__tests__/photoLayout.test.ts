import { describe, expect, it } from "vitest";
import { besidePage, pageRect } from "@/lib/corverde/anchors";
import {
  PHONE_BACK_MIN_OUTER_HEIGHT,
  PHONE_BACK_TO_CARD_GAP,
  PHONE_BACK_TOP,
  phoneBackOuterHeight,
  photoRect,
  phonePhotoBottomReserve,
  phonePhotoTopReserve,
} from "../photoLayout";
import { POLAROID } from "../photoWall";
import { isPhonePortrait, isTabletPortrait, PHASE3_PHONE_PORTRAIT_VIEWPORTS } from "../viewportTier";

const DESKTOP_REGRESSION: ReadonlyArray<readonly [number, number]> = [
  [1024, 768],
  [1280, 800],
  [1440, 900],
  [1920, 1080],
];

const OTHER_REGRESSION: ReadonlyArray<readonly [number, number]> = [
  [768, 1024],
  [844, 390],
];

function assertWithinViewport(rect: Rect, width: number, height: number) {
  expect(rect.x).toBeGreaterThanOrEqual(0);
  expect(rect.y).toBeGreaterThanOrEqual(0);
  expect(rect.width).toBeGreaterThan(0);
  expect(rect.height).toBeGreaterThan(0);
  expect(rect.x + rect.width).toBeLessThanOrEqual(width);
  expect(rect.y + rect.height).toBeLessThanOrEqual(height);
}

type Rect = { x: number; y: number; width: number; height: number };

function legacyPhotoRect(width: number, height: number): Rect {
  const portrait = height >= width;
  const top = portrait ? 124 : 24;
  const free = Math.max(120, height - top - 96);
  let w = portrait ? Math.min(360, width - 48) : Math.min(440, width * 0.4);
  let h = w * POLAROID.ratio;
  if (h > free) {
    h = free;
    w = h / POLAROID.ratio;
  }
  return { x: (width - w) / 2, y: top + (free - h) / 2, width: w, height: h };
}

describe("photoRect layout contract", () => {
  describe("Task 4.5.2.1 phone portrait", () => {
    it.each(PHASE3_PHONE_PORTRAIT_VIEWPORTS)("bounds %ix%i", (width, height) => {
      const rect = photoRect(width, height);
      assertWithinViewport(rect, width, height);
      expect(isPhonePortrait(width, height)).toBe(true);
    });

    it.each(PHASE3_PHONE_PORTRAIT_VIEWPORTS)("top reserve from Back foot + gap %ix%i", (width, height) => {
      const rect = photoRect(width, height);
      const top = phonePhotoTopReserve(width);
      const bottom = phonePhotoBottomReserve(height);
      const backBottom = PHONE_BACK_TOP + phoneBackOuterHeight(width);
      expect(top).toBe(backBottom + PHONE_BACK_TO_CARD_GAP);
      expect(rect.y).toBeGreaterThanOrEqual(top);
      expect(rect.y).toBeGreaterThanOrEqual(backBottom + PHONE_BACK_TO_CARD_GAP);
      expect(rect.y + rect.height).toBeLessThanOrEqual(height - bottom + 0.001);
    });

    it.each(PHASE3_PHONE_PORTRAIT_VIEWPORTS)("aspect ratio and centre %ix%i", (width, height) => {
      const rect = photoRect(width, height);
      expect(rect.height / rect.width).toBeCloseTo(POLAROID.ratio, 5);
      expect(rect.x).toBeCloseTo((width - rect.width) / 2, 5);
    });

    it("minimum gap between Back bottom and card top on 320×568", () => {
      const width = 320;
      const height = 568;
      const rect = photoRect(width, height);
      const backBottom = PHONE_BACK_TOP + phoneBackOuterHeight(width);
      expect(rect.y - backBottom).toBeGreaterThanOrEqual(PHONE_BACK_TO_CARD_GAP);
    });

    it("short-phone card shrinks within band (320×568)", () => {
      const width = 320;
      const height = 568;
      const rect = photoRect(width, height);
      const top = phonePhotoTopReserve(width);
      const bottom = phonePhotoBottomReserve(height);
      const free = height - top - bottom;
      expect(rect.height).toBeLessThanOrEqual(free + 0.001);
      expect(rect.height).toBeLessThan(320);
    });

    it("reference rect on 320×568 (Task 4.5.2.1)", () => {
      const rect = photoRect(320, 568);
      expect(phonePhotoTopReserve(320)).toBe(120);
      expect(phonePhotoBottomReserve(568)).toBe(251);
      expect(rect.y).toBe(120);
      expect(rect.height).toBeCloseTo(197, 5);
      expect(rect.width).toBeCloseTo(164.1667, 3);
      expect(rect.x).toBeCloseTo(77.9167, 3);
    });

    it("phone bottom reserve tiers", () => {
      expect(phonePhotoBottomReserve(568)).toBe(251);
      expect(phonePhotoBottomReserve(844)).toBe(252);
    });

    it("Back-control clearance uses at least min-height on wide phones", () => {
      expect(phoneBackOuterHeight(390)).toBe(PHONE_BACK_MIN_OUTER_HEIGHT);
      expect(phonePhotoTopReserve(390)).toBe(PHONE_BACK_TOP + PHONE_BACK_MIN_OUTER_HEIGHT + PHONE_BACK_TO_CARD_GAP);
    });

    it("390×844 reference (taller band, less shrink)", () => {
      const rect = photoRect(390, 844);
      const top = phonePhotoTopReserve(390);
      const bottom = phonePhotoBottomReserve(844);
      const free = 844 - top - bottom;
      expect(rect.height).toBeCloseTo(Math.min(342 * POLAROID.ratio, free), 1);
      assertWithinViewport(rect, 390, 844);
    });
  });

  describe("Task 4.5.1 non-phone regression (frozen)", () => {
    it.each([...OTHER_REGRESSION, ...DESKTOP_REGRESSION])("matches legacy formula %ix%i", (width, height) => {
      expect(isPhonePortrait(width, height)).toBe(false);
      const rect = photoRect(width, height);
      const legacy = legacyPhotoRect(width, height);
      expect(rect).toEqual(legacy);
      assertWithinViewport(rect, width, height);
    });

    it("tablet portrait uses 124px top", () => {
      expect(isTabletPortrait(768, 1024)).toBe(true);
      const rect = photoRect(768, 1024);
      expect(rect.y).toBeGreaterThanOrEqual(124);
    });

    it("desktop reference 1024×768 and 1920×1080", () => {
      const tabletLandscape = photoRect(1024, 768);
      expect(tabletLandscape.x).toBeCloseTo(307.2, 5);
      expect(tabletLandscape.y).toBeCloseTo(102.24, 5);
      expect(tabletLandscape.width).toBeCloseTo(409.6, 5);
      expect(tabletLandscape.height).toBeCloseTo(491.52, 5);

      expect(photoRect(1920, 1080)).toEqual({ x: 740, y: 240, width: 440, height: 528 });
    });
  });

  describe("Corverde pageRect / besidePage", () => {
    it("pageRect(photo) matches photoRect", () => {
      for (const [w, h] of [...PHASE3_PHONE_PORTRAIT_VIEWPORTS, ...DESKTOP_REGRESSION]) {
        expect(pageRect("photo", w, h)).toEqual(photoRect(w, h));
      }
    });

    it("besidePage(photo) returns in-bounds position or null", () => {
      for (const [w, h] of [...PHASE3_PHONE_PORTRAIT_VIEWPORTS, ...DESKTOP_REGRESSION]) {
        const spot = besidePage("photo", w, h, 22);
        if (!spot) continue;
        const half = spot.size / 2;
        expect(spot.x - half).toBeGreaterThanOrEqual(0);
        expect(spot.x + half).toBeLessThanOrEqual(w);
        expect(spot.y - half).toBeGreaterThanOrEqual(0);
        expect(spot.y + half).toBeLessThanOrEqual(h);
      }
    });

    it("finds beside-room on 1920×1080", () => {
      expect(besidePage("photo", 1920, 1080, 22)).not.toBeNull();
    });
  });
});