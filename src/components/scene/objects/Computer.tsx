"use client";

import { RoundedBox } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import { AdditiveBlending, DoubleSide, Group, MeshBasicMaterial, PlaneGeometry } from "three";
import { COMPUTER_HIT_BOX, COMPUTER_MONITOR, COMPUTER_SCREEN, COMPUTER_TABLE } from "@/lib/computer/placement";
import { palette } from "@/lib/palette";
import { stripRaycast } from "@/lib/raycast";
import { HitArea } from "../Interactive";
import { createGlowTexture, createIdleScreenTexture, createKeyboardTexture } from "./computerTextures";

const T = COMPUTER_TABLE;
const M = COMPUTER_MONITOR;
const S = COMPUTER_SCREEN;

/** Aged cream plastic: a little yellower and quieter than the room's paper. */
const PLASTIC = "#d9c9a3";
const PLASTIC_SHADE = "#c4b38c";
const BEZEL = "#26261f";
const WALL_Z = -2.49 - T.z; // the back wall, in the computer group's local space

interface ComputerProps {
  /** The computer is the focused object (the camera is on it or arriving): its pointer volume steps aside. */
  focused: boolean;
  animate: boolean;
}

/**
 * A small vintage CRT computer on a wooden side table, in the gap on the back wall between the
 * plant and the desk. It is a physical object only: its screen shows a dim phosphor glow and a pixel
 * heart (no words), and the interface itself is the DOM window that opens over the glass
 * (`components/ui/computer`). No lights are added: the screen's glow on the wall and the table is
 * an additive plane, so the scene's light count (and every material's shader) stays as it was.
 */
export function Computer({ focused, animate }: ComputerProps) {
  const decor = useRef<Group>(null);
  const idleScreen = useMemo(createIdleScreenTexture, []);
  const glow = useMemo(() => createGlowTexture(), []);
  const keyboard = useMemo(createKeyboardTexture, []);
  const glassGeometry = useMemo(() => bulgedGlass(), []);
  const screenMaterial = useRef<MeshBasicMaterial>(null);

  useEffect(
    () => () => {
      idleScreen.dispose();
      glow.dispose();
      keyboard.dispose();
      glassGeometry.dispose();
    },
    [idleScreen, glow, keyboard, glassGeometry],
  );

  // the glow planes must never take a pointer ray meant for the wall or the object
  useLayoutEffect(() => {
    stripRaycast(decor.current);
  }, []);

  // a very slow breath in the phosphor, nothing more
  useFrame(({ clock }) => {
    const m = screenMaterial.current;
    if (!m) return;
    const v = animate ? 0.93 + Math.sin(clock.elapsedTime * 1.4) * 0.05 : 1;
    m.color.setRGB(v, v, v);
  });

  const plastic = <meshStandardMaterial color={PLASTIC} roughness={0.62} />;
  const shade = <meshStandardMaterial color={PLASTIC_SHADE} roughness={0.7} />;
  const frontY = M.bodyBottomY + M.height / 2;

  return (
    <group position={[T.x, 0, T.z]}>
      <SideTable />

      {/* ---- monitor ---- */}
      <group>
        {/* foot */}
        <mesh position={[0, T.topY + 0.01, -0.05]} castShadow>
          <boxGeometry args={[0.2, 0.02, 0.17]} />
          {shade}
        </mesh>
        {/* the deep rear of the tube */}
        <RoundedBox args={[0.3, 0.28, 0.2]} radius={0.025} position={[0, M.bodyBottomY + 0.15, -0.14]} castShadow>
          {shade}
        </RoundedBox>
        {/* front housing */}
        <RoundedBox args={[M.width, M.height, 0.14]} radius={0.02} position={[0, frontY, 0.03]} castShadow receiveShadow>
          {plastic}
        </RoundedBox>
        {/* dark bezel round the glass */}
        <mesh position={[0, S.centerY, M.frontZ + 0.0008]}>
          <boxGeometry args={[0.3, 0.234, 0.002]} />
          <meshStandardMaterial color={BEZEL} roughness={0.4} />
        </mesh>
        {/* the glass: slightly domed, framed by the DOM window when it is opened */}
        <mesh geometry={glassGeometry} position={[0, S.centerY, S.z]} userData={{ noGlow: true }}>
          <meshBasicMaterial ref={screenMaterial} map={idleScreen} toneMapped={false} />
        </mesh>
        {/* controls under the glass: two knobs, a power light and a little brass badge */}
        {[0.1, 0.13].map((x) => (
          <mesh key={x} position={[x, M.bodyBottomY + 0.032, M.frontZ + 0.003]} rotation-x={Math.PI / 2}>
            <cylinderGeometry args={[0.008, 0.008, 0.008, 14]} />
            <meshStandardMaterial color={PLASTIC_SHADE} roughness={0.5} />
          </mesh>
        ))}
        <mesh position={[0.16, M.bodyBottomY + 0.032, M.frontZ + 0.002]} userData={{ noGlow: true }}>
          <sphereGeometry args={[0.0035, 8, 8]} />
          <meshBasicMaterial color="#7dffa0" toneMapped={false} />
        </mesh>
        <mesh position={[-0.13, M.bodyBottomY + 0.032, M.frontZ + 0.001]}>
          <boxGeometry args={[0.04, 0.009, 0.002]} />
          <meshStandardMaterial color={palette.brass} metalness={0.7} roughness={0.35} />
        </mesh>
        {/* vents on the rear housing */}
        {[-0.08, -0.04, 0, 0.04, 0.08].map((x) => (
          <mesh key={x} position={[x, M.bodyBottomY + 0.2 + 0.0805, -0.14]}>
            <boxGeometry args={[0.012, 0.002, 0.12]} />
            <meshStandardMaterial color="#6f6448" roughness={0.9} />
          </mesh>
        ))}
        {[-0.07, -0.035, 0, 0.035, 0.07].map((y) => (
          <mesh key={y} position={[0.1505, M.bodyBottomY + 0.15 + y, -0.14]}>
            <boxGeometry args={[0.002, 0.012, 0.12]} />
            <meshStandardMaterial color="#6f6448" roughness={0.9} />
          </mesh>
        ))}
      </group>

      {/* ---- keyboard ---- */}
      <group position={[0, T.topY, 0.17]} rotation-x={-0.05}>
        <RoundedBox args={[0.31, 0.016, 0.115]} radius={0.006} position={[0, 0.008, 0]} castShadow receiveShadow>
          {plastic}
        </RoundedBox>
        <mesh position={[0, 0.0165, 0.001]} rotation-x={-Math.PI / 2}>
          <planeGeometry args={[0.29, 0.1]} />
          <meshStandardMaterial map={keyboard} roughness={0.8} />
        </mesh>
      </group>

      {/* ---- a couple of floppy disks and a pencil, beside the keyboard ---- */}
      <Floppy position={[0.205, T.topY + 0.002, 0.15]} rotation={0.3} color={palette.emeraldDeep} />
      <Floppy position={[0.21, T.topY + 0.0065, 0.155]} rotation={-0.12} color={palette.rose} />

      {/* ---- light only in appearance ---- */}
      <group ref={decor}>
        {/* on the wall behind the monitor */}
        <mesh position={[0, S.centerY, WALL_Z + 0.004]}>
          <planeGeometry args={[0.74, 0.58]} />
          <meshBasicMaterial map={glow} transparent opacity={0.2} blending={AdditiveBlending} depthWrite={false} toneMapped={false} />
        </mesh>
        {/* on the keyboard and the table in front of it */}
        <mesh position={[0, T.topY + 0.002, 0.2]} rotation-x={-Math.PI / 2}>
          <planeGeometry args={[0.5, 0.26]} />
          <meshBasicMaterial map={glow} transparent opacity={0.16} blending={AdditiveBlending} depthWrite={false} toneMapped={false} side={DoubleSide} />
        </mesh>
      </group>

      {/* a generous tap target, only while the computer can still be chosen from the room */}
      {!focused && <HitArea position={COMPUTER_HIT_BOX.position} size={COMPUTER_HIT_BOX.size} />}
    </group>
  );
}

/** A flat glass whose middle bulges a few millimetres (zero at the rim, so the DOM window's corners meet it). */
function bulgedGlass() {
  const g = new PlaneGeometry(S.width, S.height, 10, 8);
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const u = (pos.getX(i) / (S.width / 2)) as number;
    const v = (pos.getY(i) / (S.height / 2)) as number;
    pos.setZ(i, 0.007 * (1 - u * u) * (1 - v * v));
  }
  g.computeVertexNormals();
  return g;
}

function SideTable() {
  const wood = <meshStandardMaterial color={palette.oak} roughness={0.55} />;
  const dark = <meshStandardMaterial color={palette.walnut} roughness={0.6} />;
  const inset = 0.035;
  const legH = T.topY - T.topThickness;
  const legs: [number, number][] = [
    [-1, -1],
    [1, -1],
    [-1, 1],
    [1, 1],
  ];
  return (
    <group>
      <mesh position={[0, T.topY - T.topThickness / 2, 0]} castShadow receiveShadow>
        <boxGeometry args={[T.width, T.topThickness, T.depth]} />
        {wood}
      </mesh>
      {legs.map(([sx, sz]) => (
        <mesh key={`${sx}${sz}`} position={[sx * (T.width / 2 - inset), legH / 2, sz * (T.depth / 2 - inset)]} castShadow>
          <cylinderGeometry args={[0.017, 0.012, legH, 10]} />
          {dark}
        </mesh>
      ))}
      {/* apron under the top, and a low shelf */}
      <mesh position={[0, legH - 0.035, T.depth / 2 - inset]} castShadow>
        <boxGeometry args={[T.width - inset * 2, 0.07, 0.012]} />
        {wood}
      </mesh>
      <mesh position={[0, 0.17, 0]} castShadow receiveShadow>
        <boxGeometry args={[T.width - inset * 2, 0.014, T.depth - inset * 2]} />
        {dark}
      </mesh>
      {/* two books on the shelf */}
      <mesh position={[-0.07, 0.17 + 0.007 + 0.016, 0.03]} rotation-y={0.08} castShadow>
        <boxGeometry args={[0.15, 0.032, 0.11]} />
        <meshStandardMaterial color={palette.navy} roughness={0.85} />
      </mesh>
      <mesh position={[-0.07, 0.17 + 0.007 + 0.032 + 0.011, 0.03]} rotation-y={-0.05} castShadow>
        <boxGeometry args={[0.13, 0.022, 0.1]} />
        <meshStandardMaterial color={palette.mustard} roughness={0.85} />
      </mesh>
    </group>
  );
}

function Floppy({ position, rotation, color }: { position: [number, number, number]; rotation: number; color: string }) {
  return (
    <group position={position} rotation-y={rotation}>
      <mesh castShadow>
        <boxGeometry args={[0.085, 0.003, 0.085]} />
        <meshStandardMaterial color={color} roughness={0.6} />
      </mesh>
      <mesh position={[0, 0.0017, 0.012]}>
        <boxGeometry args={[0.05, 0.001, 0.036]} />
        <meshStandardMaterial color={palette.paper} roughness={0.9} />
      </mesh>
      <mesh position={[0, 0.0017, -0.03]}>
        <boxGeometry args={[0.04, 0.001, 0.02]} />
        <meshStandardMaterial color="#b9b9b0" metalness={0.5} roughness={0.4} />
      </mesh>
    </group>
  );
}
