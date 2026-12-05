import { describe, expect, it } from "vitest";
import { heartEyesFrame, heartEyesMorph, heartIrisScale } from "../heartEyes";
import { HEART_EYE_WIDTH } from "../model";

describe("heartEyes gesture", () => {
  it("ramps in, holds through the middle, and returns to zero", () => {
    const start = heartEyesFrame(0);
    const hold = heartEyesFrame(0.5);
    const end = heartEyesFrame(1);
    expect(start.heartEye).toBe(0);
    expect(hold.heartEye).toBeGreaterThan(0.9);
    expect(end.heartEye).toBe(0);
  });

  it("replaces iris visibility while hearts are up", () => {
    const peak = heartEyesMorph(heartEyesFrame(0.5).heartEye);
    expect(peak.heartVis).toBeGreaterThan(0.85);
    expect(peak.irisVis).toBeLessThan(0.12);
  });

  it("scales hearts to configured width at peak", () => {
    const f = heartEyesFrame(0.5);
    const w = heartIrisScale(f.heartEye, f.heartBeat);
    expect(w).toBeGreaterThan(HEART_EYE_WIDTH * 0.9);
    expect(w).toBeLessThan(HEART_EYE_WIDTH * 1.15);
  });

  it("after the gesture, morph values are fully off", () => {
    const after = heartEyesMorph(heartEyesFrame(1).heartEye);
    expect(after.heartVis).toBeLessThan(0.02);
    expect(after.irisVis).toBeGreaterThan(0.99);
  });
});