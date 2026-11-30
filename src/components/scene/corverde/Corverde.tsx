"use client";

import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import type { Group, Mesh, PerspectiveCamera, Points, Sprite } from "three";
import type { CorverdeDirective, CorverdeLink } from "@/lib/corverde/types";
import { CorverdeAnimator, type Rig } from "./animator";
import { BODY, createCorverdeResources, EYE_R } from "./model";

export interface CorverdeSceneProps {
  directive: CorverdeDirective;
  link: CorverdeLink;
  reducedMotion: boolean;
}

const EYE_X = 0.0175;
const EYE_Y = 0.005;

/** Nothing about Corverde takes part in raycasting: the DOM control is its hit target. */
const noRaycast = () => null;

/**
 * Corverde in the room: a little emerald heart with firefly wings. Purely presentational;
 * where it goes and how it feels come from `directive`, and it never receives pointer
 * events, so it can never swallow a click meant for a hotspot.
 */
export function Corverde({ directive, link, reducedMotion }: CorverdeSceneProps) {
  const res = useMemo(createCorverdeResources, []);
  useEffect(() => () => res.dispose(), [res]);
  const { geometries: g, materials: m } = res;

  const camera = useThree((s) => s.camera) as PerspectiveCamera;
  const size = useThree((s) => s.size);

  const root = useRef<Group>(null);
  const motion = useRef<Group>(null);
  const eyeL = useRef<Group>(null);
  const eyeR = useRef<Group>(null);
  const lidL = useRef<Mesh>(null);
  const lidR = useRef<Mesh>(null);
  const shineL = useRef<Group>(null);
  const shineR = useRef<Group>(null);
  const smile = useRef<Mesh>(null);
  const mouthO = useRef<Mesh>(null);
  const blushL = useRef<Mesh>(null);
  const blushR = useRef<Mesh>(null);
  const armL = useRef<Group>(null);
  const armR = useRef<Group>(null);
  const legL = useRef<Group>(null);
  const legR = useRef<Group>(null);
  const wingL = useRef<Group>(null);
  const wingR = useRef<Group>(null);
  const glow = useRef<Sprite>(null);
  const heart = useRef<Mesh>(null);
  const particles = useRef<Points>(null);

  const animator = useRef<CorverdeAnimator | null>(null);
  useLayoutEffect(() => {
    const rig: Rig = {
      root: root.current!,
      motion: motion.current!,
      eyes: [eyeL.current!, eyeR.current!],
      lids: [lidL.current!, lidR.current!],
      shines: [shineL.current!, shineR.current!],
      smile: smile.current!,
      mouthO: mouthO.current!,
      blush: [blushL.current!, blushR.current!],
      arms: [armL.current!, armR.current!],
      legs: [legL.current!, legR.current!],
      wings: [wingL.current!, wingR.current!],
      glow: glow.current!,
      heart: heart.current!,
      particles: particles.current!,
    };
    rig.root.traverse((o) => (o.raycast = noRaycast));
    rig.particles.raycast = noRaycast;
    animator.current = new CorverdeAnimator(rig, res, link);
    return () => {
      animator.current = null;
      link.reachable = false;
    };
  }, [res, link]);

  const latest = useRef({ directive, reducedMotion });
  useLayoutEffect(() => {
    latest.current = { directive, reducedMotion };
  });

  useFrame((_, delta) => {
    const a = animator.current;
    if (a) a.update(latest.current.directive, camera, size, delta, latest.current.reducedMotion);
  });

  const face = BODY.face;
  const eye = (side: -1 | 1, group: typeof eyeL, lid: typeof lidL, shine: typeof shineL) => (
    <group ref={group} position={[side * EYE_X, EYE_Y, face - 0.0026]} scale={[1, 1.2, 0.5]}>
      <mesh geometry={g.eye} material={m.eye} />
      <mesh ref={lid} geometry={g.lid} material={m.limb} rotation-x={-Math.PI / 2} />
      <group ref={shine}>
        <mesh geometry={g.shine} material={m.shine} position={[EYE_R * 0.36, EYE_R * 0.4, EYE_R * 0.78]} />
        <mesh geometry={g.shineSmall} material={m.shine} position={[-EYE_R * 0.34, -EYE_R * 0.38, EYE_R * 0.86]} />
      </group>
    </group>
  );

  return (
    <>
      <group ref={root} name="corverde">
        <sprite ref={glow} material={m.glow} scale={0.2} renderOrder={2} />
        <mesh ref={heart} geometry={g.heartLight} material={m.heartLight} visible={false} renderOrder={3} />
        <group ref={motion}>
          <mesh geometry={g.body} material={m.body} castShadow={false} receiveShadow={false} />

          {eye(-1, eyeL, lidL, shineL)}
          {eye(1, eyeR, lidR, shineR)}
          <mesh ref={smile} geometry={g.smile} material={m.mouth} position={[0, -0.0085, face + 0.0003]} rotation-z={Math.PI} />
          <mesh ref={mouthO} geometry={g.mouthO} material={m.mouth} position={[0, -0.0125, face + 0.0003]} scale={0.0001} />
          <mesh ref={blushL} geometry={g.blush} material={m.blush} position={[-0.031, -0.0055, face + 0.0003]} />
          <mesh ref={blushR} geometry={g.blush} material={m.blush} position={[0.031, -0.0055, face + 0.0003]} />

          {/* arms hang from the shoulders; their pivots rotate */}
          <group ref={armL} position={[-0.04, -0.006, 0.004]}>
            <mesh geometry={g.arm} material={m.limb} position={[0, -0.0085, 0]} />
          </group>
          <group ref={armR} position={[0.04, -0.006, 0.004]}>
            <mesh geometry={g.arm} material={m.limb} position={[0, -0.0085, 0]} />
          </group>
          <group ref={legL} position={[-0.0125, -0.029, 0.002]}>
            <mesh geometry={g.leg} material={m.limb} position={[0, -0.0075, 0]} />
          </group>
          <group ref={legR} position={[0.0125, -0.029, 0.002]}>
            <mesh geometry={g.leg} material={m.limb} position={[0, -0.0075, 0]} />
          </group>

          {/* tiny translucent wings on the upper back */}
          <group ref={wingL} position={[-0.014, 0.014, -0.02]}>
            <mesh geometry={g.wing} material={m.wing} position={[-0.027, 0.01, 0]} rotation-z={1.0} scale={[0.5, 1, 1]} renderOrder={1} />
          </group>
          <group ref={wingR} position={[0.014, 0.014, -0.02]}>
            <mesh geometry={g.wing} material={m.wing} position={[0.027, 0.01, 0]} rotation-z={-1.0} scale={[0.5, 1, 1]} renderOrder={1} />
          </group>
        </group>
      </group>
      {/* light particles live in world space, so a trail stays where it was left */}
      <points ref={particles} geometry={g.particles} material={m.particles} frustumCulled={false} renderOrder={2} />
    </>
  );
}
