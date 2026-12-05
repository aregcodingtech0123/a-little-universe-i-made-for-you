import { describe, expect, it } from "vitest";
import { COMPUTER_WINDOW_MIN, computerWindowFontSize, computerWindowRect } from "../windowLayout";

const SIZES: [number, number][] = [[320, 568], [375, 667], [390, 844], [430, 932], [768, 1024], [1440, 900], [1920, 1080]];

describe("computer window layout", () => {
  it("lies inside the viewport at every size, with a safe edge", () => {
    for (const [w, h] of SIZES) {
      const r = computerWindowRect(w, h);
      expect(r.x, `${w}x${h}`).toBeGreaterThanOrEqual(8 - 1e-6);
      expect(r.y, `${w}x${h}`).toBeGreaterThanOrEqual(8 - 1e-6);
      expect(r.x + r.width, `${w}x${h}`).toBeLessThanOrEqual(w - 8 + 1e-6);
      expect(r.y + r.height, `${w}x${h}`).toBeLessThanOrEqual(h - 8 + 1e-6);
    }
  });

  it("is a 4:3 screen, large enough to use", () => {
    for (const [w, h] of SIZES) {
      const r = computerWindowRect(w, h);
      expect(r.width / r.height, `${w}x${h}`).toBeGreaterThan(1.25);
      expect(r.width / r.height, `${w}x${h}`).toBeLessThan(1.45);
      expect(r.width, `${w}x${h}`).toBeGreaterThanOrEqual(Math.min(COMPUTER_WINDOW_MIN.width, w - 16));
      expect(r.height, `${w}x${h}`).toBeGreaterThanOrEqual(Math.min(COMPUTER_WINDOW_MIN.height, h - 16));
    }
  });

  it("stays clear of the title and the Back control on phones", () => {
    for (const [w, h] of SIZES.filter(([a, b]) => b >= a)) {
      expect(computerWindowRect(w, h).y, `${w}x${h}`).toBeGreaterThanOrEqual(116 - 1);
    }
  });

  it("is centred horizontally (the monitor is in the middle of the frame)", () => {
    for (const [w, h] of SIZES) {
      const r = computerWindowRect(w, h);
      expect(r.x + r.width / 2, `${w}x${h}`).toBeCloseTo(w / 2, 0);
    }
  });

  it("is a few pixels around the glass, not the whole frame, on a desktop", () => {
    const r = computerWindowRect(1440, 900);
    expect(r.width).toBeLessThan(1440 * 0.7);
    expect(r.height).toBeLessThan(900 * 0.9);
  });

  it("gives the interior a readable base font size", () => {
    for (const [w, h] of SIZES) {
      const size = computerWindowFontSize(computerWindowRect(w, h));
      expect(size).toBeGreaterThanOrEqual(11);
      expect(size).toBeLessThanOrEqual(22);
    }
    expect(computerWindowFontSize({ x: 0, y: 0, width: 4000, height: 3000 })).toBe(22);
    expect(computerWindowFontSize({ x: 0, y: 0, width: 100, height: 75 })).toBe(11);
  });
});
