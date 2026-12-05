"use client";

import type { ThreeEvent } from "@react-three/fiber";
import { useFrame } from "@react-three/fiber";
import { useEffect, useRef, type ReactNode } from "react";
import { Color, Group, Mesh, MeshStandardMaterial } from "three";

interface InteractiveProps<Id extends string> {
  id: Id;
  enabled: boolean;
  /**
   * Set for targets inside another Interactive: while disabled, events pass on to
   * the parent, so an object on the desk still counts as the desk from afar.
   */
  nested?: boolean;
  onSelect: (id: Id) => void;
  onHover: (id: Id | null) => void;
  children: ReactNode;
}

/** Pixels the pointer may travel between down/up and still count as a click. */
const CLICK_TOLERANCE = 8;
const GLOW = new Color("#ffcf91");

interface GlowEntry {
  material: MeshStandardMaterial;
  base: Color;
}

/**
 * Wraps a group of meshes and turns it into one hotspot:
 *  - pointer hover → warm emissive glow on all its standard materials
 *  - click/tap → select (ignored while disabled, or if the pointer was dragged)
 *
 * Meshes can opt out of the glow with `userData={{ noGlow: true }}` (e.g. light bulbs).
 */
export function Interactive<Id extends string>({
  id,
  enabled,
  nested = false,
  onSelect,
  onHover,
  children,
}: InteractiveProps<Id>) {
  const group = useRef<Group>(null);
  const hovered = useRef(false);
  const glow = useRef(0);
  const entries = useRef<GlowEntry[] | null>(null);

  const collect = () => {
    if (entries.current || !group.current) return entries.current;
    const list: GlowEntry[] = [];
    const seen = new Set<MeshStandardMaterial>();
    group.current.traverse((obj) => {
      const mesh = obj as Mesh;
      if (!mesh.isMesh || mesh.userData.noGlow) return;
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      for (const m of mats) {
        if (m instanceof MeshStandardMaterial && !seen.has(m)) {
          seen.add(m);
          list.push({ material: m, base: m.emissive.clone() });
        }
      }
    });
    entries.current = list;
    return list;
  };

  // If interaction gets disabled while hovered (e.g. on click), clear state.
  useEffect(() => {
    if (!enabled && hovered.current) {
      hovered.current = false;
      document.body.style.cursor = "";
    }
  }, [enabled]);

  useEffect(() => () => void (document.body.style.cursor = ""), []);

  useFrame((_, delta) => {
    const goal = hovered.current && enabled ? 1 : 0;
    if (Math.abs(glow.current - goal) < 0.001) return;
    glow.current += (goal - glow.current) * Math.min(1, delta * 10);
    if (Math.abs(glow.current - goal) < 0.002) glow.current = goal;
    const list = collect();
    if (!list) return;
    for (const { material, base } of list) {
      material.emissive.copy(base).lerp(GLOW, glow.current * 0.16);
    }
  });

  const handleOver = (e: ThreeEvent<PointerEvent>) => {
    if (nested && !enabled) return;
    e.stopPropagation();
    if (!enabled) return;
    hovered.current = true;
    document.body.style.cursor = "pointer";
    onHover(id);
  };

  const handleOut = (e: ThreeEvent<PointerEvent>) => {
    if (nested && !hovered.current) return;
    e.stopPropagation();
    if (!hovered.current) return;
    hovered.current = false;
    document.body.style.cursor = "";
    onHover(null);
  };

  const handleClick = (e: ThreeEvent<MouseEvent>) => {
    if (nested && !enabled) return;
    if (!enabled || e.delta > CLICK_TOLERANCE) return;
    e.stopPropagation();
    hovered.current = false;
    document.body.style.cursor = "";
    onSelect(id);
  };

  return (
    <group
      ref={group}
      name={`hotspot-${id}`}
      onPointerOver={handleOver}
      onPointerOut={handleOut}
      onClick={handleClick}
    >
      {children}
    </group>
  );
}

/**
 * Invisible, generous hit volume so small objects are easy to tap on phones.
 * It is rendered without writing colour or depth, so it never affects the image.
 */
export function HitArea({
  position,
  size,
}: {
  position: readonly [number, number, number];
  size: readonly [number, number, number];
}) {
  return (
    <mesh position={position} userData={{ noGlow: true }}>
      <boxGeometry args={size} />
      <meshBasicMaterial colorWrite={false} depthWrite={false} />
    </mesh>
  );
}
