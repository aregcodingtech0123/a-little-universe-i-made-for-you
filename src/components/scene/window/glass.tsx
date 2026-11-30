"use client";

import { useFrame } from "@react-three/fiber";
import { useEffect, useLayoutEffect, useMemo, useRef, type MutableRefObject } from "react";
import { CanvasTexture, InstancedMesh, MeshBasicMaterial, MeshStandardMaterial, PlaneGeometry, SRGBColorSpace } from "three";
import { seededRandom } from "@/lib/textures";
import { WINDOW } from "../room/dimensions";
import { GLASS_Z } from "./frame";
import { blendOpacity, type AtmosphereBlend } from "./blend";
import { RENDER_ORDER } from "./exteriorLayout";
import { warmUp, WARMUP_FRAMES } from "./warmup";

interface WindowGlassProps {
  blendRef: MutableRefObject<AtmosphereBlend>;
  animate: boolean;
  lowPower: boolean;
}

export function WindowGlass({ blendRef, animate, lowPower }: WindowGlassProps) {
  const frost = useRef<MeshStandardMaterial>(null);

  useFrame(() => {
    // faint frost on the snowy night, faded with the atmosphere instead of snapping
    if (frost.current) frost.current.opacity = 0.035 * blendOpacity("snowy", blendRef.current);
  });

  return (
    <group>
      <mesh position={[WINDOW.centerX, WINDOW.centerY, GLASS_Z + 0.003]} renderOrder={RENDER_ORDER.glass} userData={{ noGlow: true }}>
        <planeGeometry args={[WINDOW.width + 0.06, WINDOW.height + 0.06]} />
        <meshStandardMaterial ref={frost} color="#e8f0f8" transparent opacity={0} depthWrite={false} />
      </mesh>
      <mesh position={[WINDOW.centerX, WINDOW.centerY, GLASS_Z + 0.005]} renderOrder={RENDER_ORDER.glass} userData={{ noGlow: true }}>
        <planeGeometry args={[WINDOW.width, WINDOW.height]} />
        <meshStandardMaterial
          color="#9db4d4"
          transparent
          opacity={0.1}
          roughness={0.05}
          metalness={0.1}
          depthWrite={false}
        />
      </mesh>
      <GlassDrops blendRef={blendRef} animate={animate} lowPower={lowPower} />
    </group>
  );
}

/** A water bead: faint body, dark upper rim, bright refracted highlight along the bottom. */
function createDropTexture() {
  const size = 64;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    const body = ctx.createRadialGradient(32, 30, 0, 32, 32, 28);
    body.addColorStop(0, "rgba(150,170,205,0.28)");
    body.addColorStop(0.75, "rgba(25,34,54,0.5)");
    body.addColorStop(0.92, "rgba(10,14,24,0.55)");
    body.addColorStop(1, "rgba(10,14,24,0)");
    ctx.fillStyle = body;
    ctx.fillRect(0, 0, size, size);
    ctx.strokeStyle = "rgba(255,236,205,0.9)";
    ctx.lineWidth = 3.5;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.arc(32, 32, 20, Math.PI * 0.18, Math.PI * 0.82);
    ctx.stroke();
    ctx.fillStyle = "rgba(255,255,255,0.85)";
    ctx.beginPath();
    ctx.arc(24, 21, 3.5, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new CanvasTexture(canvas);
  tex.colorSpace = SRGBColorSpace;
  return tex;
}

const DROP_Z = GLASS_Z + 0.008;
const X0 = WINDOW.left + 0.04;
const X1 = WINDOW.right - 0.04;
const Y0 = WINDOW.bottom + 0.03;
const Y1 = WINDOW.top - 0.03;

/**
 * Rain on the glass: static beads plus a few "runners" that hold, slide down in short
 * stick-slip runs and stop again, leaving small fading beads behind. Runners only ever
 * move down; at the bottom they shrink away, and a new one grows in higher up.
 * Appearing and disappearing are done with scale, so nothing visibly teleports.
 */
function GlassDrops({ blendRef, animate, lowPower }: WindowGlassProps) {
  const ref = useRef<InstancedMesh>(null);
  const mat = useRef<MeshBasicMaterial>(null);
  const warm = useRef(WARMUP_FRAMES);
  const beads = lowPower ? 16 : 24;
  const runners = lowPower ? 2 : 3;
  const trails = 2;
  const count = beads + runners * (1 + trails);
  const shared = useMemo(() => ({ quad: new PlaneGeometry(1, 1), tex: createDropTexture() }), []);
  useEffect(
    () => () => {
      shared.quad.dispose();
      shared.tex.dispose();
    },
    [shared],
  );

  const state = useMemo(() => {
    const rand = seededRandom(11);
    const f = () => new Float32Array(count);
    const s = {
      rand,
      x: f(),
      y: f(),
      size: f(),
      /** 0..1 visibility through scale */
      k: f(),
      // runners
      phase: new Uint8Array(runners), // 0 hold, 1 slide, 2 shrink, 3 grow
      timer: new Float32Array(runners),
      v: new Float32Array(runners),
      left: new Float32Array(runners),
      nextTrail: new Uint8Array(runners),
    };
    for (let i = 0; i < beads; i++) {
      s.x[i] = X0 + rand() * (X1 - X0);
      s.y[i] = Y0 + rand() * (Y1 - Y0);
      s.size[i] = 0.009 + rand() * 0.01;
      s.k[i] = 1;
    }
    for (let r = 0; r < runners; r++) {
      const i = beads + r;
      s.x[i] = X0 + rand() * (X1 - X0);
      s.y[i] = Y0 + 0.3 + rand() * (Y1 - Y0 - 0.3);
      s.size[i] = 0.02 + rand() * 0.006;
      s.k[i] = 1;
      s.timer[r] = 0.5 + rand() * 3;
      for (let t = 0; t < trails; t++) {
        const j = beads + runners + r * trails + t;
        s.size[j] = s.size[i] * 0.5;
        s.k[j] = 0;
      }
    }
    return s;
  }, [beads, runners, count]);

  const write = () => {
    const mesh = ref.current;
    if (!mesh) return;
    const m = mesh.instanceMatrix.array as Float32Array;
    for (let i = 0; i < count; i++) {
      const o = i * 16;
      const sz = state.size[i] * state.k[i];
      m[o] = sz;
      m[o + 5] = sz * 1.15;
      m[o + 12] = state.x[i];
      m[o + 13] = state.y[i];
    }
    mesh.instanceMatrix.needsUpdate = true;
  };

  useLayoutEffect(() => {
    const mesh = ref.current;
    if (!mesh) return;
    const m = mesh.instanceMatrix.array as Float32Array;
    for (let i = 0; i < count; i++) {
      const o = i * 16;
      m.fill(0, o, o + 16);
      m[o + 10] = 1;
      m[o + 14] = DROP_Z;
      m[o + 15] = 1;
    }
    write();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state, count]);

  useFrame((_, delta) => {
    if (warmUp(warm, ref.current, mat.current)) return;
    const mesh = ref.current;
    const rain = blendOpacity("rainy", blendRef.current);
    if (mesh) mesh.visible = rain > 0.01;
    if (mat.current) mat.current.opacity = rain * 0.9;
    if (!mesh || !animate || rain <= 0.01) return;
    const dt = Math.min(delta, 0.1);
    const s = state;
    const { rand } = s;
    for (let r = 0; r < runners; r++) {
      const i = beads + r;
      if (s.phase[r] === 0) {
        s.timer[r] -= dt;
        if (s.timer[r] <= 0) {
          s.phase[r] = 1;
          s.v[r] = 0;
          s.left[r] = 0.04 + rand() * 0.16;
        }
      } else if (s.phase[r] === 1) {
        // ease into the slide, then run at a steady 3–8 cm/s
        s.v[r] = Math.min(0.03 + (i % 3) * 0.025, s.v[r] + dt * 0.12);
        const step = s.v[r] * dt;
        s.y[i] -= step;
        s.left[r] -= step;
        if (s.y[i] < Y0 + 0.02) {
          s.phase[r] = 2;
        } else if (s.left[r] <= 0) {
          // stop, and leave a small bead where it rested
          const j = beads + runners + r * trails + s.nextTrail[r];
          s.x[j] = s.x[i];
          s.y[j] = s.y[i] + s.size[i] * 0.9;
          s.k[j] = 1;
          s.nextTrail[r] = (s.nextTrail[r] + 1) % trails;
          s.phase[r] = 0;
          s.timer[r] = 1 + rand() * 3;
        }
      } else if (s.phase[r] === 2) {
        s.k[i] = Math.max(0, s.k[i] - dt / 0.4);
        if (s.k[i] === 0) {
          s.x[i] = X0 + rand() * (X1 - X0);
          s.y[i] = Y1 - 0.05 - rand() * 0.3;
          s.phase[r] = 3;
        }
      } else {
        s.k[i] = Math.min(1, s.k[i] + dt / 0.6);
        if (s.k[i] === 1) {
          s.phase[r] = 0;
          s.timer[r] = 0.5 + rand() * 2;
        }
      }
      for (let t = 0; t < trails; t++) {
        const j = beads + runners + r * trails + t;
        if (s.k[j] > 0) s.k[j] = Math.max(0, s.k[j] - dt / 6);
      }
    }
    write();
  });

  return (
    <instancedMesh ref={ref} args={[shared.quad, undefined, count]} frustumCulled={false} renderOrder={RENDER_ORDER.glassDrops} userData={{ noGlow: true }}>
      <meshBasicMaterial ref={mat} map={shared.tex} transparent opacity={0} depthWrite={false} toneMapped={false} />
    </instancedMesh>
  );
}
