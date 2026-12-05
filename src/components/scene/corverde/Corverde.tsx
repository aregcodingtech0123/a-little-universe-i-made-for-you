"use client";

import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import { Mesh, type Group, type PerspectiveCamera, type Points, type Sprite } from "three";
import type { CorverdeDirective, CorverdeLink } from "@/lib/corverde/types";
import { CorverdeAnimator, type Rig } from "./animator";
import {
  BODY,
  createCorverdeResources,
  EYE_FRONT_Z,
  EYE_HEART_Z,
  EYE_IRIS_Z,
  EYE_PUPIL_Z,
  EYE_R,
  EYE_SHINE_Z,
} from "./model";

export interface CorverdeSceneProps {
  directive: CorverdeDirective;
  link: CorverdeLink;
  reducedMotion: boolean;
}

const EYE_X = 0.019;
const EYE_Y = 0.009;
// The eye sits proud of the body: lower, and the sclera dome is buried under the surface and
// hidden behind the iris (no white visible at all).
const EYE_Z = BODY.face - EYE_FRONT_Z * 0.35 + 0.0022;

const noRaycast = () => null;

/** Run after R3F reconciles declarative props so animator-driven face state is not overwritten. */
const FACE_FRAME_PRIORITY = 50;

/**
 * Corverde in the room: a small emerald slime. Presentational only; pointer events use the DOM overlay.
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
  const irisL = useRef<Mesh>(null);
  const irisR = useRef<Mesh>(null);
  const pupilL = useRef<Mesh>(null);
  const pupilR = useRef<Mesh>(null);
  const heartIrisL = useRef<Mesh | null>(null);
  const heartIrisR = useRef<Mesh | null>(null);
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
    const attachHeart = (eye: Group): Mesh => {
      const mesh = new Mesh(g.irisHeart, m.irisHeart);
      mesh.position.set(0, 0.0002, EYE_HEART_Z);
      mesh.renderOrder = 8;
      mesh.visible = false;
      mesh.scale.set(0.0001, 0.0001, 1);
      mesh.raycast = noRaycast;
      eye.add(mesh);
      return mesh;
    };

    const leftEye = eyeL.current;
    const rightEye = eyeR.current;
    if (!root.current || !motion.current || !leftEye || !rightEye) return;

    heartIrisL.current = attachHeart(leftEye);
    heartIrisR.current = attachHeart(rightEye);

    const rig: Rig = {
      root: root.current!,
      motion: motion.current!,
      eyes: [eyeL.current!, eyeR.current!],
      irises: [irisL.current!, irisR.current!],
      pupils: [pupilL.current!, pupilR.current!],
      heartIrises: [heartIrisL.current!, heartIrisR.current!],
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
      for (const mesh of [heartIrisL.current, heartIrisR.current]) {
        mesh?.parent?.remove(mesh);
      }
      heartIrisL.current = null;
      heartIrisR.current = null;
      animator.current = null;
      link.reachable = false;
    };
  }, [res, link]);

  const latest = useRef({ directive, reducedMotion });
  useLayoutEffect(() => {
    latest.current = { directive, reducedMotion };
  });

  useFrame((state, delta) => {
    const a = animator.current;
    if (a) a.update(latest.current.directive, camera, size, delta, latest.current.reducedMotion);
    // Positive useFrame priority turns off R3F's automatic gl.render; we must present the frame ourselves.
    state.gl.render(state.scene, state.camera);
  }, FACE_FRAME_PRIORITY);

  const eye = (
    side: -1 | 1,
    group: typeof eyeL,
    iris: typeof irisL,
    pupil: typeof pupilL,
    lid: typeof lidL,
    shine: typeof shineL,
  ) => (
    <group ref={group} position={[side * EYE_X, EYE_Y, EYE_Z]}>
      <mesh geometry={g.sclera} material={m.sclera} rotation-x={Math.PI / 2} renderOrder={0} />
      <mesh
        ref={iris}
        geometry={g.iris}
        material={m.iris}
        position={[0, 0, EYE_IRIS_Z]}
        rotation={[0, 0, 0]}
        renderOrder={2}
      />
      <mesh ref={pupil} geometry={g.pupil} material={m.pupil} position={[0, 0, EYE_PUPIL_Z]} renderOrder={3} />
      <mesh
        ref={lid}
        geometry={g.lid}
        material={m.sclera}
        visible={false}
        renderOrder={4}
      />
      <group ref={shine}>
        <mesh
          geometry={g.shine}
          material={m.shine}
          position={[EYE_R * 0.28, EYE_R * 0.32, EYE_SHINE_Z]}
          renderOrder={5}
        />
        <mesh
          geometry={g.shineSmall}
          material={m.shine}
          position={[-EYE_R * 0.22, -EYE_R * 0.24, EYE_SHINE_Z + 0.0002]}
          renderOrder={5}
        />
      </group>
    </group>
  );

  return (
    <>
      <group ref={root} name="corverde">
        <sprite ref={glow} material={m.glow} scale={0.18} renderOrder={2} />
        <mesh ref={heart} geometry={g.heartLight} material={m.heartLight} visible={false} renderOrder={3} />
        <group ref={motion}>
          <mesh geometry={g.body} material={m.body} castShadow receiveShadow={false} />

          {eye(-1, eyeL, irisL, pupilL, lidL, shineL)}
          {eye(1, eyeR, irisR, pupilR, lidR, shineR)}

          <mesh ref={smile} geometry={g.smile} material={m.mouth} renderOrder={6} />
          <mesh ref={mouthO} geometry={g.mouthO} material={m.mouth} visible={false} renderOrder={6} />
          <mesh ref={blushL} geometry={g.blush} material={m.blush} position={[-0.028, -0.004, BODY.face]} />
          <mesh ref={blushR} geometry={g.blush} material={m.blush} position={[0.028, -0.004, BODY.face]} />

          <group ref={armL} visible={false} />
          <group ref={armR} visible={false} />
          <group ref={legL} visible={false} />
          <group ref={legR} visible={false} />
          <group ref={wingL} visible={false} />
          <group ref={wingR} visible={false} />
        </group>
      </group>
      <points ref={particles} geometry={g.particles} material={m.particles} frustumCulled={false} renderOrder={2} />
    </>
  );
}