"use client";

import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import {
  Group,
  MeshStandardMaterial,
  PerspectiveCamera,
  PlaneGeometry,
  Quaternion,
  Shape,
  Vector3,
} from "three";
import { palette } from "@/lib/palette";
import { readerRect } from "@/lib/readerLayout";
import { createLetterTexture, createPaperTexture } from "@/lib/textures";
import { HitArea, Interactive } from "../Interactive";
import { poseForRect, READING_DEPTH, setEvenLight, smooth, useItemProgress, type DeskItemProps } from "./motion";

const W = 0.24;
const H = 0.16;
const PAPER_W = 0.2;
const HALF_H = 0.13;
const REST = { x: -0.28, z: 0.06, turn: 0.14 };
const FLAT = -Math.PI / 2;

/** Envelope body folds and flap, drawn in the XY plane facing +z. */
function envelopeShapes() {
  const tri = (a: number[], b: number[], c: number[]) => {
    const s = new Shape();
    s.moveTo(a[0], a[1]);
    s.lineTo(b[0], b[1]);
    s.lineTo(c[0], c[1]);
    s.closePath();
    return s;
  };
  const x = W / 2;
  const y = H / 2;
  return {
    left: tri([-x, -y], [0.012, -0.004], [-x, y]),
    right: tri([x, -y], [x, y], [-0.012, -0.004]),
    bottom: tri([-x, -y], [x, -y], [0, 0.006]),
    // hinged at its own origin, which sits on the envelope's top edge
    flap: tri([-x, 0], [0, -H * 0.58], [x, 0]),
  };
}

/** One half of the folded sheet: written on the front, plain on the back. */
function useSheetHalves() {
  return useMemo(() => {
    const half = (from: number, to: number) => {
      const g = new PlaneGeometry(PAPER_W, HALF_H);
      const uv = g.attributes.uv;
      for (let i = 0; i < uv.count; i++) uv.setY(i, from + uv.getY(i) * (to - from));
      return g;
    };
    return { top: half(0.5, 1), bottom: half(0, 0.5) };
  }, []);
}

export function LetterItem({ desk, animate, surface }: DeskItemProps & { surface: number }) {
  const envelope = useRef<Group>(null);
  const flap = useRef<Group>(null);
  const paper = useRef<Group>(null);
  const fold = useRef<Group>(null);
  const inkA = useRef<MeshStandardMaterial>(null);
  const inkB = useRef<MeshStandardMaterial>(null);
  const backA = useRef<MeshStandardMaterial>(null);
  const backB = useRef<MeshStandardMaterial>(null);

  const camera = useThree((s) => s.camera) as PerspectiveCamera;
  const size = useThree((s) => s.size);
  const step = useItemProgress("letter", desk, animate, 2.5);

  const shapes = useMemo(envelopeShapes, []);
  const halves = useSheetHalves();
  const written = useMemo(createLetterTexture, []);
  const grain = useMemo(createPaperTexture, []);
  useEffect(
    () => () => {
      written.dispose();
      grain.dispose();
      halves.top.dispose();
      halves.bottom.dispose();
    },
    [written, grain, halves],
  );

  const reading = useRef({ position: new Vector3(), quaternion: new Quaternion(), scale: new Vector3(1, 1, 1) });
  const start = useRef(new Vector3());

  useFrame((_, delta) => {
    const env = envelope.current;
    const sheet = paper.current;
    if (!env || !sheet || !flap.current || !fold.current) return;
    const { p, lift, open, changed } = step(delta);
    if (!changed && p === 0) return;

    // 1. the envelope rises and tips towards the reader
    const up = smooth(p, 0, 0.22);
    env.position.set(REST.x, surface + 0.022 + lift * 0.012 + up * 0.07, REST.z);
    env.rotation.set(FLAT + up * 0.4, 0, REST.turn * (1 - up));
    // 2. the flap opens
    flap.current.rotation.x = -Math.PI * 0.94 * smooth(p, 0.16, 0.42);
    // 3. the sheet slides out, 4. flies to the reader and unfolds
    const slide = smooth(p, 0.38, 0.64);
    const fly = smooth(p, 0.56, 0.97);
    const unfold = smooth(p, 0.62, 0.95);

    env.updateMatrix();
    start.current.set(0, slide * 0.15, 0.0015).applyMatrix4(env.matrix);
    if (open) {
      poseForRect(sheet, camera, size, readerRect("letter", size.width, size.height), PAPER_W, HALF_H * 2, READING_DEPTH, reading.current);
    }
    const r = reading.current;
    sheet.position.lerpVectors(start.current, r.position, fly);
    sheet.quaternion.slerpQuaternions(env.quaternion, r.quaternion, fly);
    sheet.scale.set(1 + (r.scale.x - 1) * fly, 1 + (r.scale.y - 1) * fly, 1);
    // Folded, the visible half is centred; unfolded, the whole sheet is.
    sheet.children[0].position.y = (HALF_H / 2) * (1 - unfold);
    fold.current.rotation.x = Math.PI * 0.995 * (1 - unfold);
    sheet.visible = p > 0.3;
    for (const m of [inkA, inkB, backA, backB]) setEvenLight(m.current, fly);
  });

  const paperMat = (color: string) => <meshStandardMaterial color={color} map={grain} roughness={0.95} side={2} />;

  return (
    <>
      <Interactive id="letter" nested enabled={desk.enabled} onSelect={desk.onOpen} onHover={desk.onHover}>
        <group ref={envelope} position={[REST.x, surface + 0.022, REST.z]} rotation={[FLAT, 0, REST.turn]}>
          <mesh castShadow receiveShadow>
            <planeGeometry args={[W, H]} />
            {paperMat("#e2d4b6")}
          </mesh>
          <mesh position-z={0.003}>
            <shapeGeometry args={[[shapes.left, shapes.right]]} />
            {paperMat("#ece0c6")}
          </mesh>
          <mesh position-z={0.0042}>
            <shapeGeometry args={[shapes.bottom]} />
            {paperMat("#f3e9d4")}
          </mesh>
          <group ref={flap} position={[0, H / 2, 0.0055]}>
            <mesh>
              <shapeGeometry args={[shapes.flap]} />
              {paperMat("#f8f0df")}
            </mesh>
            <mesh position={[0, -H * 0.5, 0.003]} rotation-x={Math.PI / 2}>
              <cylinderGeometry args={[0.018, 0.019, 0.006, 20]} />
              <meshStandardMaterial color={palette.wax} roughness={0.45} />
            </mesh>
          </group>
          <HitArea position={[0, 0, 0.015]} size={[W + 0.04, H + 0.05, 0.03]} />
        </group>
      </Interactive>

      <group ref={paper} visible={false}>
        {/* bottom half stays put; the top half is hinged on the crease */}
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
