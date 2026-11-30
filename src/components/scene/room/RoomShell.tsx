"use client";

import { useEffect, useMemo } from "react";
import { createFloorTexture } from "@/lib/textures";
import { palette } from "@/lib/palette";
import { ROOM, WINDOW } from "./dimensions";

type V3 = [number, number, number];

function Block({
  position,
  size,
  color,
  roughness = 0.9,
  receive = true,
  cast = false,
}: {
  position: V3;
  size: V3;
  color: string;
  roughness?: number;
  receive?: boolean;
  cast?: boolean;
}) {
  return (
    <mesh position={position} receiveShadow={receive} castShadow={cast}>
      <boxGeometry args={size} />
      <meshStandardMaterial color={color} roughness={roughness} />
    </mesh>
  );
}

/** Thin cream trim running along a wall at a given height. */
function Trim({ y, height, depth = 0.025 }: { y: number; height: number; depth?: number }) {
  const { width, depth: d, minX, maxX, backZ } = ROOM;
  return (
    <group>
      <Block position={[0, y, backZ + depth / 2]} size={[width, height, depth]} color={palette.cream} roughness={0.7} />
      <Block position={[minX + depth / 2, y, 0]} size={[depth, height, d]} color={palette.cream} roughness={0.7} />
      <Block position={[maxX - depth / 2, y, 0]} size={[depth, height, d]} color={palette.cream} roughness={0.7} />
    </group>
  );
}

/** Floor, three walls (back wall has a real window opening), ceiling and trim. */
export function RoomShell() {
  const floorTex = useMemo(() => createFloorTexture(), []);
  useEffect(() => () => floorTex.dispose(), [floorTex]);

  const { width, depth, height, wall, minX, maxX, backZ } = ROOM;
  const wz = backZ - wall / 2;
  const fullW = width + wall * 2;

  return (
    <group>
      {/* Floor slab (cream cut edge) + planked surface */}
      <Block position={[0, -0.08, 0]} size={[fullW, 0.16, depth]} color={palette.creamWarm} receive={false} />
      <mesh rotation-x={-Math.PI / 2} position={[0, 0.001, 0]} receiveShadow>
        <planeGeometry args={[width, depth]} />
        <meshStandardMaterial map={floorTex} roughness={0.62} metalness={0} />
      </mesh>

      {/* Side walls */}
      <Block position={[minX - wall / 2, height / 2, 0]} size={[wall, height, depth]} color={palette.navy} />
      <Block position={[maxX + wall / 2, height / 2, 0]} size={[wall, height, depth]} color={palette.navy} />

      {/* Back wall built around the window opening */}
      <Block
        position={[(minX - wall + WINDOW.left) / 2, height / 2, wz]}
        size={[WINDOW.left - minX + wall, height, wall]}
        color={palette.navy}
      />
      <Block
        position={[(WINDOW.right + maxX + wall) / 2, height / 2, wz]}
        size={[maxX + wall - WINDOW.right, height, wall]}
        color={palette.navy}
      />
      <Block
        position={[WINDOW.centerX, WINDOW.bottom / 2, wz]}
        size={[WINDOW.width, WINDOW.bottom, wall]}
        color={palette.navy}
      />
      <Block
        position={[WINDOW.centerX, (WINDOW.top + height) / 2, wz]}
        size={[WINDOW.width, height - WINDOW.top, wall]}
        color={palette.navy}
      />

      {/* Two-tone wainscot: slightly deeper navy below the chair rail */}
      <Block position={[0, 0.47, backZ + 0.004]} size={[width, 0.94, 0.008]} color={palette.navyDeep} />
      <Block position={[minX + 0.004, 0.47, 0]} size={[0.008, 0.94, depth]} color={palette.navyDeep} />
      <Block position={[maxX - 0.004, 0.47, 0]} size={[0.008, 0.94, depth]} color={palette.navyDeep} />

      {/* Ceiling */}
      <Block position={[0, height + 0.06, 0]} size={[fullW, 0.12, depth]} color={palette.navyInk} receive={false} />

      {/* Cream trim: baseboard, chair rail, crown */}
      <Trim y={0.06} height={0.12} depth={0.03} />
      <Trim y={0.95} height={0.035} depth={0.03} />
      <Trim y={height - 0.05} height={0.1} depth={0.04} />

      {/* Cream cut edges on the open front, like an architectural model */}
      <Block position={[minX - wall / 2, height / 2, depth / 2 + 0.005]} size={[wall + 0.01, height, 0.01]} color={palette.cream} receive={false} />
      <Block position={[maxX + wall / 2, height / 2, depth / 2 + 0.005]} size={[wall + 0.01, height, 0.01]} color={palette.cream} receive={false} />
    </group>
  );
}
