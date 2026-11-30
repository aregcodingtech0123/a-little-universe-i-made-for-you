"use client";

import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import { Color, Group, MeshStandardMaterial, PerspectiveCamera, Quaternion, Vector3 } from "three";
import { palette } from "@/lib/palette";
import { readerRect } from "@/lib/readerLayout";
import { createPaperTexture } from "@/lib/textures";
import { HitArea, Interactive } from "../Interactive";
import { poseForRect, READING_DEPTH, setEvenLight, smooth, useItemProgress, type DeskItemProps } from "./motion";

const W = 0.17;
const H = 0.235;
const REST_POSITION: [number, number] = [0.08, 0.1];
const REST_ROTATION: [number, number, number] = [-Math.PI / 2, 0, 0.16];

const CLOTH = new Color(palette.emerald);
const CLOTH_EVEN = CLOTH.clone().multiplyScalar(0.75);
const ENDPAPER = new Color(palette.sageDeep);
const ENDPAPER_EVEN = new Color("#56694d").multiplyScalar(0.8);
const LABEL = new Color(palette.cream);
const STRAP = new Color(palette.sage);
const STRAP_EVEN = STRAP.clone().multiplyScalar(0.7);

/** Cloth-bound notebook: lifts off the desk, faces the reader and opens its cover. */
export function NotebookItem({ desk, animate, surface }: DeskItemProps & { surface: number }) {
  const body = useRef<Group>(null);
  const cover = useRef<Group>(null);
  const page = useRef<MeshStandardMaterial>(null);
  const block = useRef<MeshStandardMaterial>(null);
  const clothA = useRef<MeshStandardMaterial>(null);
  const clothB = useRef<MeshStandardMaterial>(null);
  const endpaper = useRef<MeshStandardMaterial>(null);
  const label = useRef<MeshStandardMaterial>(null);
  const strap = useRef<MeshStandardMaterial>(null);

  const camera = useThree((s) => s.camera) as PerspectiveCamera;
  const size = useThree((s) => s.size);
  const step = useItemProgress("notebook", desk, animate, 2.1);

  const grain = useMemo(createPaperTexture, []);
  useEffect(() => () => grain.dispose(), [grain]);

  const reading = useRef({ position: new Vector3(), quaternion: new Quaternion(), scale: new Vector3(1, 1, 1) });
  const rest = useRef(new Vector3());
  const restQuat = useRef<Quaternion | null>(null);

  useFrame((_, delta) => {
    const g = body.current;
    if (!g || !cover.current) return;
    restQuat.current ??= g.quaternion.clone();
    const { p, lift, open, changed } = step(delta);
    if (!changed && p === 0) return;

    if (open) {
      poseForRect(g, camera, size, readerRect("notebook", size.width, size.height), W, H, READING_DEPTH, reading.current);
    }
    const r = reading.current;
    const fly = smooth(p, 0, 0.68);
    rest.current.set(REST_POSITION[0], surface + lift * 0.012, REST_POSITION[1]);
    g.position.lerpVectors(rest.current, r.position, fly);
    g.quaternion.slerpQuaternions(restQuat.current, r.quaternion, fly);
    g.scale.set(1 + (r.scale.x - 1) * fly, 1 + (r.scale.y - 1) * fly, 1);
    cover.current.rotation.y = -Math.PI * 0.99 * smooth(p, 0.5, 0.97);
    setEvenLight(page.current, fly);
    setEvenLight(block.current, fly);
    setEvenLight(clothA.current, fly, CLOTH, CLOTH_EVEN);
    setEvenLight(clothB.current, fly, CLOTH, CLOTH_EVEN);
    setEvenLight(endpaper.current, fly, ENDPAPER, ENDPAPER_EVEN);
    setEvenLight(label.current, fly, LABEL);
    setEvenLight(strap.current, fly, STRAP, STRAP_EVEN);
  });

  return (
    <Interactive id="notebook" nested enabled={desk.enabled} onSelect={desk.onOpen} onHover={desk.onHover}>
      <group ref={body} position={[REST_POSITION[0], surface, REST_POSITION[1]]} rotation={REST_ROTATION}>
        <mesh position-z={0.002} castShadow receiveShadow>
          <boxGeometry args={[W, H, 0.004]} />
          <meshStandardMaterial ref={clothA} color={palette.emerald} roughness={0.9} />
        </mesh>
        <mesh position-z={0.01} castShadow>
          <boxGeometry args={[W - 0.008, H - 0.01, 0.012]} />
          <meshStandardMaterial ref={block} color={palette.creamWarm} roughness={1} />
        </mesh>
        <mesh position-z={0.0163} userData={{ noGlow: true }}>
          <planeGeometry args={[W - 0.008, H - 0.01]} />
          <meshStandardMaterial ref={page} map={grain} emissiveMap={grain} roughness={1} />
        </mesh>
        {/* front cover, hinged on the spine */}
        <group ref={cover} position={[-W / 2, 0, 0.0185]}>
          <mesh position-x={W / 2} castShadow>
            <boxGeometry args={[W, H, 0.004]} />
            <meshStandardMaterial ref={clothB} color={palette.emerald} roughness={0.9} />
          </mesh>
          <mesh position={[W / 2, 0.04, 0.0022]}>
            <planeGeometry args={[0.09, 0.04]} />
            <meshStandardMaterial ref={label} color={palette.cream} roughness={0.95} />
          </mesh>
          <mesh position={[W - 0.02, 0, 0.0022]}>
            <planeGeometry args={[0.007, H]} />
            <meshStandardMaterial ref={strap} color={palette.sage} roughness={0.8} />
          </mesh>
          {/* endpaper */}
          <mesh position={[W / 2, 0, -0.0022]} rotation-y={Math.PI}>
            <planeGeometry args={[W - 0.008, H - 0.01]} />
            <meshStandardMaterial ref={endpaper} color={palette.sageDeep} roughness={1} />
          </mesh>
        </group>
        <HitArea position={[0, 0, 0.02]} size={[W + 0.03, H + 0.02, 0.04]} />
      </group>
    </Interactive>
  );
}
