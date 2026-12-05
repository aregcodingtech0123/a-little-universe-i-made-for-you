import { describe, expect, it } from "vitest";
import { BLINK_MIN_SCALE, LID_MIN_SCALE } from "@/components/scene/corverde/animator";
import { COLORS, EYE_R, HEART_EYE_WIDTH, miniHeartShape } from "@/components/scene/corverde/model";
import { GESTURE_TIME } from "../types";

const luma = (c: { r: number; g: number; b: number }) => 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;

describe("soft blink", () => {
  it("never closes the eyes to a line", () => {
    expect(BLINK_MIN_SCALE).toBeGreaterThanOrEqual(0.35);
    expect(BLINK_MIN_SCALE).toBeLessThan(1);
    expect(LID_MIN_SCALE).toBeGreaterThanOrEqual(0.3);
    expect(LID_MIN_SCALE).toBeLessThanOrEqual(BLINK_MIN_SCALE);
  });
});

describe("heart eyes", () => {
  it("are much lighter than the body and the normal iris palette", () => {
    expect(luma(COLORS.heartEye)).toBeGreaterThan(luma(COLORS.emerald) * 2);
  });

  it("fit inside the sclera, which is about 2 × EYE_R wide", () => {
    expect(HEART_EYE_WIDTH).toBeGreaterThan(EYE_R); // recognisable, not a dot
    expect(HEART_EYE_WIDTH).toBeLessThan(EYE_R * 1.6); // white left around it
  });

  it("use a heart that points down (lobes up, tip below)", () => {
    const pts = miniHeartShape().getPoints(32);
    const topY = Math.max(...pts.map((p) => p.y));
    const bottom = pts.reduce((a, p) => (p.y < a.y ? p : a));
    expect(topY).toBeGreaterThan(0.4);
    expect(Math.abs(bottom.x)).toBeLessThan(0.2); // the tip is on the centre line, at the bottom
  });

  it("the entrance pop has a duration the behaviour layer can wait for", () => {
    expect(GESTURE_TIME.popIn).toBeGreaterThan(0.5);
  });
});
