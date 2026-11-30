"use client";

import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef, type MutableRefObject } from "react";
import { Color, Euler, Group, MathUtils, MeshStandardMaterial, PerspectiveCamera, Quaternion, Vector3 } from "three";
import { envelopeRect, noteRect } from "@/lib/drawerLayout";
import { palette } from "@/lib/palette";
import { createLetterTexture, createPaperTexture } from "@/lib/textures";
import { poseForRect, READING_DEPTH, setEvenLight, smooth } from "../desk/motion";
import { HitArea, Interactive } from "../Interactive";
import { envelopeShapes, heartGeometry, sheetHalves } from "./envelopeParts";
import { ENVELOPE_HOLD, type DrawerInteraction, type DrawerProgress } from "./motion";

/** A small envelope, and the folded sheet inside it, in metres. */
const W = 0.15;
const H = 0.1;
const PAPER_W = 0.13;
const PAPER_H = 0.17;
const HALF_H = PAPER_H / 2;
const FLAT = -Math.PI / 2;
const TURN = -0.12;
/** The held envelope sits a touch behind the note, so the note can cover it. */
const ENVELOPE_DEPTH = READING_DEPTH + 0.06;

const SEAL = palette.emerald;
const HEART = "#2d7a5f";
const noop = () => {};

/** The envelope's main paper colour: other papers are lit in proportion to it. */
const BASE_PAPER = new Color("#e2d4b6");
const luma = (c: Color) => c.r * 0.2126 + c.g * 0.7152 + c.b * 0.0722;
/** The warm light the notebook's pages are evenly lit with (see `setEvenLight`). */
const PAGE_TINT = new Color().setRGB(0.86, 0.71, 0.51);

interface Pose {
  position: Vector3;
  quaternion: Quaternion;
  scale: Vector3;
}
const newPose = (): Pose => ({ position: new Vector3(), quaternion: new Quaternion(), scale: new Vector3(1, 1, 1) });

interface Tone {
  material: MeshStandardMaterial;
  lit: Color;
  even: Color;
}

interface DrawerEnvelopeProps {
  /** Written by the drawer's controller; this component only reads it. */
  progress: MutableRefObject<DrawerProgress>;
  drawer: DrawerInteraction;
  /** Where it lies in the drawer, in the drawer's own space. */
  position: [number, number, number];
}

/**
 * A real 3D envelope: warm cream paper, an emerald wax seal with a small heart, a hinged flap
 * and a folded sheet inside. Its whole animation is a function of one number, `progress.env`
 * (0 in the drawer → ENVELOPE_HOLD held sealed → 1 note unfolded), so every step plays equally
 * well forwards and backwards. It never moves the drawer: that belongs to the controller.
 */
export function DrawerEnvelope({ progress, drawer, position }: DrawerEnvelopeProps) {
  const env = useRef<Group>(null);
  const flap = useRef<Group>(null);
  const seal = useRef<Group>(null);
  const paper = useRef<Group>(null);
  const fold = useRef<Group>(null);
  const inkA = useRef<MeshStandardMaterial>(null);
  const inkB = useRef<MeshStandardMaterial>(null);
  const backA = useRef<MeshStandardMaterial>(null);
  const backB = useRef<MeshStandardMaterial>(null);
  const tones = useRef<Tone[]>([]);

  const camera = useThree((s) => s.camera) as PerspectiveCamera;
  const size = useThree((s) => s.size);
  // Each object can be selected at its own level only; its generous invisible hit box exists
  // only then, so a disabled one never catches a ray meant for the object in front of or behind it.
  const envelopeOn = drawer.enabled && drawer.stage === 1;
  const sealOn = drawer.enabled && drawer.stage === 2;

  const shapes = useMemo(() => envelopeShapes(W, H), []);
  const halves = useMemo(() => sheetHalves(PAPER_W, HALF_H), []);
  const heart = useMemo(() => heartGeometry(0.0175), []);
  const written = useMemo(createLetterTexture, []);
  const grain = useMemo(createPaperTexture, []);
  useEffect(
    () => () => {
      written.dispose();
      grain.dispose();
      halves.top.dispose();
      halves.bottom.dispose();
      heart.dispose();
    },
    [written, grain, halves, heart],
  );

  const rest = useMemo(() => new Vector3(...position), [position]);
  const restQuat = useMemo(() => new Quaternion().setFromEuler(new Euler(FLAT, 0, TURN)), []);
  const hold = useRef(newPose());
  const park = useRef(newPose());
  const note = useRef(newPose());
  const start = useRef(new Vector3());
  const last = useRef(-1);

  // Paper materials: lit by the room in the drawer, evenly lit once held, so the envelope
  // stays readable and matches the note that follows it.
  const paperMat = (color: string) => (
    <meshStandardMaterial
      ref={(m) => {
        if (m && !tones.current.some((t) => t.material === m)) {
          const lit = new Color(color);
          // evenly lit = the pages' warm tint, lighter or darker as the paper itself is
          tones.current.push({ material: m, lit, even: PAGE_TINT.clone().multiplyScalar(luma(lit) / luma(BASE_PAPER)) });
        }
      }}
      color={color}
      map={grain}
      emissiveMap={grain}
      roughness={0.95}
      side={2}
    />
  );

  useFrame(() => {
    const g = env.current;
    const sheet = paper.current;
    if (!g || !sheet || !flap.current || !fold.current || !seal.current) return;
    const e = progress.current.env;
    // At rest in the drawer there is nothing to do; once out, follow the viewport every frame.
    if (e === 0 && last.current === 0) return;
    last.current = e;

    const lift = smooth(e, 0, 0.12);
    const fly = smooth(e, 0.08, ENVELOPE_HOLD);
    const press = Math.sin(Math.PI * MathUtils.clamp((e - ENVELOPE_HOLD) / 0.08, 0, 1));
    const flapOpen = smooth(e, 0.5, 0.72);
    const slide = smooth(e, 0.66, 0.84);
    const sheetFly = smooth(e, 0.78, 1);
    const unfold = smooth(e, 0.8, 1);

    if (e > 0.04) {
      const e0 = envelopeRect(size.width, size.height);
      poseForRect(g, camera, size, e0, W, H, ENVELOPE_DEPTH, hold.current);
      // once the note takes the middle, the envelope tucks itself down and back
      poseForRect(
        g,
        camera,
        size,
        { x: e0.x + e0.width * 0.1, y: e0.y + e0.height * 0.62, width: e0.width * 0.8, height: e0.height * 0.8 },
        W,
        H,
        ENVELOPE_DEPTH,
        park.current,
      );
      poseForRect(sheet, camera, size, noteRect(size.width, size.height), PAPER_W, PAPER_H, READING_DEPTH, note.current);
    }

    // 1. the envelope rises out of the drawer and turns to face the reader
    const h = hold.current;
    const p = park.current;
    const away = sheetFly;
    g.position.set(rest.x, rest.y + lift * 0.05, rest.z);
    g.position.lerp(h.position, fly);
    g.position.y += Math.sin(Math.PI * fly) * 0.03; // a small arc, so it never drags over the rim
    g.position.lerp(p.position, away);
    g.quaternion.slerpQuaternions(restQuat, h.quaternion, fly);
    const sx = MathUtils.lerp(MathUtils.lerp(1, h.scale.x, fly), p.scale.x, away);
    const sy = MathUtils.lerp(MathUtils.lerp(1, h.scale.y, fly), p.scale.y, away);
    g.scale.set(sx, sy, 1);

    // 2. the seal is pressed, 3. the flap opens and carries it away
    seal.current.scale.setScalar(1 - 0.2 * press);
    flap.current.rotation.x = -Math.PI * 0.94 * flapOpen;

    // 4. the sheet slides up out of the pocket, 5. flies to the page and unfolds
    g.updateMatrix();
    // (a hair behind the envelope's front folds, so it reads as coming out of the pocket)
    start.current.set(0, slide * 0.075, 0.0008).applyMatrix4(g.matrix);
    const n = note.current;
    sheet.position.lerpVectors(start.current, n.position, sheetFly);
    sheet.quaternion.slerpQuaternions(g.quaternion, n.quaternion, sheetFly);
    sheet.scale.set(MathUtils.lerp(sx, n.scale.x, sheetFly), MathUtils.lerp(sy, n.scale.y, sheetFly), 1);
    sheet.children[0].position.y = (HALF_H / 2) * (1 - unfold);
    fold.current.rotation.x = Math.PI * 0.995 * (1 - unfold);
    sheet.visible = e > 0.62;

    for (const t of tones.current) setEvenLight(t.material, fly, t.lit, t.even);
    for (const m of [inkA, inkB, backA, backB]) setEvenLight(m.current, sheetFly);
  });

  return (
    <>
      <Interactive id="envelope" nested enabled={envelopeOn} onSelect={drawer.onUp} onHover={noop}>
        <group ref={env} position={position} rotation={[FLAT, 0, TURN]}>
          <mesh castShadow receiveShadow>
            <planeGeometry args={[W, H]} />
            {paperMat("#e2d4b6")}
          </mesh>
          <mesh position-z={0.0015}>
            <shapeGeometry args={[[shapes.left, shapes.right]]} />
            {paperMat("#ece0c6")}
          </mesh>
          <mesh position-z={0.0028}>
            <shapeGeometry args={[shapes.bottom]} />
            {paperMat("#f3e9d4")}
          </mesh>
          <group ref={flap} position={[0, H / 2, 0.0042]}>
            <mesh castShadow>
              <shapeGeometry args={[shapes.flap]} />
              {paperMat("#f8f0df")}
            </mesh>
            {/* the wax seal: a plain disc with a small raised heart, riding the flap's tip */}
            <Interactive id="seal" nested enabled={sealOn} onSelect={drawer.onUp} onHover={noop}>
              <group ref={seal} position={[0, -H * 0.5, 0.0025]}>
                <mesh rotation-x={Math.PI / 2} castShadow>
                  <cylinderGeometry args={[0.0135, 0.0145, 0.0045, 28]} />
                  <meshStandardMaterial color={SEAL} emissive={palette.emeraldDeep} emissiveIntensity={0.3} roughness={0.4} />
                </mesh>
                <mesh geometry={heart} position={[0, 0, 0.0022]}>
                  <meshStandardMaterial color={HEART} emissive={palette.emeraldDeep} emissiveIntensity={0.3} roughness={0.35} />
                </mesh>
                {sealOn && <HitArea position={[0, 0, 0.008]} size={[0.055, 0.055, 0.025]} />}
              </group>
            </Interactive>
          </group>
          {envelopeOn && <HitArea position={[0, 0, 0.012]} size={[W + 0.04, H + 0.04, 0.03]} />}
        </group>
      </Interactive>

      <group ref={paper} visible={false}>
        {/* the bottom half stays put; the top half is hinged on the crease */}
        <group>
          <group>
            <mesh geometry={halves.bottom} position-y={-HALF_H / 2}>
              <meshStandardMaterial ref={inkA} map={written} emissiveMap={written} roughness={0.95} />
            </mesh>
            <mesh rotation-y={Math.PI} position={[0, -HALF_H / 2, -0.0004]}>
              <planeGeometry args={[PAPER_W, HALF_H]} />
              <meshStandardMaterial ref={backA} map={grain} emissiveMap={grain} roughness={0.95} />
            </mesh>
            <group ref={fold} position-z={0.0004}>
              <mesh geometry={halves.top} position-y={HALF_H / 2}>
                <meshStandardMaterial ref={inkB} map={written} emissiveMap={written} roughness={0.95} />
              </mesh>
              <mesh rotation-y={Math.PI} position={[0, HALF_H / 2, -0.0004]}>
                <planeGeometry args={[PAPER_W, HALF_H]} />
                <meshStandardMaterial ref={backB} map={grain} emissiveMap={grain} roughness={0.95} />
              </mesh>
            </group>
          </group>
        </group>
      </group>
    </>
  );
}
