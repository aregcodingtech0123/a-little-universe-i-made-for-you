import { describe, expect, it } from "vitest";
import { buildCorverdeBodyGeometry } from "../model";
import { MOUTH_HALF_WIDTH, MOUTH_Y, buildMouthOGeometry, buildSmileMouthGeometry } from "../mouthGeometry";
import { probeFrontSurfaceZ } from "../bodyGeometry";

describe("corverde mouth geometry", () => {
  it("builds finite smile and O meshes", () => {
    const smile = buildSmileMouthGeometry();
    const mouthO = buildMouthOGeometry();
    for (const geo of [smile, mouthO]) {
      const pos = geo.getAttribute("position");
      for (let i = 0; i < pos.count; i++) {
        expect(Number.isFinite(pos.getX(i))).toBe(true);
        expect(Number.isFinite(pos.getY(i))).toBe(true);
        expect(Number.isFinite(pos.getZ(i))).toBe(true);
      }
      geo.dispose();
    }
  });

  it("sits on the front shell slightly below the eyes", () => {
    const body = buildCorverdeBodyGeometry();
    const smile = buildSmileMouthGeometry();
    const pos = smile.getAttribute("position");
    let minX = Infinity;
    let maxX = -Infinity;
    let maxZ = -Infinity;
    for (let i = 0; i < pos.count; i++) {
      minX = Math.min(minX, pos.getX(i));
      maxX = Math.max(maxX, pos.getX(i));
      maxZ = Math.max(maxZ, pos.getZ(i));
    }
    const span = maxX - minX;
    expect(span).toBeGreaterThan(MOUTH_HALF_WIDTH * 1.4);
    expect(span).toBeLessThan(MOUTH_HALF_WIDTH * 2.6);
    const shellZ = probeFrontSurfaceZ(body, 0, MOUTH_Y);
    expect(shellZ).not.toBeNull();
    expect(maxZ).toBeLessThanOrEqual(shellZ! + 0.001);
    expect(maxZ).toBeGreaterThan(shellZ! - 0.003);
    body.dispose();
    smile.dispose();
  });

  it("O mouth is compact and centred", () => {
    const mouthO = buildMouthOGeometry();
    const pos = mouthO.getAttribute("position");
    let cx = 0;
    let cz = 0;
    for (let i = 0; i < pos.count; i++) {
      cx += pos.getX(i);
      cz += pos.getZ(i);
    }
    cx /= pos.count;
    cz /= pos.count;
    expect(Math.abs(cx)).toBeLessThan(0.003);
    expect(Math.abs(cz)).toBeGreaterThan(0.02);
    mouthO.dispose();
  });
});