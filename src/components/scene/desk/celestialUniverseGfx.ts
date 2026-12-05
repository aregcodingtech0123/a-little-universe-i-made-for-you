import {
  AdditiveBlending,
  BufferGeometry,
  CanvasTexture,
  Float32BufferAttribute,
  LinearFilter,
  ShaderMaterial,
  type Texture,
  Vector3,
} from "three";
import type { PointCloud } from "@/lib/celestialDomeInterior";

/** Soft sprite textures, drawn once on a canvas (client only). */
export type SpriteKind = "star" | "soft" | "dot";

export function createSprite(kind: SpriteKind): CanvasTexture {
  const size = 128;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext("2d")!;
  const c = size / 2;
  ctx.clearRect(0, 0, size, size);

  const radial = (r: number, stops: [number, string][]) => {
    const g = ctx.createRadialGradient(c, c, 0, c, c, r);
    for (const [o, col] of stops) g.addColorStop(o, col);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
  };

  if (kind === "star") {
    radial(c, [
      [0, "rgba(255,255,255,1)"],
      [0.1, "rgba(255,255,255,0.95)"],
      [0.22, "rgba(255,255,255,0.35)"],
      [0.5, "rgba(255,255,255,0.08)"],
      [1, "rgba(255,255,255,0)"],
    ]);
    // four thin glints
    const glint = (horizontal: boolean) => {
      const g = horizontal ? ctx.createLinearGradient(0, 0, size, 0) : ctx.createLinearGradient(0, 0, 0, size);
      g.addColorStop(0, "rgba(255,255,255,0)");
      g.addColorStop(0.5, "rgba(255,255,255,0.9)");
      g.addColorStop(1, "rgba(255,255,255,0)");
      ctx.fillStyle = g;
      if (horizontal) ctx.fillRect(0, c - 1.2, size, 2.4);
      else ctx.fillRect(c - 1.2, 0, 2.4, size);
    };
    glint(true);
    glint(false);
  } else if (kind === "soft") {
    radial(c, [
      [0, "rgba(255,255,255,1)"],
      [0.25, "rgba(255,255,255,0.55)"],
      [0.6, "rgba(255,255,255,0.12)"],
      [1, "rgba(255,255,255,0)"],
    ]);
  } else {
    radial(c, [
      [0, "rgba(255,255,255,1)"],
      [0.35, "rgba(255,255,255,0.7)"],
      [1, "rgba(255,255,255,0)"],
    ]);
  }
  const tex = new CanvasTexture(canvas);
  tex.minFilter = LinearFilter;
  tex.magFilter = LinearFilter;
  tex.generateMipmaps = false;
  return tex;
}

const VERT = /* glsl */ `
  attribute vec3 aColor;
  attribute float aSize;
  attribute float aPhase;
  attribute float aTwinkle;
  attribute float aSpeed;
  uniform float uTime;
  uniform float uScale;
  uniform float uDrift;
  uniform float uMotion;
  uniform float uSizeBoost;
  varying vec3 vColor;
  varying float vTwinkle;
  void main() {
    vec3 p = position;
    float ph = aPhase * 6.2831853;
    p += uDrift * vec3(
      sin(uTime * 0.31 + ph),
      sin(uTime * 0.23 + ph * 1.7),
      cos(uTime * 0.27 + ph * 1.3)
    );
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;
    // 0.5 at rest (reduced motion), animated otherwise
    float wave = mix(0.5, 0.5 + 0.5 * sin(uTime * aSpeed + ph), uMotion);
    vTwinkle = 1.0 - aTwinkle * wave;
    gl_PointSize = max(1.0, aSize * uSizeBoost * uScale / -mv.z * (0.88 + 0.12 * vTwinkle));
    vColor = aColor;
  }
`;

const FRAG = /* glsl */ `
  uniform sampler2D uMap;
  uniform float uOpacity;
  uniform vec3 uTint;
  varying vec3 vColor;
  varying float vTwinkle;
  void main() {
    vec4 t = texture2D(uMap, gl_PointCoord);
    gl_FragColor = vec4(vColor * uTint, t.a * uOpacity * vTwinkle);
  }
`;

export interface GlowPointsOptions {
  map: Texture;
  opacity: number;
  drift?: number;
}

/** Additive, depth-tested (but not depth-writing) sprite points; animation runs on the GPU. */
export function createGlowPointsMaterial({ map, opacity, drift = 0 }: GlowPointsOptions): ShaderMaterial {
  return new ShaderMaterial({
    uniforms: {
      uMap: { value: map },
      uTime: { value: 0 },
      uScale: { value: 800 },
      uDrift: { value: drift },
      uMotion: { value: 1 },
      uSizeBoost: { value: 1 },
      uOpacity: { value: opacity },
      uTint: { value: new Vector3(1, 1, 1) },
    },
    vertexShader: VERT,
    fragmentShader: FRAG,
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
  });
}

export function cloudGeometry(cloud: PointCloud): BufferGeometry {
  const g = new BufferGeometry();
  const n = cloud.count;
  g.setAttribute("position", new Float32BufferAttribute(cloud.positions.subarray(0, n * 3), 3));
  g.setAttribute("aColor", new Float32BufferAttribute(cloud.colors.subarray(0, n * 3), 3));
  g.setAttribute("aSize", new Float32BufferAttribute(cloud.sizes.subarray(0, n), 1));
  g.setAttribute("aPhase", new Float32BufferAttribute(cloud.phases.subarray(0, n), 1));
  g.setAttribute("aTwinkle", new Float32BufferAttribute(cloud.twinkles.subarray(0, n), 1));
  g.setAttribute("aSpeed", new Float32BufferAttribute(cloud.speeds.subarray(0, n), 1));
  return g;
}

/** A single glowing sprite (moon halo, galaxy core...) as a one-vertex cloud. */
export function singleGlowGeometry(
  position: readonly [number, number, number],
  color: readonly [number, number, number],
  size: number,
  twinkle = 0,
  speed = 0,
): BufferGeometry {
  return cloudGeometry({
    count: 1,
    positions: new Float32Array(position),
    colors: new Float32Array(color),
    sizes: new Float32Array([size]),
    phases: new Float32Array([0.37]),
    twinkles: new Float32Array([twinkle]),
    speeds: new Float32Array([speed]),
  });
}
