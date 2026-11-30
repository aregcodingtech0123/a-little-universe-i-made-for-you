import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  CapsuleGeometry,
  CircleGeometry,
  Color,
  DoubleSide,
  ExtrudeGeometry,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PointsMaterial,
  Shape,
  ShapeGeometry,
  SphereGeometry,
  SpriteMaterial,
  SRGBColorSpace,
  TorusGeometry,
  type Material,
  type Texture,
} from "three";

/**
 * Corverde's look, built once from primitives (no model downloads), like the rest of the
 * room. Sizes are in metres for a body 9 cm wide; the animator scales the whole figure.
 */

export const BODY = {
  width: 0.09,
  /** Half the body's height: a perched Corverde's centre is this far above the surface. */
  halfHeight: 0.041,
  /** Front of the face (z): the flat front cap of the extruded body. */
  face: 0.0231,
} as const;

export const COLORS = {
  emerald: new Color("#14975f"),
  emeraldDeep: new Color("#0b5236"),
  sage: new Color("#b4e3a2"),
  glow: new Color("#b9f28c"),
  glowWarm: new Color("#ffd98a"),
  eye: new Color("#0b1712"),
  blush: new Color("#ff8e8a"),
  wing: new Color("#c9ffc4"),
} as const;

export const PARTICLE_COUNT = 28;

/** Eye radius: big, glossy eyes carry most of the expression. */
export const EYE_R = 0.0098;

/** Rounded, slightly asymmetrical heart (the right lobe a little fuller), point down. */
export function heartShape(): Shape {
  const s = new Shape();
  s.moveTo(0, 0.72);
  s.bezierCurveTo(0.08, 0.74, 0.24, 1.0, 0.58, 1.0);
  s.bezierCurveTo(0.98, 1.0, 1.1, 0.66, 1.03, 0.36);
  s.bezierCurveTo(0.94, -0.02, 0.46, -0.48, 0.1, -0.78);
  s.quadraticCurveTo(0, -0.86, -0.1, -0.78);
  s.bezierCurveTo(-0.44, -0.48, -0.9, -0.04, -0.99, 0.34);
  s.bezierCurveTo(-1.05, 0.64, -0.94, 0.97, -0.56, 0.97);
  s.bezierCurveTo(-0.22, 0.97, -0.08, 0.74, 0, 0.72);
  return s;
}

/** The puffy body, with a soft sage highlight on its upper left baked into vertex colours. */
function bodyGeometry(): BufferGeometry {
  const geo = new ExtrudeGeometry(heartShape(), {
    depth: 0.42,
    bevelEnabled: true,
    bevelThickness: 0.42,
    bevelSize: 0.26,
    bevelSegments: 10,
    curveSegments: 30,
  });
  geo.center();
  geo.computeBoundingBox();
  const box = geo.boundingBox!;
  const k = BODY.width / (box.max.x - box.min.x);
  geo.scale(k, k, k * 1.05);
  geo.computeVertexNormals();

  const pos = geo.getAttribute("position");
  const colors = new Float32Array(pos.count * 3);
  const c = new Color();
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i) / BODY.width;
    const y = pos.getY(i) / BODY.width;
    const z = pos.getZ(i) / BODY.width;
    const light = smoothstep(0.05, 0.55, -x * 0.55 + y * 0.75 + z * 0.9);
    const shade = smoothstep(0.1, -0.5, y);
    c.copy(COLORS.emerald).lerp(COLORS.sage, light * 0.55).lerp(COLORS.emeraldDeep, shade * 0.6);
    colors.set([c.r, c.g, c.b], i * 3);
  }
  geo.setAttribute("color", new BufferAttribute(colors, 3));
  return geo;
}

const smoothstep = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** A soft round dot, used for the glow, the particles and the heart-shaped light. */
function dotTexture(): Texture {
  const size = 64;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext("2d")!;
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  g.addColorStop(0, "rgba(255,255,255,1)");
  g.addColorStop(0.25, "rgba(255,255,255,0.55)");
  g.addColorStop(0.6, "rgba(255,255,255,0.12)");
  g.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const tex = new CanvasTexture(canvas);
  tex.colorSpace = SRGBColorSpace;
  return tex;
}

export function createCorverdeResources() {
  const dot = dotTexture();

  const heart = heartShape();
  const heartLight = new ShapeGeometry(heart, 16);
  heartLight.center();
  heartLight.scale(0.012, 0.012, 1);

  const geometries = {
    body: bodyGeometry(),
    eye: new SphereGeometry(EYE_R, 24, 16),
    // the top half of a sphere: rotated forward it closes the eye
    lid: new SphereGeometry(EYE_R * 1.1, 24, 10, 0, Math.PI * 2, 0, Math.PI / 2),
    shine: new SphereGeometry(EYE_R * 0.3, 10, 8),
    shineSmall: new SphereGeometry(EYE_R * 0.15, 8, 6),
    smile: new TorusGeometry(0.0072, 0.0014, 8, 24, Math.PI),
    mouthO: new TorusGeometry(0.0034, 0.0013, 8, 18),
    blush: new CircleGeometry(0.0056, 18),
    arm: new CapsuleGeometry(0.0042, 0.011, 4, 8),
    leg: new CapsuleGeometry(0.0046, 0.009, 4, 8),
    wing: new CircleGeometry(0.019, 22),
    heartLight,
    particles: new BufferGeometry(),
  };
  geometries.particles.setAttribute("position", new BufferAttribute(new Float32Array(PARTICLE_COUNT * 3), 3));
  geometries.particles.setAttribute("color", new BufferAttribute(new Float32Array(PARTICLE_COUNT * 3), 3));

  const materials = {
    body: new MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.42,
      metalness: 0,
      emissive: COLORS.emerald.clone(),
      emissiveIntensity: 0.22,
    }),
    limb: new MeshStandardMaterial({
      color: COLORS.emerald.clone().lerp(COLORS.emeraldDeep, 0.25),
      roughness: 0.5,
      emissive: COLORS.emerald.clone(),
      emissiveIntensity: 0.18,
    }),
    eye: new MeshStandardMaterial({ color: COLORS.eye, roughness: 0.12, metalness: 0.1 }),
    shine: new MeshBasicMaterial({ color: "#ffffff" }),
    mouth: new MeshBasicMaterial({ color: COLORS.eye }),
    blush: new MeshBasicMaterial({ color: COLORS.blush, transparent: true, opacity: 0, depthWrite: false }),
    // faintly luminous, like a firefly's: they add light rather than cover what is behind
    wing: new MeshBasicMaterial({
      color: COLORS.wing,
      transparent: true,
      opacity: 0.3,
      side: DoubleSide,
      blending: AdditiveBlending,
      depthWrite: false,
    }),
    glow: new SpriteMaterial({
      map: dot,
      color: COLORS.glow.clone(),
      transparent: true,
      opacity: 0.4,
      blending: AdditiveBlending,
      depthWrite: false,
    }),
    heartLight: new MeshBasicMaterial({
      color: COLORS.glowWarm.clone(),
      transparent: true,
      opacity: 0,
      blending: AdditiveBlending,
      depthWrite: false,
      side: DoubleSide,
    }),
    particles: new PointsMaterial({
      map: dot,
      size: 0.012,
      vertexColors: true,
      transparent: true,
      blending: AdditiveBlending,
      depthWrite: false,
      sizeAttenuation: true,
    }),
  };

  const dispose = () => {
    for (const g of Object.values(geometries)) g.dispose();
    for (const m of Object.values(materials) as Material[]) m.dispose();
    dot.dispose();
  };

  return { geometries, materials, dispose };
}

export type CorverdeResources = ReturnType<typeof createCorverdeResources>;
