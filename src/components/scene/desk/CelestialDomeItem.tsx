"use client";

import { RoundedBox } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { useRef } from "react";
import { AdditiveBlending, Group } from "three";
import { DOME_DESK_LOCAL } from "@/lib/celestialDomeFocus";
import { DOME_HIT_BOX } from "@/lib/celestialDomeDeskClearance";
import { palette } from "@/lib/palette";
import { HitArea, Interactive } from "../Interactive";
import { CelestialUniverse } from "./CelestialUniverse";
import type { DomeInteraction } from "./motion";

/** Matches `Desk.tsx` `SURFACE` (TOP_Y + TOP_H/2). */
const DESK_SURFACE = 0.75 + 0.045 / 2;

const BASE_H = 0.03;
const BASE_R = 0.064;
const DOME_R = 0.068;
/** Interior transparent layers use 11–15 (see `CelestialUniverse`); the glass is drawn after them. */
const RENDER_GLASS = 20;

const WOOD = <meshStandardMaterial color={palette.emeraldDeep} roughness={0.52} />;
const WOOD_TOP = <meshStandardMaterial color="#1c3328" roughness={0.48} />;
const BRASS = <meshStandardMaterial color={palette.brass} metalness={0.78} roughness={0.34} />;

interface CelestialDomeItemProps {
  dome: DomeInteraction;
  animate: boolean;
}

export function CelestialDomeItem({ dome, animate }: CelestialDomeItemProps) {
  const root = useRef<Group>(null);

  const domeAwake =
    dome.focusPhase === "active" || dome.message !== null || dome.messageClosing !== null;

  useFrame(() => {
    const lift = dome.hovered && dome.enabled && !domeAwake ? 0.004 : 0;
    if (root.current) root.current.position.y = DESK_SURFACE + BASE_H / 2 + lift;
  });

  return (
    <Interactive
      id="celestial-dome"
      enabled={dome.enabled}
      onSelect={() => dome.onFocus()}
      onHover={(id) => dome.onHover(id === "celestial-dome")}
    >
      <group
        ref={root}
        position={[DOME_DESK_LOCAL.x, DESK_SURFACE + BASE_H / 2, DOME_DESK_LOCAL.z]}
        rotation-y={DOME_DESK_LOCAL.yaw}
      >
        <mesh position={[0, -BASE_H / 2 + 0.002, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[BASE_R, BASE_R * 1.04, BASE_H, 28]} />
          {WOOD}
        </mesh>
        <mesh position={[0, -BASE_H / 2 + BASE_H - 0.004, 0]}>
          <cylinderGeometry args={[BASE_R * 0.94, BASE_R * 0.98, 0.006, 28]} />
          {WOOD_TOP}
        </mesh>
        <mesh position={[0, -BASE_H / 2 + 0.003, 0]} rotation-x={Math.PI / 2} userData={{ noGlow: true }}>
          <torusGeometry args={[BASE_R * 0.98, 0.0025, 8, 32]} />
          {BRASS}
        </mesh>
        <RoundedBox args={[BASE_R * 1.35, 0.005, BASE_R * 1.35]} radius={0.002} position={[0, -BASE_H / 2 - 0.001, 0]} receiveShadow>
          {WOOD_TOP}
        </RoundedBox>

        {/* The miniature universe. Its origin is the pedestal top. */}
        <group position={[0, 0.016, 0]}>
          <CelestialUniverse awake={domeAwake} animate={animate} />
        </group>

        {/*
          Glass: plain alpha blending (no `transmission`). Transmission would re-render the
          whole room into an offscreen target every frame and refract/hide the interior at
          grazing angles; a low-opacity clear-coated shell keeps the stars always visible.
          It is drawn after every interior layer and never writes depth.
        */}
        <mesh position={[0, 0.018, 0]} renderOrder={RENDER_GLASS} userData={{ noGlow: true }}>
          <sphereGeometry args={[DOME_R, 40, 24, 0, Math.PI * 2, 0, Math.PI * 0.5]} />
          <meshPhysicalMaterial
            color="#e4f0ff"
            transparent
            opacity={0.13}
            roughness={0.04}
            metalness={0}
            ior={1.45}
            clearcoat={1}
            clearcoatRoughness={0.05}
            specularIntensity={1}
            envMapIntensity={0.6}
            depthWrite={false}
          />
        </mesh>
        {/* base ring where the glass meets the pedestal */}
        <mesh position={[0, 0.0035, 0]} rotation-x={Math.PI / 2} renderOrder={RENDER_GLASS} userData={{ noGlow: true }}>
          <torusGeometry args={[DOME_R * 0.97, 0.0032, 10, 40]} />
          <meshPhysicalMaterial color="#dff0ff" transparent opacity={0.4} roughness={0.1} metalness={0.1} depthWrite={false} />
        </mesh>
        {/* a soft reflection stroke lying on the glass, upper left */}
        <GlassStroke arc={0.34} angle={2.1} width={0.0007} opacity={0.26} />

        <HitArea position={DOME_HIT_BOX.centre} size={DOME_HIT_BOX.size} />
      </group>
    </Interactive>
  );
}

/** A thin arc on a great circle of the glass, turned towards the viewer. */
function GlassStroke({ arc, angle, width, opacity }: { arc: number; angle: number; width: number; opacity: number }) {
  return (
    <group position={[0, 0.018, 0]} rotation-y={0.78}>
      <mesh rotation-z={angle} renderOrder={RENDER_GLASS + 1} userData={{ noGlow: true }}>
        <torusGeometry args={[DOME_R * 0.992, width, 6, 40, arc]} />
        <meshBasicMaterial color="#ffffff" transparent opacity={opacity} blending={AdditiveBlending} depthWrite={false} toneMapped={false} />
      </mesh>
    </group>
  );
}
