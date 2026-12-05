"use client";

import { useFrame, useThree } from "@react-three/fiber";
import { useCallback, useEffect, useMemo, useRef } from "react";
import { CatmullRomCurve3, Color, MathUtils, MeshBasicMaterial, PerspectiveCamera, PointLight, Quaternion, Vector3 } from "three";
import { palette } from "@/lib/palette";
import { photoRect } from "@/lib/photoLayout";
import { PHOTOS, type PhotoId } from "@/lib/photoWall";
import { createPaperTexture } from "@/lib/textures";
import { poseForRect, READING_DEPTH, setEvenLight, smooth } from "../desk/motion";
import { localHitBox, PHOTO_WALL_GROUP } from "@/lib/hitVolumes/overview";
import { HitArea } from "../Interactive";
import { Polaroid, type PolaroidHandle } from "../photos/Polaroid";
import { createContactShadowTexture } from "../photos/photoTexture";
import { tintBulb, useLightLevel } from "../useLightLevel";
import { usePhotoController, type PhotoInteraction } from "../photos/motion";

const CENTER: [number, number] = [PHOTO_WALL_GROUP[0], PHOTO_WALL_GROUP[1]];
const X_AXIS = new Vector3(1, 0, 0);

interface PhotoWallProps {
  animate: boolean;
  /** The photo wall is the focused object (the camera is on it or arriving). */
  focused: boolean;
  photos: PhotoInteraction;
}

interface Pose {
  position: Vector3;
  quaternion: Quaternion;
  scale: Vector3;
}

/**
 * Nine Polaroids pinned and taped to the wall above the bed, under a string of warm lights.
 * What is on the wall comes from `lib/photoWall.ts`. This component owns the wall's only frame
 * callback: it steps the motion controller and then writes the pose of the one photograph that
 * is out. The `Polaroid`s themselves never move anything.
 */
export function PhotoWall({ animate, focused, photos }: PhotoWallProps) {
  const camera = useThree((s) => s.camera) as PerspectiveCamera;
  const size = useThree((s) => s.size);
  const { progress, step } = usePhotoController(photos, animate);

  const grain = useMemo(createPaperTexture, []);
  const shadowTexture = useMemo(createContactShadowTexture, []);
  useEffect(
    () => () => {
      grain.dispose();
      shadowTexture.dispose();
    },
    [grain, shadowTexture],
  );

  const registry = useRef(new Map<PhotoId, PolaroidHandle>());
  const register = useCallback((id: PhotoId, handle: PolaroidHandle | null) => {
    if (handle) registry.current.set(id, handle);
    else registry.current.delete(id);
  }, []);

  const hold = useRef<Pose>({ position: new Vector3(), quaternion: new Quaternion(), scale: new Vector3(1, 1, 1) });
  const tilt = useRef(new Quaternion());
  const swung = useRef(new Quaternion());

  useFrame((_, delta) => {
    step(delta);
    const id = photos.id;
    const h = id ? registry.current.get(id) : undefined;
    if (!h) return;

    const { focus, flip } = progress.current;
    const lift = smooth(focus, 0, 0.18);
    const swing = smooth(focus, 0.12, 0.85);
    const turn = smooth(flip, 0, 1);

    // where the card has to be: the screen rectangle, while it is out
    const r = hold.current;
    poseForRect(h.card, camera, size, photoRect(size.width, size.height), h.width, h.height, READING_DEPTH, r);

    // 1. it peels off the wall (a few centimetres out, its top edge leaning forward like a
    //    strip of tape letting go), 2. swings out toward the viewer on a small arc, 3. lands
    h.card.position.copy(h.wall.position);
    h.card.position.z += lift * 0.03;
    h.card.position.lerp(r.position, swing);
    h.card.position.y += Math.sin(Math.PI * swing) * 0.05;
    h.card.position.z += Math.sin(Math.PI * swing) * 0.06;
    tilt.current.setFromAxisAngle(X_AXIS, -0.12 * lift * (1 - swing));
    swung.current.copy(h.wall.quaternion).multiply(tilt.current);
    h.card.quaternion.slerpQuaternions(swung.current, r.quaternion, swing);
    h.card.scale.setScalar(MathUtils.lerp(1, r.scale.x, swing));

    // the turn: about the card's own vertical axis, with a little lift so it never clips
    h.flipper.rotation.y = Math.PI * turn;
    h.flipper.position.z = Math.sin(Math.PI * turn) * 0.02;

    // the tape lets go as the card lifts; the shadow on the wall grows, then fades as it leaves
    if (h.tape) {
      const t = 1 - smooth(focus, 0.04, 0.2);
      h.tape.scale.setScalar(Math.max(t, 0.0001));
      h.tape.visible = t > 0.01;
    }
    const material = h.shadow.material as { opacity: number };
    material.opacity = 0.22 + 0.2 * lift - 0.42 * smooth(focus, 0.2, 0.55);
    h.shadow.scale.setScalar(1 + 0.18 * lift);

    // held, the card is lit evenly so the picture and the writing stay readable
    const k = smooth(focus, 0.3, 0.85);
    for (const t of h.tones) setEvenLight(t.material, k, t.lit, t.even);
  });

  return (
    <group position={[CENTER[0], CENTER[1], PHOTO_WALL_GROUP[2]]}>
      {PHOTOS.map((photo, i) => (
        <Polaroid
          key={photo.id}
          photo={photo}
          index={i}
          grain={grain}
          shadowTexture={shadowTexture}
          selectable={photos.enabled && photos.stage === 0}
          onOpen={photos.onOpen}
          register={register}
        />
      ))}
      <FairyLights animate={animate} />
      {/* the gaps between photographs belong to the wall too, so it can be chosen from the room.
          Once the wall is the focused object this box must step aside: it encloses every
          Polaroid and would be hit before them. */}
      {!focused && <HitArea {...localHitBox("photos")} />}
    </group>
  );
}

const FAIRY_INTENSITY = 1.3;
const FAIRY_BULB = new Color("#ffd49a");

function FairyLights({ animate }: { animate: boolean }) {
  const light = useRef<PointLight>(null);
  // all bulbs share one material, so a switch is one colour write
  const bulbMaterial = useMemo(() => new MeshBasicMaterial({ color: FAIRY_BULB, toneMapped: false }), []);
  useEffect(() => () => bulbMaterial.dispose(), [bulbMaterial]);
  const level = useLightLevel("fairy", animate, (l) => {
    tintBulb(bulbMaterial, FAIRY_BULB, l);
    if (light.current) light.current.intensity = FAIRY_INTENSITY * l;
  });
  const { curve, bulbs } = useMemo(() => {
    const pts: Vector3[] = [];
    for (let i = 0; i <= 12; i++) {
      const t = i / 12;
      const x = -0.98 + t * 1.96;
      // two gentle swoops
      const sag = Math.sin(t * Math.PI * 2) ** 2 * 0.1;
      pts.push(new Vector3(x, 0.6 - sag, 0.035));
    }
    const c = new CatmullRomCurve3(pts);
    return { curve: c, bulbs: c.getSpacedPoints(14) };
  }, []);

  useFrame(({ clock }) => {
    if (!animate || !light.current) return;
    light.current.intensity = (FAIRY_INTENSITY + Math.sin(clock.elapsedTime * 1.3) * 0.12) * level.current;
  });

  return (
    <group>
      <mesh userData={{ noGlow: true }}>
        <tubeGeometry args={[curve, 48, 0.002, 4, false]} />
        <meshStandardMaterial color="#2a2a2a" roughness={0.8} />
      </mesh>
      {bulbs.map((p, i) => (
        <mesh key={i} position={[p.x, p.y - 0.012, p.z + 0.004]} material={bulbMaterial} userData={{ noGlow: true }}>
          <sphereGeometry args={[0.012, 10, 8]} />
        </mesh>
      ))}
      <pointLight ref={light} position={[0, 0.35, 0.35]} color={palette.lampGlow} intensity={1.3} distance={2.6} decay={2} />
    </group>
  );
}
