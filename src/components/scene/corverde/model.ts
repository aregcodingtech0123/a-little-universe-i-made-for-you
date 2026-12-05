import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  CircleGeometry,
  Color,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  PointsMaterial,
  Shape,
  ShapeGeometry,
  SphereGeometry,
  SpriteMaterial,
  SRGBColorSpace,
  type Material,
  type Texture,
} from "three";
import { buildCorverdeBodyGeometry } from "./bodyGeometry";
import { buildMouthOGeometry, buildSmileMouthGeometry } from "./mouthGeometry";

/**
 * Corverde as a small emerald meteor slime: procedural lofted body, sized for ~9 cm width.
 */

export const BODY = {
  width: 0.09,
  /** Centre to resting contact. */
  halfHeight: 0.049,
  /** Front of the slime along +Z (model space). */
  face: 0.038,
} as const;

/** Z offset from an eye group's origin to the front of the sclera dome. */
export const EYE_FRONT_Z = 0.0082;
/** Iris and pupil sit just above the sclera surface (prevents burying discs inside the sphere). */
export const EYE_IRIS_Z = EYE_FRONT_Z + 0.0012;
export const EYE_PUPIL_Z = EYE_IRIS_Z + 0.0006;
export const EYE_SHINE_Z = EYE_PUPIL_Z + 0.0008;
/** Heart eyes sit in front of the pupil layer and below the shine. */
export const EYE_HEART_Z = EYE_PUPIL_Z + 0.0004;

export const COLORS = {
  emerald: new Color("#16865A"),
  emeraldDeep: new Color("#123C2D"),
  sage: new Color("#A3B99A"),
  highlight: new Color("#65C995"),
  glow: new Color("#65C995"),
  glowWarm: new Color("#ffd98a"),
  sclera: new Color("#ffffff"),
  iris: new Color("#65D878"),
  /** Heart eyes: close to the 💚 emoji, clearly lighter and more vivid than the emerald body. */
  heartEye: new Color("#43E65C"),
  pupil: new Color("#0a1410"),
  blush: new Color("#ff8e8a"),
  wing: new Color("#c9ffc4"),
  eye: new Color("#0a1410"),
  /** Mouth stroke: darker emerald, not black or pink. */
  mouth: new Color("#0c3a2b"),
} as const;

export const PARTICLE_COUNT = 28;
export const EYE_R = 0.0084;
/** Heart-eye width (m) at full morph; the sclera is ~19 mm wide, so white stays around the heart. */
export const HEART_EYE_WIDTH = 0.0106;

export { buildCorverdeBodyGeometry } from "./bodyGeometry";

/** Small heart for iris morph (pointing up in local space). */
export function miniHeartShape(): Shape {
  const s = new Shape();
  s.moveTo(0, 0.35);
  s.bezierCurveTo(0.06, 0.36, 0.18, 0.52, 0.42, 0.52);
  s.bezierCurveTo(0.72, 0.52, 0.8, 0.28, 0.76, 0.06);
  s.bezierCurveTo(0.7, -0.2, 0.38, -0.5, 0.12, -0.62);
  s.quadraticCurveTo(0, -0.68, -0.12, -0.62);
  s.bezierCurveTo(-0.38, -0.5, -0.7, -0.18, -0.76, 0.04);
  s.bezierCurveTo(-0.8, 0.26, -0.72, 0.48, -0.42, 0.48);
  s.bezierCurveTo(-0.18, 0.48, -0.06, 0.36, 0, 0.35);
  return s;
}

function slimeBodyGeometry(): BufferGeometry {
  return buildCorverdeBodyGeometry();
}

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

/** Hemisphere cap for the sclera (faces +Z). */
function scleraGeometry(): BufferGeometry {
  const geo = new SphereGeometry(EYE_R, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.46);
  geo.scale(1.02, 0.94, 0.78);
  return geo;
}

export function createCorverdeResources() {
  const dot = dotTexture();
  const heart = new ShapeGeometry(miniHeartShape(), 14);
  heart.center();
  heart.scale(0.0045, 0.0045, 1);
  // Heart eyes: unit width, so the animator's mesh scale is the width in metres.
  const eyeHeart = new ShapeGeometry(miniHeartShape(), 20);
  eyeHeart.center();
  eyeHeart.computeBoundingBox();
  const eyeHeartWidth = eyeHeart.boundingBox!.max.x - eyeHeart.boundingBox!.min.x;
  eyeHeart.scale(1 / eyeHeartWidth, 1 / eyeHeartWidth, 1);

  const geometries = {
    body: slimeBodyGeometry(),
    bumpA: new SphereGeometry(0.001, 4, 4),
    bumpB: new SphereGeometry(0.001, 4, 4),
    sclera: scleraGeometry(),
    iris: new CircleGeometry(EYE_R * 0.56, 24),
    pupil: new CircleGeometry(EYE_R * 0.3, 20),
    irisHeart: eyeHeart,
    lid: new SphereGeometry(EYE_R * 1.08, 20, 8, 0, Math.PI * 2, 0, Math.PI / 2),
    shine: new SphereGeometry(EYE_R * 0.2, 8, 6),
    shineSmall: new SphereGeometry(EYE_R * 0.11, 6, 4),
    smile: buildSmileMouthGeometry(),
    mouthO: buildMouthOGeometry(),
    blush: new CircleGeometry(0.005, 12),
    arm: new SphereGeometry(0.001, 4, 4),
    leg: new SphereGeometry(0.001, 4, 4),
    wing: new CircleGeometry(0.001, 4),
    heartLight: heart,
    particles: new BufferGeometry(),
  };
  geometries.particles.setAttribute("position", new BufferAttribute(new Float32Array(PARTICLE_COUNT * 3), 3));
  geometries.particles.setAttribute("color", new BufferAttribute(new Float32Array(PARTICLE_COUNT * 3), 3));

  const materials = {
    body: new MeshPhysicalMaterial({
      vertexColors: true,
      roughness: 0.31,
      metalness: 0,
      transparent: true,
      opacity: 0.93,
      transmission: 0.13,
      thickness: 0.4,
      attenuationColor: COLORS.emeraldDeep.clone(),
      attenuationDistance: 0.4,
      clearcoat: 0.18,
      clearcoatRoughness: 0.3,
      emissive: COLORS.emerald.clone(),
      emissiveIntensity: 0.07,
      ior: 1.33,
    }),
    bump: new MeshStandardMaterial({ visible: false }),
    limb: new MeshStandardMaterial({ visible: false }),
    sclera: new MeshStandardMaterial({
      color: COLORS.sclera,
      roughness: 0.38,
      metalness: 0,
      emissive: new Color("#ffffff"),
      emissiveIntensity: 0.3,
    }),
    iris: new MeshStandardMaterial({
      color: COLORS.iris,
      roughness: 0.26,
      metalness: 0,
      emissive: COLORS.iris,
      emissiveIntensity: 0.04,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    }),
    pupil: new MeshStandardMaterial({
      color: COLORS.pupil,
      roughness: 0.2,
      metalness: 0.05,
      polygonOffset: true,
      polygonOffsetFactor: -3,
      polygonOffsetUnits: -3,
    }),
    irisHeart: new MeshStandardMaterial({
      color: COLORS.heartEye,
      roughness: 0.3,
      metalness: 0,
      emissive: COLORS.heartEye,
      emissiveIntensity: 0.55,
      toneMapped: false,
      depthWrite: true,
      polygonOffset: true,
      polygonOffsetFactor: -4,
      polygonOffsetUnits: -4,
    }),
    eye: new MeshStandardMaterial({ color: COLORS.pupil, roughness: 0.12 }),
    shine: new MeshStandardMaterial({
      color: "#ffffff",
      emissive: "#ffffff",
      emissiveIntensity: 0.35,
      transparent: true,
      opacity: 0.95,
      depthWrite: false,
    }),
    mouth: new MeshStandardMaterial({
      color: COLORS.mouth,
      roughness: 0.42,
      metalness: 0.02,
      emissive: COLORS.emeraldDeep.clone(),
      emissiveIntensity: 0.06,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    }),
    blush: new MeshStandardMaterial({ color: COLORS.blush, transparent: true, opacity: 0, depthWrite: false }),
    wing: new MeshStandardMaterial({ visible: false }),
    glow: new SpriteMaterial({
      map: dot,
      color: COLORS.glow.clone(),
      transparent: true,
      opacity: 0.32,
      blending: AdditiveBlending,
      depthWrite: false,
    }),
    heartLight: new MeshStandardMaterial({ visible: false }),
    particles: new PointsMaterial({
      map: dot,
      size: 0.01,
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