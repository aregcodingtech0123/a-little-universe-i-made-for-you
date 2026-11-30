"use client";

import { useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import { Group, Shape } from "three";
import { palette } from "@/lib/palette";
import { HitArea, Interactive } from "../Interactive";
import { smooth, useItemProgress, type DeskItemProps } from "./motion";

const PEN = { x: 0.27, z: 0.1 };
const CRANE = { x: 0.46, z: 0.13 };

/** Fountain pen: picked up, it hovers upright and writes a small loop in the air. */
export function PenItem({ desk, animate, surface }: DeskItemProps & { surface: number }) {
  const ref = useRef<Group>(null);
  const step = useItemProgress("pen", desk, animate, 0.9);

  useFrame(({ clock }, delta) => {
    const g = ref.current;
    if (!g) return;
    const { p, lift, changed } = step(delta);
    if (!changed && p === 0) return;
    const e = smooth(p, 0, 1);
    const t = clock.elapsedTime * 1.6;
    const sway = animate ? e : 0;
    g.position.set(
      PEN.x + Math.sin(t) * 0.012 * sway,
      surface + 0.008 + lift * 0.012 + e * 0.11,
      PEN.z + Math.sin(t * 2) * 0.006 * sway,
    );
    // lying along the desk → nib down, leaning like in a hand
    g.rotation.set(Math.PI / 2 + e * 1.15, e * 0.25, 0.12);
  });

  return (
    <Interactive id="pen" nested enabled={desk.enabled} onSelect={desk.onOpen} onHover={desk.onHover}>
      <group ref={ref} position={[PEN.x, surface + 0.008, PEN.z]} rotation={[Math.PI / 2, 0, 0.12]} scale={1.15}>
        <mesh position-y={-0.03} castShadow>
          <cylinderGeometry args={[0.0075, 0.0065, 0.09, 14]} />
          <meshStandardMaterial color={palette.navy} roughness={0.3} metalness={0.2} />
        </mesh>
        <mesh position-y={0.018}>
          <cylinderGeometry args={[0.0078, 0.0078, 0.006, 14]} />
          <meshStandardMaterial color={palette.brass} metalness={0.8} roughness={0.3} />
        </mesh>
        <mesh position-y={0.045} castShadow>
          <cylinderGeometry args={[0.005, 0.007, 0.05, 14]} />
          <meshStandardMaterial color={palette.navyInk} roughness={0.3} metalness={0.2} />
        </mesh>
        <mesh position-y={0.082}>
          <coneGeometry args={[0.005, 0.024, 10]} />
          <meshStandardMaterial color={palette.brass} metalness={0.8} roughness={0.3} />
        </mesh>
        <HitArea position={[0, 0, 0]} size={[0.11, 0.2, 0.05]} />
      </group>
    </Interactive>
  );
}

/** Folded paper crane: picked up, it rises a little and beats its wings slowly. */
export function CraneItem({ desk, animate, surface }: DeskItemProps & { surface: number }) {
  const ref = useRef<Group>(null);
  const left = useRef<Group>(null);
  const right = useRef<Group>(null);
  const step = useItemProgress("crane", desk, animate, 0.9);

  const wing = useMemo(() => {
    const s = new Shape();
    s.moveTo(0, 0.03);
    s.lineTo(0.085, -0.005);
    s.lineTo(0, -0.03);
    s.closePath();
    return s;
  }, []);

  useFrame(({ clock }, delta) => {
    const g = ref.current;
    if (!g || !left.current || !right.current) return;
    const { p, lift, changed } = step(delta);
    if (!changed && p === 0) return;
    const e = smooth(p, 0, 1);
    const sway = animate ? e : 0;
    const t = clock.elapsedTime;
    // rises towards the room, clear of the lamp
    g.position.set(
      CRANE.x - e * 0.09,
      surface + lift * 0.012 + e * 0.13 + Math.sin(t * 1.8) * 0.006 * sway,
      CRANE.z + e * 0.12,
    );
    g.rotation.y = -0.7 + e * 0.45;
    const flap = 0.5 + e * 0.1 + Math.sin(t * 3.6) * 0.32 * sway;
    right.current.rotation.z = flap;
    left.current.rotation.z = -flap;
  });

  const paper = <meshStandardMaterial color={palette.sage} roughness={0.9} flatShading side={2} />;
  const pale = <meshStandardMaterial color="#b4c5a6" roughness={0.9} flatShading side={2} />;

  return (
    <Interactive id="crane" nested enabled={desk.enabled} onSelect={desk.onOpen} onHover={desk.onHover}>
      <group ref={ref} position={[CRANE.x, surface, CRANE.z]} rotation-y={-0.7} scale={1.25}>
        <mesh position-y={0.022} scale={[0.55, 0.8, 1.35]} castShadow>
          <octahedronGeometry args={[0.028, 0]} />
          {paper}
        </mesh>
        {/* neck, head, tail */}
        <mesh position={[0, 0.052, 0.044]} rotation-x={0.55} castShadow>
          <coneGeometry args={[0.009, 0.07, 4]} />
          {pale}
        </mesh>
        <mesh position={[0, 0.079, 0.07]} rotation-x={2}>
          <coneGeometry args={[0.005, 0.024, 4]} />
          {paper}
        </mesh>
        <mesh position={[0, 0.05, -0.044]} rotation-x={-0.6} castShadow>
          <coneGeometry args={[0.008, 0.075, 4]} />
          {pale}
        </mesh>
        <group ref={right} position-y={0.036} rotation-z={0.5}>
          <mesh rotation-x={-Math.PI / 2} castShadow>
            <shapeGeometry args={[wing]} />
            {pale}
          </mesh>
        </group>
        <group ref={left} position-y={0.036} rotation-z={-0.5}>
          <mesh rotation-x={-Math.PI / 2} rotation-z={0} scale-x={-1} castShadow>
            <shapeGeometry args={[wing]} />
            {pale}
          </mesh>
        </group>
        <HitArea position={[0, 0.05, 0]} size={[0.16, 0.12, 0.16]} />
      </group>
    </Interactive>
  );
}
