"use client";

import { useFrame } from "@react-three/fiber";
import { useLayoutEffect, useRef, type MutableRefObject } from "react";
import { Color, MathUtils } from "three";
import { lightingStore, type LightId } from "@/lib/lighting";

const EPS = 0.002;

/**
 * Follows one light's switch as a 0..1 level (eased, so a lamp fades rather than snaps) and calls
 * `apply` only while the level is moving. Reads the store every frame instead of subscribing, so
 * toggling never re-renders React. Returns the live level for callers that animate on top of it.
 */
export function useLightLevel(
  id: LightId,
  animate: boolean,
  apply: (level: number) => void,
): MutableRefObject<number> {
  const level = useRef(lightingStore.get()[id] ? 1 : 0);
  const applyRef = useRef(apply);
  applyRef.current = apply;

  // sets the initial look (a light that is already off when this object mounts)
  useLayoutEffect(() => {
    applyRef.current(level.current);
  }, []);

  useFrame((_, delta) => {
    const target = lightingStore.get()[id] ? 1 : 0;
    if (level.current === target) return;
    const next = animate ? MathUtils.damp(level.current, target, 9, Math.min(delta, 0.1)) : target;
    level.current = Math.abs(next - target) < EPS ? target : next;
    applyRef.current(level.current);
  });

  return level;
}

const UNLIT = new Color("#2b2420");
const scratch = new Color();

/** Dims an unlit (basic) bulb material from its lit colour towards cold glass. */
export function tintBulb(material: { color: Color }, lit: Color, level: number) {
  material.color.copy(scratch.copy(lit).lerp(UNLIT, 1 - level));
}
