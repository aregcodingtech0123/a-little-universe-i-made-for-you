"use client";

import { useLayoutEffect, useRef } from "react";
import { Color, type Group, type MeshBasicMaterial, type MeshStandardMaterial, type PointLight } from "three";
import { palette } from "@/lib/palette";
import { stripRaycast } from "@/lib/raycast";
import { LetterItem } from "../desk/LetterItem";
import { NotebookItem } from "../desk/NotebookItem";
import { CraneItem, PenItem } from "../desk/SmallItems";
import type { DeskItemProps } from "../desk/motion";
import { ROOM, WINDOW } from "../room/dimensions";
import { tintBulb, useLightLevel } from "../useLightLevel";

const TOP_Y = 0.75;
const TOP_H = 0.045;
const SURFACE = TOP_Y + TOP_H / 2;

/** Writing desk under the window: letters, notebook, pen, crane, lamp, mug, chair. */
interface DeskProps extends DeskItemProps {
  /** Hide the lamp's meshes (not its light) while the Window view is framed. */
  lampHidden?: boolean;
}

export function Desk({ desk, animate, lampHidden = false }: DeskProps) {
  const item = { desk, animate, surface: SURFACE };
  const decor = useRef<Group>(null);
  useLayoutEffect(() => {
    stripRaycast(decor.current);
  }, []);
  return (
    <group position={[WINDOW.centerX, 0, ROOM.backZ + 0.33]}>
      <group ref={decor}>
        <DeskFrame />
        <EnvelopeStack />
        <DeskLamp hidden={lampHidden} animate={animate} />
        <Mug position={[0.12, SURFACE, -0.16]} />
        <BookStack position={[-0.5, SURFACE, -0.12]} />
        <Chair />
      </group>
      <LetterItem {...item} />
      <NotebookItem {...item} />
      <PenItem {...item} />
      <CraneItem {...item} />
    </group>
  );
}

function DeskFrame() {
  const wood = <meshStandardMaterial color={palette.oak} roughness={0.55} />;
  const legs: [number, number][] = [
    [-0.6, -0.26],
    [0.6, -0.26],
    [-0.6, 0.26],
    [0.6, 0.26],
  ];
  return (
    <group>
      <mesh position={[0, TOP_Y, 0]} castShadow receiveShadow>
        <boxGeometry args={[1.3, TOP_H, 0.62]} />
        {wood}
      </mesh>
      {legs.map(([x, z]) => (
        <mesh key={`${x}${z}`} position={[x, TOP_Y / 2, z]} castShadow>
          <boxGeometry args={[0.05, TOP_Y, 0.05]} />
          {wood}
        </mesh>
      ))}
      {/* apron with a slim drawer */}
      <mesh position={[0, TOP_Y - 0.07, 0.29]} castShadow>
        <boxGeometry args={[1.16, 0.09, 0.02]} />
        <meshStandardMaterial color={palette.oakLight} roughness={0.6} />
      </mesh>
      <mesh position={[0, TOP_Y - 0.07, 0.305]}>
        <sphereGeometry args={[0.014, 10, 10]} />
        <meshStandardMaterial color={palette.brass} metalness={0.8} roughness={0.3} />
      </mesh>
    </group>
  );
}

/** Older envelopes underneath the letter. */
function EnvelopeStack() {
  const envelopes = [
    { y: 0, r: 0.12, c: palette.paper },
    { y: 0.006, r: -0.08, c: palette.cream },
    { y: 0.012, r: 0.24, c: palette.creamWarm },
  ];
  return (
    <group position={[-0.28, SURFACE, 0.06]}>
      {envelopes.map((e, i) => (
        <mesh key={i} position={[0, e.y + 0.003, 0]} rotation-y={e.r} castShadow receiveShadow>
          <boxGeometry args={[0.22, 0.005, 0.15]} />
          <meshStandardMaterial color={e.c} roughness={0.95} />
        </mesh>
      ))}
    </group>
  );
}

/**
 * In the Window view the shade sits in front of the lower pane and no camera pose
 * inside the room can frame it out, so only there its meshes are hidden. The light
 * stays mounted: changing the scene's light count would recompile every material.
 */
const DESK_LAMP_INTENSITY = 1.1;
const DESK_SHADE_GLOW = 0.12;
const DESK_BULB = new Color("#ffe6c0");

function DeskLamp({ hidden, animate }: { hidden: boolean; animate: boolean }) {
  const light = useRef<PointLight>(null);
  const shade = useRef<MeshStandardMaterial>(null);
  const bulb = useRef<MeshBasicMaterial>(null);
  useLightLevel("desk", animate, (level) => {
    if (light.current) light.current.intensity = DESK_LAMP_INTENSITY * level;
    if (shade.current) shade.current.emissiveIntensity = DESK_SHADE_GLOW * level;
    if (bulb.current) tintBulb(bulb.current, DESK_BULB, level);
  });
  const brass = <meshStandardMaterial color={palette.brass} metalness={0.7} roughness={0.35} />;
  return (
    <group position={[0.46, SURFACE, -0.14]}>
      <group visible={!hidden}>
        <mesh position={[0, 0.012, 0]} castShadow>
          <cylinderGeometry args={[0.08, 0.09, 0.024, 24]} />
          {brass}
        </mesh>
        <mesh position={[0, 0.2, 0]} rotation-z={0.12} castShadow>
          <cylinderGeometry args={[0.008, 0.008, 0.38, 8]} />
          {brass}
        </mesh>
        <group position={[-0.06, 0.38, 0.02]} rotation-z={0.5}>
          <mesh userData={{ noGlow: true }} castShadow>
            <coneGeometry args={[0.1, 0.13, 28, 1, true]} />
            <meshStandardMaterial
              ref={shade}
              color={palette.sageDeep}
              emissive={palette.lampGlow}
              emissiveIntensity={DESK_SHADE_GLOW}
              roughness={0.6}
              side={2}
            />
          </mesh>
          <mesh position={[0, -0.04, 0]} userData={{ noGlow: true }}>
            <sphereGeometry args={[0.03, 12, 12]} />
            <meshBasicMaterial ref={bulb} color="#ffe6c0" toneMapped={false} />
          </mesh>
        </group>
      </group>
      <pointLight ref={light} position={[-0.1, 0.3, 0.06]} color={palette.lampGlow} intensity={DESK_LAMP_INTENSITY} distance={3} decay={2} />
    </group>
  );
}

function Mug({ position }: { position: [number, number, number] }) {
  return (
    <group position={position}>
      <mesh position={[0, 0.045, 0]} castShadow>
        <cylinderGeometry args={[0.035, 0.032, 0.09, 20]} />
        <meshStandardMaterial color={palette.cream} roughness={0.5} />
      </mesh>
      <mesh position={[0.04, 0.05, 0]} rotation-x={Math.PI / 2}>
        <torusGeometry args={[0.02, 0.006, 8, 16]} />
        <meshStandardMaterial color={palette.cream} roughness={0.5} />
      </mesh>
      <mesh position={[0, 0.082, 0]} rotation-x={-Math.PI / 2}>
        <circleGeometry args={[0.03, 20]} />
        <meshStandardMaterial color="#3a2416" roughness={0.2} />
      </mesh>
    </group>
  );
}

function BookStack({ position }: { position: [number, number, number] }) {
  const books = [
    { h: 0.035, w: 0.2, d: 0.14, c: palette.emerald, r: 0.05 },
    { h: 0.028, w: 0.18, d: 0.13, c: palette.rose, r: -0.1 },
    { h: 0.03, w: 0.17, d: 0.12, c: palette.navy, r: 0.15 },
  ];
  let y = 0;
  return (
    <group position={position}>
      {books.map((b, i) => {
        const cy = y + b.h / 2;
        y += b.h;
        return (
          <mesh key={i} position={[0, cy, 0]} rotation-y={b.r} castShadow receiveShadow>
            <boxGeometry args={[b.w, b.h, b.d]} />
            <meshStandardMaterial color={b.c} roughness={0.8} />
          </mesh>
        );
      })}
    </group>
  );
}

function Chair() {
  const wood = <meshStandardMaterial color={palette.walnut} roughness={0.6} />;
  return (
    <group position={[0.32, 0, 0.66]} rotation-y={-0.45}>
      <mesh position={[0, 0.45, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.42, 0.035, 0.4]} />
        {wood}
      </mesh>
      <mesh position={[0, 0.465, 0]} castShadow>
        <boxGeometry args={[0.36, 0.03, 0.34]} />
        <meshStandardMaterial color={palette.sage} roughness={1} />
      </mesh>
      {[
        [-0.18, -0.17],
        [0.18, -0.17],
        [-0.18, 0.17],
        [0.18, 0.17],
      ].map(([x, z]) => (
        <mesh key={`${x}${z}`} position={[x, 0.225, z]} castShadow>
          <boxGeometry args={[0.03, 0.45, 0.03]} />
          {wood}
        </mesh>
      ))}
      {/* back faces the room (+z), so the seat points towards the desk */}
      {[-0.18, 0.18].map((x) => (
        <mesh key={x} position={[x, 0.7, 0.18]} castShadow>
          <boxGeometry args={[0.03, 0.5, 0.03]} />
          {wood}
        </mesh>
      ))}
      <mesh position={[0, 0.88, 0.18]} castShadow>
        <boxGeometry args={[0.4, 0.09, 0.025]} />
        {wood}
      </mesh>
    </group>
  );
}
