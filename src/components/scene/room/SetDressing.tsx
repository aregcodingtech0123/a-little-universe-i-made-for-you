"use client";

import { RoundedBox } from "@react-three/drei";
import { useRef } from "react";
import { Color, type MeshBasicMaterial, type MeshStandardMaterial, type PointLight } from "three";
import { palette } from "@/lib/palette";
import { tintBulb, useLightLevel } from "../useLightLevel";
import { ROOM } from "./dimensions";

/** Non-interactive furniture that gives the room its lived-in composition. */
export function SetDressing({ animate }: { animate: boolean }) {
  return (
    <group>
      <Bed />
      <Rug />
      <Armchair />
      <FloorLamp animate={animate} />
      <Plant position={[-2.6, 0, -2.12]} />
      <Door />
      <Pendant animate={animate} />
    </group>
  );
}

function Bed() {
  const backZ = ROOM.backZ;
  return (
    <group position={[2.12, 0, backZ]}>
      {/* headboard — upholstered emerald on a walnut frame */}
      <RoundedBox args={[1.72, 1.12, 0.1]} radius={0.04} position={[0, 0.66, 0.07]} castShadow receiveShadow>
        <meshStandardMaterial color={palette.walnut} roughness={0.7} />
      </RoundedBox>
      <RoundedBox args={[1.56, 0.78, 0.06]} radius={0.05} position={[0, 0.74, 0.14]} castShadow>
        <meshStandardMaterial color={palette.emeraldDeep} roughness={0.95} />
      </RoundedBox>
      {/* frame + mattress */}
      <mesh position={[0, 0.17, 1.08]} castShadow receiveShadow>
        <boxGeometry args={[1.66, 0.26, 2.0]} />
        <meshStandardMaterial color={palette.walnut} roughness={0.7} />
      </mesh>
      <RoundedBox args={[1.56, 0.2, 1.92]} radius={0.06} position={[0, 0.39, 1.08]} castShadow receiveShadow>
        <meshStandardMaterial color={palette.paper} roughness={0.95} />
      </RoundedBox>
      {/* duvet, folded back */}
      <RoundedBox args={[1.62, 0.09, 1.3]} radius={0.04} position={[0, 0.51, 1.38]} castShadow receiveShadow>
        <meshStandardMaterial color={palette.cream} roughness={1} />
      </RoundedBox>
      <RoundedBox args={[1.64, 0.12, 0.22]} radius={0.05} position={[0, 0.54, 0.78]} castShadow>
        <meshStandardMaterial color={palette.creamWarm} roughness={1} />
      </RoundedBox>
      {/* throw across the foot */}
      <RoundedBox args={[1.68, 0.1, 0.5]} radius={0.04} position={[0, 0.56, 1.75]} castShadow>
        <meshStandardMaterial color={palette.sageDeep} roughness={1} />
      </RoundedBox>
      {/* pillows */}
      {[-0.38, 0.38].map((x) => (
        <RoundedBox key={x} args={[0.62, 0.16, 0.36]} radius={0.07} position={[x, 0.58, 0.36]} rotation-x={-0.25} castShadow>
          <meshStandardMaterial color={palette.paper} roughness={1} />
        </RoundedBox>
      ))}
      <RoundedBox args={[0.36, 0.3, 0.12]} radius={0.06} position={[0.15, 0.66, 0.52]} rotation={[-0.3, 0.15, 0]} castShadow>
        <meshStandardMaterial color={palette.sage} roughness={1} />
      </RoundedBox>
    </group>
  );
}

function Rug() {
  return (
    <group position={[0.15, 0, -0.35]}>
      <mesh rotation-x={-Math.PI / 2} position-y={0.004} receiveShadow>
        <planeGeometry args={[2.9, 2.0]} />
        <meshStandardMaterial color="#bfa883" roughness={1} />
      </mesh>
      <mesh rotation-x={-Math.PI / 2} position-y={0.006} receiveShadow>
        <planeGeometry args={[2.7, 1.8]} />
        <meshStandardMaterial color={palette.emerald} roughness={1} />
      </mesh>
      <mesh rotation-x={-Math.PI / 2} position-y={0.008} receiveShadow>
        <planeGeometry args={[2.3, 1.4]} />
        <meshStandardMaterial color={palette.emeraldDeep} roughness={1} />
      </mesh>
    </group>
  );
}

function Armchair() {
  const velvet = <meshStandardMaterial color={palette.emerald} roughness={0.85} />;
  return (
    <group position={[-2.05, 0, 0.95]} rotation-y={0.75}>
      <RoundedBox args={[0.82, 0.18, 0.74]} radius={0.06} position={[0, 0.4, 0]} castShadow receiveShadow>
        {velvet}
      </RoundedBox>
      <RoundedBox args={[0.82, 0.66, 0.16]} radius={0.07} position={[0, 0.74, -0.3]} rotation-x={-0.12} castShadow>
        {velvet}
      </RoundedBox>
      {[-0.39, 0.39].map((x) => (
        <RoundedBox key={x} args={[0.12, 0.3, 0.7]} radius={0.05} position={[x, 0.56, 0]} castShadow>
          {velvet}
        </RoundedBox>
      ))}
      <RoundedBox args={[0.36, 0.28, 0.1]} radius={0.05} position={[0.12, 0.62, -0.16]} rotation={[-0.2, -0.3, 0.1]} castShadow>
        <meshStandardMaterial color={palette.cream} roughness={1} />
      </RoundedBox>
      {[
        [-0.33, -0.28],
        [0.33, -0.28],
        [-0.33, 0.28],
        [0.33, 0.28],
      ].map(([x, z]) => (
        <mesh key={`${x}${z}`} position={[x, 0.15, z]} castShadow>
          <cylinderGeometry args={[0.022, 0.016, 0.3, 8]} />
          <meshStandardMaterial color={palette.walnut} roughness={0.6} />
        </mesh>
      ))}
    </group>
  );
}

const FLOOR_LAMP_INTENSITY = 2.4;
const FLOOR_SHADE_GLOW = 0.55;

function FloorLamp({ animate }: { animate: boolean }) {
  const light = useRef<PointLight>(null);
  const shade = useRef<MeshStandardMaterial>(null);
  useLightLevel("floor", animate, (level) => {
    if (light.current) light.current.intensity = FLOOR_LAMP_INTENSITY * level;
    if (shade.current) shade.current.emissiveIntensity = FLOOR_SHADE_GLOW * level;
  });
  return (
    <group position={[-2.58, 0, 0.22]}>
      <mesh position={[0, 0.015, 0]} castShadow>
        <cylinderGeometry args={[0.16, 0.18, 0.03, 24]} />
        <meshStandardMaterial color={palette.brass} metalness={0.7} roughness={0.35} />
      </mesh>
      <mesh position={[0, 0.75, 0]} castShadow>
        <cylinderGeometry args={[0.012, 0.012, 1.5, 8]} />
        <meshStandardMaterial color={palette.brass} metalness={0.7} roughness={0.35} />
      </mesh>
      <mesh position={[0, 1.55, 0]} userData={{ noGlow: true }}>
        <cylinderGeometry args={[0.15, 0.22, 0.3, 24, 1, true]} />
        <meshStandardMaterial
          ref={shade}
          color={palette.cream}
          emissive={palette.lampGlow}
          emissiveIntensity={FLOOR_SHADE_GLOW}
          roughness={1}
          side={2}
        />
      </mesh>
      <pointLight ref={light} position={[0, 1.5, 0]} color={palette.lampGlow} intensity={FLOOR_LAMP_INTENSITY} distance={5} decay={2} />
    </group>
  );
}

function Plant({ position }: { position: [number, number, number] }) {
  const leaves: [number, number, number, number][] = [
    [0, 0.72, 0, 0.2],
    [0.12, 0.86, 0.05, 0.16],
    [-0.1, 0.92, -0.04, 0.17],
    [0.03, 1.06, 0.08, 0.13],
    [-0.06, 0.66, 0.12, 0.14],
  ];
  return (
    <group position={position}>
      <mesh position={[0, 0.2, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.17, 0.13, 0.4, 20]} />
        <meshStandardMaterial color={palette.cream} roughness={0.8} />
      </mesh>
      <mesh position={[0, 0.48, 0]} castShadow>
        <cylinderGeometry args={[0.01, 0.014, 0.3, 6]} />
        <meshStandardMaterial color={palette.walnut} />
      </mesh>
      {leaves.map(([x, y, z, r], i) => (
        <mesh key={i} position={[x, y, z]} scale={[1, 0.8, 1]} castShadow>
          <icosahedronGeometry args={[r, 0]} />
          <meshStandardMaterial color={i % 2 ? palette.sageDeep : palette.emerald} roughness={0.9} flatShading />
        </mesh>
      ))}
    </group>
  );
}

function Door() {
  const x = ROOM.maxX - 0.04;
  return (
    <group position={[x, 0, 0.95]}>
      <mesh position={[0, 1.04, 0]}>
        <boxGeometry args={[0.06, 2.14, 1.02]} />
        <meshStandardMaterial color={palette.cream} roughness={0.7} />
      </mesh>
      <mesh position={[-0.012, 1.0, 0]} receiveShadow>
        <boxGeometry args={[0.04, 2.0, 0.88]} />
        <meshStandardMaterial color={palette.navyInk} roughness={0.8} />
      </mesh>
      <mesh position={[-0.05, 1.0, -0.34]}>
        <sphereGeometry args={[0.03, 12, 12]} />
        <meshStandardMaterial color={palette.brass} metalness={0.8} roughness={0.3} />
      </mesh>
    </group>
  );
}

const PENDANT_BULB = new Color("#ffe3b8");

function Pendant({ animate }: { animate: boolean }) {
  const bulb = useRef<MeshBasicMaterial>(null);
  useLightLevel("ceiling", animate, (level) => {
    if (bulb.current) tintBulb(bulb.current, PENDANT_BULB, level);
  });
  return (
    <group position={[0.3, ROOM.height, -0.55]}>
      <mesh position={[0, -0.18, 0]}>
        <cylinderGeometry args={[0.004, 0.004, 0.36, 4]} />
        <meshStandardMaterial color="#222" />
      </mesh>
      <mesh position={[0, -0.42, 0]} userData={{ noGlow: true }}>
        <coneGeometry args={[0.2, 0.16, 28, 1, true]} />
        <meshStandardMaterial color={palette.brass} metalness={0.6} roughness={0.35} side={2} />
      </mesh>
      <mesh position={[0, -0.46, 0]} userData={{ noGlow: true }}>
        <sphereGeometry args={[0.05, 16, 16]} />
        <meshBasicMaterial ref={bulb} color="#ffe3b8" toneMapped={false} />
      </mesh>
    </group>
  );
}
