"use client";

import { RoundedBox } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import { ExtrudeGeometry, Group, Shape } from "three";
import { palette } from "@/lib/palette";
import { HitArea, Interactive } from "../Interactive";
import { smooth, useItemProgress, type DeskInteraction } from "../desk/motion";
import { useMusicBoxMelody } from "../desk/useMusicBoxMelody";

/** Matches `Nightstand.tsx` top-surface origin (group y = TOP_Y + 0.04). */
export const MUSIC_BOX_SURFACE_Y = 0.56;
/** Front-center; candle back-left (-0.11, -0.075), book back-right (0.095, -0.085). */
const REST = { x: 0.01, z: 0.105, yaw: -0.32 };

const W = 0.088;
const D = 0.072;
const BODY_H = 0.052;
const LID_H = 0.022;
const WALL = 0.009;
const R = 0.007;

const woodBody = <meshStandardMaterial color="#3a2618" roughness={0.57} />;
const woodPanel = <meshStandardMaterial color={palette.walnut} roughness={0.5} />;
const woodLid = <meshStandardMaterial color="#432c1d" roughness={0.48} />;
const woodTrim = <meshStandardMaterial color="#2e1e13" roughness={0.62} />;
const brass = <meshStandardMaterial color={palette.brass} metalness={0.84} roughness={0.3} />;
const brassAged = <meshStandardMaterial color="#b89458" metalness={0.8} roughness={0.38} />;
const gold = <meshStandardMaterial color="#d4b06a" metalness={0.88} roughness={0.24} />;
const velvetFloor = <meshStandardMaterial color={palette.emeraldDeep} roughness={0.98} />;
const velvetWall = <meshStandardMaterial color={palette.emerald} roughness={0.94} />;

function starGeometry(outer: number, inner: number, depth: number) {
  const shape = new Shape();
  const n = 5;
  for (let i = 0; i < n * 2; i++) {
    const r = i % 2 === 0 ? outer : inner;
    const a = (i * Math.PI) / n - Math.PI / 2;
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  shape.closePath();
  return new ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: 0.002,
    bevelSize: 0.002,
    bevelSegments: 3,
    curveSegments: 10,
  });
}

function BrassHinge({ x, y, z = 0 }: { x: number; y: number; z?: number }) {
  return (
    <group position={[x, y, z]}>
      <mesh rotation-z={Math.PI / 2} castShadow>
        <boxGeometry args={[0.018, 0.005, 0.012]} />
        {brassAged}
      </mesh>
      <mesh position={[0, 0.004, 0]} rotation-x={Math.PI / 2}>
        <cylinderGeometry args={[0.003, 0.003, 0.016, 8]} />
        {brass}
      </mesh>
    </group>
  );
}

interface MusicBoxItemProps {
  desk: DeskInteraction;
  animate: boolean;
}

export function MusicBoxItem({ desk, animate }: MusicBoxItemProps) {
  const root = useRef<Group>(null);
  const lid = useRef<Group>(null);
  const figurine = useRef<Group>(null);
  const glow = useRef<Group>(null);
  const step = useItemProgress("musicbox", desk, animate, 1.75);

  const open = desk.item === "musicbox" && !desk.closing;
  useMusicBoxMelody(open);

  const starInner = useMemo(() => starGeometry(0.021, 0.0095, 0.014), []);
  const starLid = useMemo(() => starGeometry(0.0115, 0.005, 0.006), []);
  useEffect(
    () => () => {
      starInner.dispose();
      starLid.dispose();
    },
    [starInner, starLid],
  );

  useFrame(({ clock }, delta) => {
    const g = root.current;
    const lidG = lid.current;
    const fig = figurine.current;
    const gl = glow.current;
    if (!g || !lidG || !fig || !gl) return;
    const { p, lift, changed } = step(delta);
    if (!changed && p === 0) return;

    g.position.set(REST.x, MUSIC_BOX_SURFACE_Y + BODY_H / 2 + lift * 0.008, REST.z);
    g.rotation.y = REST.yaw;
    const openT = smooth(p, 0.06, 0.94);
    lidG.rotation.x = -openT * Math.PI * 0.58;
    fig.rotation.y = animate && openT > 0.5 ? clock.elapsedTime * 0.45 : 0;
    fig.visible = p > 0.1;
    gl.visible = openT > 0.4;
  });

  const foot = (fx: number, fz: number) => (
    <mesh key={`${fx}${fz}`} position={[fx, -BODY_H / 2 - 0.006, fz]} castShadow>
      <sphereGeometry args={[0.0065, 10, 10]} />
      {brassAged}
    </mesh>
  );

  return (
    <Interactive id="musicbox" nested enabled={desk.enabled} onSelect={desk.onOpen} onHover={desk.onHover}>
      <group ref={root} position={[REST.x, MUSIC_BOX_SURFACE_Y + BODY_H / 2, REST.z]} rotation-y={REST.yaw}>
        {/* lower plinth & feet */}
        <RoundedBox args={[W + 0.014, 0.009, D + 0.014]} radius={0.003} position={[0, -BODY_H / 2 - 0.004, 0]} castShadow receiveShadow>
          {woodTrim}
        </RoundedBox>
        {foot(-W / 2 + 0.013, -D / 2 + 0.011)}
        {foot(W / 2 - 0.013, -D / 2 + 0.011)}
        {foot(-W / 2 + 0.013, D / 2 - 0.011)}
        {foot(W / 2 - 0.013, D / 2 - 0.011)}

        {/* main carcass */}
        <RoundedBox args={[W, BODY_H, D]} radius={R} castShadow receiveShadow>
          {woodBody}
        </RoundedBox>
        <RoundedBox args={[W - 0.016, BODY_H - 0.014, D - 0.016]} radius={R * 0.65} position={[0, 0.001, 0]}>
          {woodPanel}
        </RoundedBox>
        {/* waist moulding */}
        <mesh position={[0, -BODY_H / 2 + 0.01, 0]}>
          <boxGeometry args={[W + 0.006, 0.006, D + 0.006]} />
          {woodTrim}
        </mesh>
        {/* body/lid separation reveal */}
        <mesh position={[0, BODY_H / 2 - 0.001, 0]}>
          <boxGeometry args={[W + 0.002, 0.003, D + 0.002]} />
          {woodTrim}
        </mesh>

        {[
          [-W / 2 + 0.005, D / 2 - 0.005],
          [W / 2 - 0.005, D / 2 - 0.005],
        ].map(([x, z]) => (
          <mesh key={`${x}${z}`} position={[x, -0.004, z]}>
            <boxGeometry args={[0.007, 0.022, 0.007]} />
            {brassAged}
          </mesh>
        ))}

        {/* front clasp — plate, hasp, knob */}
        <group position={[0, -0.005, D / 2 + 0.002]}>
          <mesh position={[0, 0, 0]} castShadow>
            <boxGeometry args={[0.026, 0.032, 0.004]} />
            {brassAged}
          </mesh>
          <mesh position={[0, 0.01, 0.004]} rotation-x={0.15}>
            <boxGeometry args={[0.018, 0.008, 0.003]} />
            {brass}
          </mesh>
          <mesh position={[0, -0.012, 0.005]}>
            <sphereGeometry args={[0.0055, 12, 12]} />
            {gold}
          </mesh>
        </group>

        {/* interior */}
        <group position={[0, BODY_H / 2 - WALL, 0]}>
          <mesh position={[0, WALL / 2, 0]} receiveShadow>
            <boxGeometry args={[W - WALL * 2.2, WALL, D - WALL * 2.2]} />
            {velvetFloor}
          </mesh>
          {[-1, 1].map((s) => (
            <mesh key={s} position={[s * (W / 2 - WALL), BODY_H * 0.13, 0]}>
              <boxGeometry args={[WALL * 0.85, BODY_H * 0.24, D - WALL * 2.2]} />
              {velvetWall}
            </mesh>
          ))}
          <mesh position={[0, BODY_H * 0.13, -(D / 2 - WALL)]}>
            <boxGeometry args={[W - WALL * 2.2, BODY_H * 0.24, WALL * 0.85]} />
            {velvetWall}
          </mesh>
          {/* brass interior lip */}
          {[-1, 1].map((s) => (
            <mesh key={`trim-${s}`} position={[s * (W / 2 - WALL * 1.1), BODY_H * 0.245, 0]}>
              <boxGeometry args={[0.0025, 0.004, D - WALL * 2.4]} />
              {brass}
            </mesh>
          ))}
          <mesh position={[0, BODY_H * 0.245, -(D / 2 - WALL * 1.1)]}>
            <boxGeometry args={[W - WALL * 2.4, 0.004, 0.0025]} />
            {brass}
          </mesh>
          {/* turntable */}
          <mesh position={[0, 0.012, 0]} rotation-x={Math.PI / 2}>
            <cylinderGeometry args={[0.024, 0.026, 0.0035, 22]} />
            {brassAged}
          </mesh>
          <mesh position={[0, 0.0145, 0]} rotation-x={Math.PI / 2}>
            <cylinderGeometry args={[0.0035, 0.0035, 0.018, 10]} />
            {brass}
          </mesh>
          <group ref={figurine} position={[0, 0.028, 0]} visible={false}>
            <mesh geometry={starInner} rotation-x={Math.PI / 2} castShadow>
              {gold}
            </mesh>
          </group>
          <group ref={glow} visible={false}>
            <pointLight color={palette.lampGlow} intensity={0.18} distance={0.18} decay={2} position={[0, 0.028, 0]} />
          </group>
        </group>

        {/* body-side hinge leaves */}
        <BrassHinge x={-0.026} y={BODY_H / 2 - 0.003} z={-D / 2 + 0.01} />
        <BrassHinge x={0.026} y={BODY_H / 2 - 0.003} z={-D / 2 + 0.01} />

        {/* hinged lid */}
        <group ref={lid} position={[0, BODY_H / 2 + 0.001, -D / 2 + 0.008]}>
          <RoundedBox args={[W - 0.004, LID_H, D - 0.004]} radius={R * 0.85} position={[0, LID_H / 2, D / 2 - 0.008]} castShadow receiveShadow>
            {woodLid}
          </RoundedBox>
          {/* soft dome */}
          <mesh position={[0, LID_H + 0.004, D / 2 - 0.008]} scale={[1, 0.32, 1]} castShadow>
            <sphereGeometry args={[W * 0.46, 16, 12]} />
            {woodLid}
          </mesh>
          {/* brass inlay frame on lid */}
          <mesh position={[0, LID_H + 0.007, D / 2 - 0.008]} rotation-x={-Math.PI / 2}>
            <ringGeometry args={[0.014, 0.02, 4]} />
            {brass}
          </mesh>
          <mesh position={[0, LID_H + 0.0075, D / 2 - 0.008]} rotation-x={Math.PI / 2} rotation-z={Math.PI / 4}>
            <boxGeometry args={[0.038, 0.0015, 0.038]} />
            {brassAged}
          </mesh>
          {/* signature lid star */}
          <mesh geometry={starLid} position={[0, LID_H + 0.01, D / 2 - 0.008]} rotation-x={Math.PI / 2} castShadow>
            {gold}
          </mesh>
          <BrassHinge x={-0.026} y={LID_H * 0.42} z={0} />
          <BrassHinge x={0.026} y={LID_H * 0.42} z={0} />
        </group>

        <HitArea position={[0, 0, 0]} size={[W + 0.06, BODY_H + LID_H + 0.1, D + 0.06]} />
      </group>
    </Interactive>
  );
}