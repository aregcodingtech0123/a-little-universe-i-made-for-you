"use client";

import { palette } from "@/lib/palette";
import { ROOM, WINDOW } from "../room/dimensions";

export const INNER_Z = ROOM.backZ;
export const GLASS_Z = ROOM.backZ - ROOM.wall / 2;

export function WindowFrame() {
  const { left, right, top, bottom, width, height, centerX, centerY } = WINDOW;
  const cream = <meshStandardMaterial color={palette.cream} roughness={0.6} />;
  const casing = 0.08;
  const cz = INNER_Z + 0.015;

  return (
    <group>
      <mesh position={[centerX, top + casing / 2, cz]} castShadow>
        <boxGeometry args={[width + casing * 2, casing, 0.03]} />
        {cream}
      </mesh>
      <mesh position={[left - casing / 2, centerY, cz]}>
        <boxGeometry args={[casing, height, 0.03]} />
        {cream}
      </mesh>
      <mesh position={[right + casing / 2, centerY, cz]}>
        <boxGeometry args={[casing, height, 0.03]} />
        {cream}
      </mesh>
      <mesh position={[centerX, bottom - 0.015, INNER_Z + 0.03]} castShadow receiveShadow>
        <boxGeometry args={[width + 0.26, 0.035, 0.2]} />
        {cream}
      </mesh>
      <mesh position={[centerX, bottom + 0.002, GLASS_Z]} receiveShadow>
        <boxGeometry args={[width, 0.004, ROOM.wall]} />
        {cream}
      </mesh>
      <mesh position={[centerX, centerY, GLASS_Z]}>
        <boxGeometry args={[0.035, height, 0.05]} />
        {cream}
      </mesh>
      <mesh position={[centerX, centerY + 0.1, GLASS_Z]}>
        <boxGeometry args={[width, 0.035, 0.05]} />
        {cream}
      </mesh>
      <mesh position={[centerX + 0.42, bottom + 0.045, INNER_Z + 0.04]}>
        <cylinderGeometry args={[0.03, 0.03, 0.06, 16]} />
        <meshStandardMaterial color={palette.sage} transparent opacity={0.75} roughness={0.2} />
      </mesh>
    </group>
  );
}

export function WindowCurtains() {
  const rodY = WINDOW.top + 0.2;
  const sides = [WINDOW.left - 0.14, WINDOW.right + 0.14];
  return (
    <group>
      <mesh position={[WINDOW.centerX, rodY, INNER_Z + 0.08]} rotation-z={Math.PI / 2} castShadow>
        <cylinderGeometry args={[0.012, 0.012, WINDOW.width + 0.7, 10]} />
        <meshStandardMaterial color={palette.brass} metalness={0.7} roughness={0.3} />
      </mesh>
      {sides.map((x, s) => (
        <group key={s} position={[x, rodY, INNER_Z + 0.07]}>
          {[-0.08, -0.03, 0.02, 0.07].map((fx, i) => (
            <mesh
              key={fx}
              position={[fx * (s ? -1 : 1), -0.72 + (i % 2) * 0.01, (i % 2) * 0.018]}
              scale={[1, 1, 0.55]}
              castShadow
            >
              <cylinderGeometry args={[0.032, 0.04, 1.44, 10]} />
              <meshStandardMaterial color={i % 2 ? palette.sageDeep : palette.sage} roughness={1} />
            </mesh>
          ))}
        </group>
      ))}
    </group>
  );
}