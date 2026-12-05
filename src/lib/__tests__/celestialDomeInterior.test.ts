import { describe, expect, it } from "vitest";
import {
  buildGalaxy,
  buildParticles,
  buildStarCloud,
  CELESTIAL_CONSTELLATIONS,
  CELESTIAL_STARS,
  createCrescentGeometry,
  createHeartGeometry,
  createPlanetGeometry,
  createStarGeometry,
  FOCAL_ZONES,
  GALAXY_RADIUS,
  GLASS_INNER_R,
  HEART_DURATION,
  heartStarPhase,
  MOON_POS,
  MOON_RADIUS,
  PARTICLE_DRIFT,
  SKY_CENTER,
  SKY_FLOOR,
  SKY_LIMIT,
  zoneDistance,
} from "@/lib/celestialDomeInterior";

const fromCentre = (x: number, y: number, z = 0) => Math.hypot(x, y - SKY_CENTER[1], z);

describe("celestial universe layout", () => {
  it("has three or four constellations with delicate lines between real stars", () => {
    const groups = new Set(CELESTIAL_STARS.filter((s) => s.group >= 0).map((s) => s.group));
    expect(groups.size).toBeGreaterThanOrEqual(3);
    expect(groups.size).toBeLessThanOrEqual(4);
    for (const e of CELESTIAL_CONSTELLATIONS) {
      const a = CELESTIAL_STARS[e.from];
      const b = CELESTIAL_STARS[e.to];
      expect(a).toBeDefined();
      expect(b).toBeDefined();
      expect(a.group).toBe(b.group);
      expect(a.group).toBeGreaterThanOrEqual(0);
    }
  });

  it("keeps every star well inside the glass, above the pedestal, at several depths", () => {
    for (const s of CELESTIAL_STARS) {
      expect(fromCentre(s.x, s.y, s.z)).toBeLessThan(GLASS_INNER_R - 0.004);
      expect(Math.hypot(s.x, s.y - SKY_CENTER[1])).toBeLessThanOrEqual(SKY_LIMIT + 1e-9);
      expect(s.y).toBeGreaterThanOrEqual(SKY_FLOOR);
    }
    const depths = new Set(CELESTIAL_STARS.map((s) => Math.round(s.z * 1000)));
    expect(depths.size).toBeGreaterThanOrEqual(6);
  });

  it("uses only the restrained palette, with just a few emerald stars", () => {
    const kinds = new Set(CELESTIAL_STARS.map((s) => s.kind));
    expect([...kinds].sort()).toEqual(["emerald", "gold", "ivory"]);
    const emerald = CELESTIAL_STARS.filter((s) => s.kind === "emerald").length;
    expect(emerald).toBeGreaterThanOrEqual(2);
    expect(emerald).toBeLessThanOrEqual(4);
  });

  it("keeps stars clear of the moon, galaxy, planet and heart-star (projected from the front)", () => {
    for (const s of CELESTIAL_STARS) {
      for (const z of FOCAL_ZONES) {
        expect(zoneDistance(z, s.x, s.y), `star @${s.x},${s.y} vs ${z.id}`).toBeGreaterThan(0.0015);
      }
    }
  });

  it("does not crowd: stars keep a minimum spacing, constellations are well separated", () => {
    for (let i = 0; i < CELESTIAL_STARS.length; i++) {
      for (let j = i + 1; j < CELESTIAL_STARS.length; j++) {
        const a = CELESTIAL_STARS[i];
        const b = CELESTIAL_STARS[j];
        const d = Math.hypot(a.x - b.x, a.y - b.y);
        expect(d, `stars ${i}/${j}`).toBeGreaterThan(a.group === b.group && a.group >= 0 ? 0.008 : 0.0095);
      }
    }
  });

  it("places the moon in the upper-middle of the dome", () => {
    expect(Math.abs(MOON_POS[0])).toBeLessThan(0.02);
    expect(MOON_POS[1]).toBeGreaterThan(0.04);
    expect(fromCentre(MOON_POS[0], MOON_POS[1], MOON_POS[2]) + MOON_RADIUS).toBeLessThan(GLASS_INNER_R);
  });

  it("keeps focal objects apart from one another", () => {
    for (let i = 0; i < FOCAL_ZONES.length; i++) {
      for (let j = i + 1; j < FOCAL_ZONES.length; j++) {
        const a = FOCAL_ZONES[i];
        const b = FOCAL_ZONES[j];
        // centre of one must be outside the other's zone (zones may kiss at their padded edge)
        expect(zoneDistance(a, b.x, b.y), `${b.id} centre vs ${a.id}`).toBeGreaterThan(0);
        expect(zoneDistance(b, a.x, a.y), `${a.id} centre vs ${b.id}`).toBeGreaterThan(0);
        expect(zoneDistance(a, b.x, b.y) + zoneDistance(b, a.x, a.y), `${a.id}/${b.id}`).toBeGreaterThan(0.004);
      }
    }
  });

  it("star cloud mirrors the star list", () => {
    const cloud = buildStarCloud();
    expect(cloud.count).toBe(CELESTIAL_STARS.length);
    expect(cloud.positions.length).toBe(CELESTIAL_STARS.length * 3);
  });
});

describe("particles", () => {
  const cloud = buildParticles();
  it("is restrained, deterministic, and stays inside the glass even at full drift", () => {
    expect(cloud.count).toBeGreaterThanOrEqual(20);
    expect(cloud.count).toBeLessThanOrEqual(32);
    expect(buildParticles().positions).toEqual(cloud.positions);
    for (let i = 0; i < cloud.count; i++) {
      const x = cloud.positions[i * 3];
      const y = cloud.positions[i * 3 + 1];
      const z = cloud.positions[i * 3 + 2];
      expect(fromCentre(x, y, z) + PARTICLE_DRIFT * 1.8).toBeLessThan(GLASS_INNER_R);
      expect(y - PARTICLE_DRIFT * 1.8).toBeGreaterThan(0);
    }
  });
  it("varies in depth, size and brightness, and never sits in front of a focal object", () => {
    const zs = new Set<number>();
    for (let i = 0; i < cloud.count; i++) {
      zs.add(Math.round(cloud.positions[i * 3 + 2] * 500));
      for (const z of FOCAL_ZONES) {
        expect(zoneDistance(z, cloud.positions[i * 3], cloud.positions[i * 3 + 1])).toBeGreaterThan(0);
      }
    }
    expect(zs.size).toBeGreaterThan(8);
    expect(new Set(Array.from(cloud.sizes.subarray(0, cloud.count)).map((v) => v.toFixed(4))).size).toBeGreaterThan(5);
    expect(new Set(Array.from(cloud.colors.subarray(0, cloud.count * 3)).map((v) => v.toFixed(2))).size).toBeGreaterThan(8);
  });
});

describe("galaxy", () => {
  const g = buildGalaxy();
  it("is a bounded, cheap point cloud centred on its own origin", () => {
    expect(g.count).toBeLessThan(500);
    let maxR = 0;
    for (let i = 0; i < g.count; i++) {
      maxR = Math.max(maxR, Math.hypot(g.positions[i * 3], g.positions[i * 3 + 2]));
    }
    expect(maxR).toBeLessThan(GALAXY_RADIUS * 1.25);
    expect(maxR).toBeGreaterThan(GALAXY_RADIUS * 0.8);
  });
});

describe("geometry", () => {
  it("crescent is a real crescent: wide as the moon, thin in the middle, shallow", () => {
    const geo = createCrescentGeometry();
    geo.computeBoundingBox();
    const b = geo.boundingBox!;
    expect(b.max.x - b.min.x).toBeGreaterThan(MOON_RADIUS * 1.1);
    expect(b.max.x - b.min.x).toBeLessThan(MOON_RADIUS * 2.1);
    expect(b.max.y - b.min.y).toBeGreaterThan(MOON_RADIUS * 1.6);
    expect(b.max.z - b.min.z).toBeLessThan(MOON_RADIUS * 0.6); // no more fat blob
    // hollow: no vertex of the outline sits at the middle of the bounding box on the open side
    const pos = geo.getAttribute("position");
    let nearCentre = 0;
    const cx = (b.max.x + b.min.x) / 2;
    for (let i = 0; i < pos.count; i++) {
      if (Math.abs(pos.getX(i) - (cx + MOON_RADIUS * 0.45)) < MOON_RADIUS * 0.15 && Math.abs(pos.getY(i)) < MOON_RADIUS * 0.3) nearCentre++;
    }
    expect(nearCentre).toBe(0);
  });
  it("star and heart are small, flat-ish shapes", () => {
    for (const geo of [createStarGeometry(), createHeartGeometry()]) {
      geo.computeBoundingBox();
      const s = geo.boundingBox!.getSize(new (geo.boundingBox!.min.constructor as new () => import("three").Vector3)());
      expect(Math.max(s.x, s.y)).toBeLessThan(0.02);
      expect(s.z).toBeLessThan(Math.max(s.x, s.y) * 0.5);
    }
  });
  it("planet is vertex-coloured with deep-green dominating", () => {
    const geo = createPlanetGeometry();
    const c = geo.getAttribute("color");
    let greenDominant = 0;
    for (let i = 0; i < c.count; i++) if (c.getY(i) > c.getX(i) && c.getY(i) > c.getZ(i)) greenDominant++;
    expect(greenDominant).toBe(c.count);
  });
});

describe("heart-star transformation", () => {
  it("rests as the golden star before, after and when never triggered", () => {
    for (const p of [0, 1, 1.5, -1]) expect(heartStarPhase(p)).toEqual({ star: 1, heart: 0, glow: 1 });
  });
  it("flares, becomes a heart for a short moment, then returns", () => {
    const samples = Array.from({ length: 101 }, (_, i) => heartStarPhase(i / 100));
    expect(Math.max(...samples.map((s) => s.glow))).toBeGreaterThan(1.3); // brighter
    const heartFrames = samples.filter((s) => s.heart > 0.5).length;
    expect(heartFrames).toBeGreaterThan(30); // visible for a playful moment…
    expect(heartFrames).toBeLessThan(75); // …but only a moment
    expect(samples[40].star).toBeLessThan(0.05);
    expect(samples[50].heart).toBeGreaterThan(0.85);
    expect(samples[99].star).toBeGreaterThan(0.9);
    expect(samples[99].heart).toBeLessThan(0.1);
    // heart never coexists at full size with the star
    for (const s of samples) expect(Math.min(s.star, s.heart)).toBeLessThan(0.5);
  });
  it("lasts under two seconds and swaps without scaling under reduced motion", () => {
    expect(HEART_DURATION).toBeLessThan(2.2);
    for (let i = 1; i < 100; i++) {
      const s = heartStarPhase(i / 100, true);
      expect([0, 1]).toContain(s.heart);
      expect([0, 1]).toContain(s.star);
    }
  });
});
