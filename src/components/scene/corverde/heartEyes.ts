import { MathUtils } from "three";
import { HEART_EYE_WIDTH } from "./model";

/** Gesture progress `0…1` for the `heartEyes` cue (matches animator envelope). */
export interface HeartEyesFrame {
  heartWiden: number;
  heartEye: number;
  heartBeat: number;
}

export function heartEyesFrame(progress: number): HeartEyesFrame {
  const gp = MathUtils.clamp(progress, 0, 1);
  const heartEye = MathUtils.smoothstep(gp, 0.1, 0.3) * (1 - MathUtils.smoothstep(gp, 0.74, 0.92));
  return {
    heartWiden: MathUtils.smoothstep(gp, 0, 0.12) * (1 - MathUtils.smoothstep(gp, 0.8, 1)),
    heartEye,
    heartBeat: Math.sin(gp * Math.PI * 7) * 0.045 * MathUtils.smoothstep(heartEye, 0.9, 1),
  };
}

export function heartEyesMorph(heartMorph: number) {
  const m = MathUtils.clamp(heartMorph, 0, 1);
  return {
    heartVis: MathUtils.smoothstep(m, 0.08, 0.9),
    irisVis: Math.max(0, 1 - MathUtils.smoothstep(m, 0.15, 0.85)),
    closeGate: 1 - MathUtils.smoothstep(m, 0, 0.3),
  };
}

/** Width scale for heart iris meshes at full morph (metres). */
export function heartIrisScale(heartMorph: number, heartBeat: number): number {
  const { heartVis } = heartEyesMorph(heartMorph);
  return Math.max(0.0001, HEART_EYE_WIDTH * heartVis * (1 + heartBeat));
}