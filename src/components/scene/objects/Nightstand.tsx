"use client";

import { useFrame } from "@react-three/fiber";
import { useRef } from "react";
import { Group, Mesh } from "three";
import { palette } from "@/lib/palette";
import { localHitBox, NIGHTSTAND_D, NIGHTSTAND_GROUP, NIGHTSTAND_W } from "@/lib/hitVolumes/overview";
import { HitArea, Interactive } from "../Interactive";
import { smooth } from "../desk/motion";
import { DrawerEnvelope } from "../drawer/DrawerEnvelope";
import type { DeskInteraction } from "../desk/motion";
import { useDrawerController, type DrawerInteraction } from "../drawer/motion";
import { MusicBoxItem } from "../nightstand/MusicBoxItem";
import { useLightLevel } from "../useLightLevel";

const W = NIGHTSTAND_W;
const D = NIGHTSTAND_D;
const LEG = 0.12;
const SLOT_Y = 0.38;
const SLOT_H = 0.14;
const TOP_Y = SLOT_Y + SLOT_H;
const OPEN_DISTANCE = 0.27;
/** The drawer's floor, and where the envelope lies on it (in the drawer's own space). */
const FLOOR_Y = SLOT_Y + 0.02;
const ENVELOPE_AT: [number, number, number] = [-0.01, FLOOR_Y + 0.0035, 0.06];
const noop = () => {};

interface NightstandProps {
  drawer: DrawerInteraction;
  musicBox: DeskInteraction;
  animate: boolean;
  /** The drawer hotspot is the focused object (the camera is on it or arriving). */
  focused: boolean;
}

/**
 * Bedside table with a small drawer. The drawer starts shut; clicking it slides it out, and
 * the envelope inside is the next level (see `lib/navigation.ts`). A single controller
 * (`useDrawerController`) owns the drawer's position and the envelope's timeline: this is the
 * only place the drawer moves.
 */
export function Nightstand({ drawer: drawerState, musicBox, animate, focused }: NightstandProps) {
  const drawer = useRef<Group>(null);
  const flame = useRef<Mesh>(null);
  // The candle has no light of its own (it is a glowing flame only): its switch snuffs the flame.
  const flameLevel = useLightLevel("candle", animate, (level) => {
    if (flame.current) flame.current.visible = level > 0.02;
  });
  const { progress, step } = useDrawerController(drawerState, animate);
  const frontOn = drawerState.enabled && drawerState.stage === 0;

  useFrame(({ clock }, delta) => {
    step(delta);
    if (drawer.current) drawer.current.position.z = OPEN_DISTANCE * smooth(progress.current.slide, 0, 1);
    if (flame.current && animate) {
      const t = clock.elapsedTime;
      const f = 1 + Math.sin(t * 9) * 0.06 + Math.sin(t * 23) * 0.04;
      flame.current.scale.set(flameLevel.current, f * flameLevel.current, flameLevel.current);
    } else if (flame.current) {
      flame.current.scale.setScalar(flameLevel.current);
    }
  });

  const walnut = <meshStandardMaterial color={palette.walnut} roughness={0.6} />;

  return (
    <group position={NIGHTSTAND_GROUP}>
      {/* legs */}
      {[
        [-1, -1],
        [1, -1],
        [-1, 1],
        [1, 1],
      ].map(([sx, sz]) => (
        <mesh key={`${sx}${sz}`} position={[sx * (W / 2 - 0.03), LEG / 2, sz * (D / 2 - 0.03)]} castShadow>
          <cylinderGeometry args={[0.016, 0.012, LEG, 8]} />
          {walnut}
        </mesh>
      ))}
      {/* lower body */}
      <mesh position={[0, LEG + (SLOT_Y - LEG) / 2, 0]} castShadow receiveShadow>
        <boxGeometry args={[W, SLOT_Y - LEG, D]} />
        {walnut}
      </mesh>
      {/* slot sides + back (hollow so the drawer can slide) */}
      {[-1, 1].map((s) => (
        <mesh key={s} position={[s * (W / 2 - 0.0125), SLOT_Y + SLOT_H / 2, 0]} castShadow>
          <boxGeometry args={[0.025, SLOT_H, D]} />
          {walnut}
        </mesh>
      ))}
      <mesh position={[0, SLOT_Y + SLOT_H / 2, -D / 2 + 0.01]}>
        <boxGeometry args={[W, SLOT_H, 0.02]} />
        {walnut}
      </mesh>
      {/* top */}
      <mesh position={[0, TOP_Y + 0.02, 0]} castShadow receiveShadow>
        <boxGeometry args={[W + 0.03, 0.04, D + 0.02]} />
        <meshStandardMaterial color={palette.oak} roughness={0.5} />
      </mesh>

      {/* drawer: clicking its front opens it; the envelope rides along inside */}
      <group ref={drawer}>
        <Interactive id="drawer-front" nested enabled={frontOn} onSelect={drawerState.onUp} onHover={noop}>
          <Drawer />
          {/* only while the drawer can be opened: a disabled hit box would otherwise catch the
              ray meant for the envelope behind it and hand it to the hotspot, which swallows it */}
          {frontOn && <HitArea position={[0, SLOT_Y + SLOT_H / 2, D / 2]} size={[W, SLOT_H + 0.05, 0.14]} />}
        </Interactive>
        <DrawerEnvelope progress={progress} drawer={drawerState} position={ENVELOPE_AT} />
      </group>

      {/* on top: triangular layout — candle back-left, book back-right, music box front-center */}
      <group position={[-0.11, TOP_Y + 0.04, -0.075]}>
        <mesh position={[0, 0.05, 0]} castShadow>
          <cylinderGeometry args={[0.035, 0.035, 0.1, 18]} />
          <meshStandardMaterial color={palette.paper} roughness={0.7} />
        </mesh>
        <mesh ref={flame} position={[0, 0.125, 0]} userData={{ noGlow: true }}>
          <coneGeometry args={[0.011, 0.04, 10]} />
          <meshBasicMaterial color="#ffc677" toneMapped={false} />
        </mesh>
      </group>
      <mesh position={[0.095, TOP_Y + 0.055, -0.085]} rotation-y={0.28} castShadow>
        <boxGeometry args={[0.15, 0.03, 0.2]} />
        <meshStandardMaterial color={palette.emerald} roughness={0.8} />
      </mesh>

      <MusicBoxItem desk={musicBox} animate={animate} />

      {/* A generous tap target for choosing the drawer from the room. Once it is the focused
          object it must step aside: it encloses the nightstand, so it would otherwise be hit
          before the drawer and the envelope inside it. */}
      {!focused && <HitArea {...localHitBox("drawer")} />}
    </group>
  );
}

function Drawer() {
  const inner = W - 0.06;
  const depth = D - 0.06;
  const h = SLOT_H - 0.02;
  const y = SLOT_Y + 0.01;
  const z = D / 2 - depth / 2 - 0.01;
  const pale = <meshStandardMaterial color={palette.oakLight} roughness={0.6} />;
  return (
    <group>
      {/* front */}
      <mesh position={[0, SLOT_Y + SLOT_H / 2, D / 2 - 0.005]} castShadow>
        <boxGeometry args={[W - 0.05, SLOT_H - 0.012, 0.022]} />
        <meshStandardMaterial color={palette.oak} roughness={0.5} />
      </mesh>
      <mesh position={[0, SLOT_Y + SLOT_H / 2, D / 2 + 0.016]}>
        <sphereGeometry args={[0.016, 12, 12]} />
        <meshStandardMaterial color={palette.brass} metalness={0.8} roughness={0.3} />
      </mesh>
      {/* box */}
      <mesh position={[0, y + 0.005, z]} receiveShadow>
        <boxGeometry args={[inner, 0.01, depth]} />
        {pale}
      </mesh>
      {[-1, 1].map((s) => (
        <mesh key={s} position={[s * (inner / 2 - 0.006), y + h / 2, z]}>
          <boxGeometry args={[0.012, h, depth]} />
          {pale}
        </mesh>
      ))}
      <mesh position={[0, y + h / 2, z - depth / 2 + 0.006]}>
        <boxGeometry args={[inner, h, 0.012]} />
        {pale}
      </mesh>
      {/* keepsakes: velvet ring box + ribboned letters (placeholders), kept to the back so the
          envelope can lie at the front */}
      <group position={[-0.13, y + 0.01, z - 0.12]}>
        <mesh position={[0, 0.025, 0]} castShadow>
          <boxGeometry args={[0.07, 0.05, 0.07]} />
          <meshStandardMaterial color={palette.emerald} roughness={0.95} />
        </mesh>
        <mesh position={[0, 0.052, 0]}>
          <boxGeometry args={[0.072, 0.006, 0.072]} />
          <meshStandardMaterial color={palette.brass} metalness={0.6} roughness={0.35} />
        </mesh>
      </group>
      <group position={[0.11, y + 0.01, z - 0.095]} rotation-y={0.15}>
        <mesh position={[0, 0.02, 0]} castShadow>
          <boxGeometry args={[0.17, 0.04, 0.12]} />
          <meshStandardMaterial color={palette.paper} roughness={0.95} />
        </mesh>
        <mesh position={[0, 0.02, 0]}>
          <boxGeometry args={[0.02, 0.043, 0.123]} />
          <meshStandardMaterial color={palette.rose} roughness={0.7} />
        </mesh>
        <mesh position={[0, 0.02, 0]}>
          <boxGeometry args={[0.173, 0.043, 0.02]} />
          <meshStandardMaterial color={palette.rose} roughness={0.7} />
        </mesh>
      </group>
    </group>
  );
}
