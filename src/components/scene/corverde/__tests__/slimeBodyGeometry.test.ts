import { describe, expect, it } from "vitest";
import type { BufferAttribute } from "three";
import { BODY, buildCorverdeBodyGeometry } from "../model";
import {
  B_PEAK,
  closureScale,
  EYE_X,
  EYE_Y,
  EYE_Y_NORM,
  meteorRearProminence,
  N_THETA,
  probeFrontSurfaceZ,
  ringParamsAtYNorm,
  ringSelfIntersects,
} from "../bodyGeometry";

const allFinite = (pos: BufferAttribute) => {
  for (let i = 0; i < pos.count; i++) {
    if (!Number.isFinite(pos.getX(i)) || !Number.isFinite(pos.getY(i)) || !Number.isFinite(pos.getZ(i))) {
      return false;
    }
  }
  return true;
};

const meanHorizRadius = (pos: BufferAttribute, yMin: number, yMax: number) => {
  let sum = 0;
  let n = 0;
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    if (y < yMin || y > yMax) continue;
    sum += Math.hypot(pos.getX(i), pos.getZ(i));
    n++;
  }
  return n ? sum / n : 0;
};

function triangleAreas(geo: ReturnType<typeof buildCorverdeBodyGeometry>) {
  const pos = geo.getAttribute("position");
  const index = geo.getIndex()!;
  const areas: number[] = [];
  for (let f = 0; f < index.count; f += 3) {
    const ax = pos.getX(index.getX(f));
    const ay = pos.getY(index.getX(f));
    const az = pos.getZ(index.getX(f));
    const bx = pos.getX(index.getX(f + 1));
    const by = pos.getY(index.getX(f + 1));
    const bz = pos.getZ(index.getX(f + 1));
    const cx = pos.getX(index.getX(f + 2));
    const cy = pos.getY(index.getX(f + 2));
    const cz = pos.getZ(index.getX(f + 2));
    const abx = bx - ax;
    const aby = by - ay;
    const abz = bz - az;
    const acx = cx - ax;
    const acy = cy - ay;
    const acz = cz - az;
    const cxp = aby * acz - abz * acy;
    const cyp = abz * acx - abx * acz;
    const czp = abx * acy - aby * acx;
    areas.push(0.5 * Math.hypot(cxp, cyp, czp));
  }
  return areas;
}

function rearExtentAlongY(geo: ReturnType<typeof buildCorverdeBodyGeometry>) {
  const pos = geo.getAttribute("position");
  const buckets = new Map<number, number>();
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    const z = pos.getZ(i);
    if (z > -0.005) continue;
    const yn = Math.round(((y + BODY.halfHeight) / (BODY.halfHeight * 2)) * 100);
    const reach = -z;
    buckets.set(yn, Math.max(buckets.get(yn) ?? 0, reach));
  }
  return [...buckets.entries()].sort((a, b) => a[0] - b[0]);
}

describe("buildCorverdeBodyGeometry (meteor slime)", () => {
  it("produces only finite vertex positions and normals", () => {
    const geo = buildCorverdeBodyGeometry();
    const pos = geo.getAttribute("position") as BufferAttribute;
    const normals = geo.getAttribute("normal") as BufferAttribute;
    expect(allFinite(pos)).toBe(true);
    let good = 0;
    for (let i = 0; i < normals.count; i++) {
      const len = Math.hypot(normals.getX(i), normals.getY(i), normals.getZ(i));
      expect(Number.isFinite(len)).toBe(true);
      if (len > 0.35) good++;
    }
    expect(good / normals.count).toBeGreaterThan(0.98);
    geo.dispose();
  });

  it("has no degenerate triangles and outward-facing triangles", () => {
    const geo = buildCorverdeBodyGeometry();
    const areas = triangleAreas(geo);
    expect(areas.every((a) => a > 1e-10)).toBe(true);
    const pos = geo.getAttribute("position");
    const index = geo.getIndex()!;
    let outward = 0;
    for (let f = 0; f < index.count; f += 3) {
      const i0 = index.getX(f);
      const i1 = index.getX(f + 1);
      const i2 = index.getX(f + 2);
      const ax = pos.getX(i0);
      const ay = pos.getY(i0);
      const az = pos.getZ(i0);
      const abx = pos.getX(i1) - ax;
      const aby = pos.getY(i1) - ay;
      const abz = pos.getZ(i1) - az;
      const acx = pos.getX(i2) - ax;
      const acy = pos.getY(i2) - ay;
      const acz = pos.getZ(i2) - az;
      const nx = aby * acz - abz * acy;
      const ny = abz * acx - abx * acz;
      const nz = abx * acy - aby * acx;
      const mx = (pos.getX(i0) + pos.getX(i1) + pos.getX(i2)) / 3;
      const my = (pos.getY(i0) + pos.getY(i1) + pos.getY(i2)) / 3;
      const mz = (pos.getZ(i0) + pos.getZ(i1) + pos.getZ(i2)) / 3;
      if (nx * mx + ny * my + nz * mz > 0) outward++;
    }
    expect(outward / (index.count / 3)).toBeGreaterThan(0.95);
    geo.dispose();
  });

  it("matches BODY contracts (width, face, height, no legacy Y stretch)", () => {
    const geo = buildCorverdeBodyGeometry();
    geo.computeBoundingBox();
    const bb = geo.boundingBox!;
    const dx = bb.max.x - bb.min.x;
    const dz = bb.max.z - bb.min.z;
    expect(dx).toBeCloseTo(BODY.width, 2);
    expect(Math.max(dx, dz)).toBeCloseTo(BODY.width, 2);
    expect(bb.max.z).toBeGreaterThan(BODY.face * 0.88);
    expect(bb.max.z).toBeLessThan(BODY.face * 1.18);
    expect(bb.min.y).toBeCloseTo(-BODY.halfHeight, 2);
    expect(bb.max.y).toBeCloseTo(BODY.halfHeight, 2);
    geo.dispose();
  });

  it("has fuller lower body than upper crown", () => {
    const geo = buildCorverdeBodyGeometry();
    const pos = geo.getAttribute("position") as BufferAttribute;
    geo.computeBoundingBox();
    const bb = geo.boundingBox!;
    const h = bb.max.y - bb.min.y;
    const lower = meanHorizRadius(pos, bb.min.y + h * 0.08, bb.min.y + h * 0.38);
    const upper = meanHorizRadius(pos, bb.max.y - h * 0.22, bb.max.y - h * 0.02);
    expect(lower).toBeGreaterThan(upper * 0.92);
    geo.dispose();
  });

  it("has meteor rear prominence vs symmetric reference", () => {
    const geo = buildCorverdeBodyGeometry();
    expect(meteorRearProminence(geo)).toBeGreaterThan(0.0035);
    geo.dispose();
  });

  it("does not self-intersect key rings", () => {
    const yns = [0.16, 0.44, 0.59184, 0.74];
    for (const yn of yns) {
      expect(ringSelfIntersects(256, yn)).toBe(false);
    }
  });

  it("has one dominant rear maximum in the meteor band", () => {
    const geo = buildCorverdeBodyGeometry();
    const series = rearExtentAlongY(geo).filter(([yn]) => yn >= 30 && yn <= 50);
    let peaks = 0;
    for (let i = 1; i < series.length - 1; i++) {
      if (series[i][1] > series[i - 1][1] && series[i][1] > series[i + 1][1]) peaks++;
    }
    expect(peaks).toBeLessThanOrEqual(2);
    geo.dispose();
  });

  it("embeds eyes via ray probe at existing anchors", () => {
    const geo = buildCorverdeBodyGeometry();
    const zL = probeFrontSurfaceZ(geo, EYE_X, EYE_Y);
    const zR = probeFrontSurfaceZ(geo, -EYE_X, EYE_Y);
    const zC = probeFrontSurfaceZ(geo, 0, EYE_Y);
    expect(zL).not.toBeNull();
    expect(zR).not.toBeNull();
    expect(zL!).toBeGreaterThanOrEqual(0.0365);
    expect(zR!).toBeGreaterThanOrEqual(0.0365);
    expect(zC!).toBeLessThanOrEqual(0.0385);
    geo.dispose();
  });

  it("exposes meteor peak rear extent near design target", () => {
    const p = ringParamsAtYNorm(0.44);
    expect(p.cz - p.rear).toBeCloseTo(-0.0432, 2);
    expect(p.cz + p.front).toBeCloseTo(0.0365, 2);
  });

  describe("bottom closure and eye-height contour", () => {
    /**
     * Sharpest normal turn between vertically adjacent ring vertices, in degrees per mm of surface.
     * A crease is a lot of turn over a very short distance, so this flags creases and sliver
     * quads without flagging legitimate curvature (the belly roll, the meteor tail tip).
     */
    function maxBendRate(
      geo: ReturnType<typeof buildCorverdeBodyGeometry>,
      yMin: number,
      yMax: number,
      frontOnly: boolean,
    ) {
      const pos = geo.getAttribute("position");
      const nor = geo.getAttribute("normal");
      const rings = (pos.count - 2) / N_THETA; // the two extra vertices are the pole centres
      let worst = 0;
      for (let r = 0; r < rings - 1; r++) {
        for (let t = 0; t < N_THETA; t++) {
          if (frontOnly && !(t < N_THETA / 4 || t >= (3 * N_THETA) / 4)) continue;
          const a = r * N_THETA + t;
          const b = (r + 1) * N_THETA + t;
          const y = (pos.getY(a) + pos.getY(b)) / 2;
          if (y < yMin || y > yMax) continue;
          const d = nor.getX(a) * nor.getX(b) + nor.getY(a) * nor.getY(b) + nor.getZ(a) * nor.getZ(b);
          const deg = (Math.acos(Math.min(1, d)) * 180) / Math.PI;
          const mm =
            Math.hypot(pos.getX(a) - pos.getX(b), pos.getY(a) - pos.getY(b), pos.getZ(a) - pos.getZ(b)) * 1000;
          worst = Math.max(worst, deg / mm);
        }
      }
      return worst;
    }

    it("is a closed manifold: no open skirt, every edge shared by exactly two triangles", () => {
      const geo = buildCorverdeBodyGeometry();
      const index = geo.getIndex()!;
      const uses = new Map<string, number>();
      for (let f = 0; f < index.count; f += 3) {
        for (let k = 0; k < 3; k++) {
          const a = index.getX(f + k);
          const b = index.getX(f + ((k + 1) % 3));
          const key = a < b ? `${a}_${b}` : `${b}_${a}`;
          uses.set(key, (uses.get(key) ?? 0) + 1);
        }
      }
      expect([...uses.values()].filter((n) => n !== 2)).toEqual([]);
      geo.dispose();
    });

    it("has no normal spike at the base (cap and wall share smooth normals)", () => {
      const geo = buildCorverdeBodyGeometry();
      // The old cap fan was welded to ring 2 and bent its normal ~46 deg away from its neighbours
      // (about 24 deg/mm). Smooth curvature here peaks near 9 deg/mm.
      expect(maxBendRate(geo, -0.05, -0.03, false)).toBeLessThan(14);
      geo.dispose();
    });

    it("has no normal crease at eye height", () => {
      const geo = buildCorverdeBodyGeometry();
      // A linear eye-shaping tent peaked exactly at eye height, 0.3 mm from the next ring, and
      // flipped the lobe normals by ~28 deg (about 93 deg/mm). Smooth curvature peaks near 10 deg/mm.
      // Front columns only: the rear columns hold the meteor tail tip, which is meant to be tight.
      expect(maxBendRate(geo, -0.01, 0.03, true)).toBeLessThan(14);
      geo.dispose();
    });

    it("leaves no sliver rings (adjacent ring heights stay >= 0.6 mm above the base)", () => {
      const geo = buildCorverdeBodyGeometry();
      const pos = geo.getAttribute("position");
      const ys = [...new Set(Array.from({ length: pos.count }, (_, i) => Math.round(pos.getY(i) * 1e6)))]
        .map((v) => v / 1e6)
        .filter((y) => y > -0.045)
        .sort((a, b) => a - b);
      for (let i = 1; i < ys.length; i++) expect(ys[i] - ys[i - 1]).toBeGreaterThan(0.0006);
      geo.dispose();
    });

    it("closes the ground contact to a point and meets the wall tangentially", () => {
      expect(closureScale(0)).toBe(0);
      expect(closureScale(1)).toBe(1);
      let prev = 0;
      for (let i = 1; i <= 200; i++) {
        const s = closureScale((i / 200) * 0.1);
        expect(s).toBeGreaterThanOrEqual(prev);
        prev = s;
      }
      // zero slope where the closure joins the wall
      const h = 1e-4;
      expect((closureScale(0.08) - closureScale(0.08 - h)) / h).toBeLessThan(0.05);
      // nearly flat resting patch: over half the radius is reached within 1 mm of the lowest point
      expect(closureScale(0.001 / (BODY.halfHeight * 2))).toBeGreaterThan(0.5);
    });

    it("eases the eye-shaping envelope in and out with no slope break at the crest", () => {
      const slope = (yn: number) => {
        const h = 1e-4;
        return (ringParamsAtYNorm(yn + h).B - ringParamsAtYNorm(yn - h).B) / (2 * h);
      };
      expect(ringParamsAtYNorm(EYE_Y_NORM).B).toBeCloseTo(B_PEAK, 6);
      // a linear tent would have slope ~ +/- B_PEAK / 0.15 on either side of the crest
      expect(Math.abs(slope(EYE_Y_NORM - 0.002))).toBeLessThan(B_PEAK * 0.2);
      expect(Math.abs(slope(EYE_Y_NORM + 0.002))).toBeLessThan(B_PEAK * 0.2);
      expect(ringParamsAtYNorm(0.34).B).toBe(0);
      expect(ringParamsAtYNorm(0.74).B).toBe(0);
    });
  });
});
