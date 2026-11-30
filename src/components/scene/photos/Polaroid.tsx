"use client";

import { useLayoutEffect, useRef } from "react";
import { Color, Group, Mesh, MeshStandardMaterial, Quaternion, Texture, Vector3 } from "three";
import { palette } from "@/lib/palette";
import { POLAROID, type PhotoId, type WallPhoto } from "@/lib/photoWall";
import { HitArea, Interactive } from "../Interactive";
import { usePhotoTexture } from "./photoTexture";

/** Card thickness, in metres. */
const T = 0.004;
/** Where a card sits in front of the wall, in metres. */
const WALL_Z = 0.012;
const Z_AXIS = new Vector3(0, 0, 1);
const noop = () => {};

/** The back's paper, and the warm even light it is held in (the same tint the notebook's pages use). */
const PAPER = "#f1e6cc";
const PAPER_EVEN = new Color().setRGB(0.86, 0.71, 0.51);
const luma = (c: Color) => c.r * 0.2126 + c.g * 0.7152 + c.b * 0.0722;
const PAPER_LUMA = luma(new Color(PAPER));
/** The held picture is evenly lit, almost at full strength, so it looks as it does in the file. */
const PICTURE_EVEN = new Color(0.95, 0.95, 0.95);

/** How a border is lit when held: pale borders take the paper's warm light, coloured ones are just lit evenly. */
function borderEven(color: Color, tinted: boolean) {
  return tinted ? color.clone().multiplyScalar(0.95) : PAPER_EVEN.clone().multiplyScalar(luma(color) / PAPER_LUMA);
}

const BORDER: Record<NonNullable<WallPhoto["border"]>, string> = {
  cream: "#efe3cb",
  white: "#f6f1e4",
  sage: "#b7c6a9",
  green: "#24493c",
};

/** A material that is lit by the room on the wall and evenly lit once held (see `setEvenLight`). */
export interface Tone {
  material: MeshStandardMaterial;
  lit?: Color;
  even?: Color;
}

/** What the wall needs to move one Polaroid. The card never moves itself: `PhotoWall` does. */
export interface PolaroidHandle {
  card: Group;
  flipper: Group;
  tape: Group | null;
  shadow: Mesh;
  tones: Tone[];
  width: number;
  height: number;
  /** Resting pose, in the wall's space. */
  wall: { position: Vector3; quaternion: Quaternion };
}

interface PolaroidProps {
  photo: WallPhoto;
  index: number;
  grain: Texture;
  shadowTexture: Texture;
  /** This photograph can be chosen now (wall view, at rest, nothing held). */
  selectable: boolean;
  onOpen: (id: PhotoId) => void;
  register: (id: PhotoId, handle: PolaroidHandle | null) => void;
}

/**
 * One Polaroid, as geometry only: a thin card with the picture on its front and warm paper
 * on its back, a piece of tape or a pin, and a soft shadow on the wall. It contains no frame
 * callback; it hands its parts to `PhotoWall` (one writer for every pose), which moves it.
 */
export function Polaroid({ photo, index, grain, shadowTexture, selectable, onOpen, register }: PolaroidProps) {
  const W = photo.size;
  const H = W * POLAROID.ratio;
  const S = W * POLAROID.image;
  const picture = usePhotoTexture(photo, index);

  const card = useRef<Group>(null);
  const flipper = useRef<Group>(null);
  const tape = useRef<Group>(null);
  const shadow = useRef<Mesh>(null);
  const tones = useRef<Tone[]>([]);
  const note = (m: MeshStandardMaterial | null, lit?: Color, even?: Color) => {
    if (m && !tones.current.some((t) => t.material === m)) tones.current.push({ material: m, lit, even });
  };

  const [x, y] = photo.position;
  const border = BORDER[photo.border ?? "cream"];
  const borderColor = new Color(border);
  const useTape = (photo.fastener ?? "tape") === "tape";
  const tapeColor = photo.border === "sage" || photo.border === "green" ? "#efe3cb" : palette.sage;

  useLayoutEffect(() => {
    if (!card.current || !flipper.current || !shadow.current) return;
    register(photo.id, {
      card: card.current,
      flipper: flipper.current,
      tape: tape.current,
      shadow: shadow.current,
      tones: tones.current,
      width: W,
      height: H,
      wall: {
        position: new Vector3(x, y, WALL_Z),
        quaternion: new Quaternion().setFromAxisAngle(Z_AXIS, photo.rotation),
      },
    });
    return () => register(photo.id, null);
  }, [photo.id, photo.rotation, W, H, x, y, register]);

  return (
    <>
      {/* soft shadow on the wall: it grows and fades as the card lifts away */}
      <mesh ref={shadow} position={[x + W * 0.03, y - H * 0.03, 0.003]} rotation-z={photo.rotation} userData={{ noGlow: true }}>
        <planeGeometry args={[W * 1.28, H * 1.22]} />
        <meshBasicMaterial map={shadowTexture} transparent opacity={0.22} depthWrite={false} toneMapped={false} />
      </mesh>

      {/* a pin stays in the wall when its photograph is taken down */}
      {!useTape && (
        <mesh position={[x - Math.sin(photo.rotation) * (H / 2 - 0.02), y + Math.cos(photo.rotation) * (H / 2 - 0.02), WALL_Z + T + 0.004]} userData={{ noGlow: true }}>
          <sphereGeometry args={[0.0075, 12, 10]} />
          <meshStandardMaterial color={palette.brass} metalness={0.8} roughness={0.3} />
        </mesh>
      )}

      <Interactive id={photo.id} nested enabled={selectable} onSelect={onOpen} onHover={noop}>
        <group ref={card} position={[x, y, WALL_Z]} rotation-z={photo.rotation}>
          <group ref={flipper}>
            {/* the card: its edge, and the border of the front */}
            <mesh castShadow receiveShadow>
              <boxGeometry args={[W, H, T]} />
              <meshStandardMaterial
                ref={(m) => note(m, borderColor, borderEven(borderColor, photo.border === "sage" || photo.border === "green"))}
                color={border}
                roughness={0.85}
              />
            </mesh>
            {/* front: the picture, cropped to a square */}
            <mesh position={[0, H / 2 - W * POLAROID.inset - S / 2, T / 2 + 0.0004]}>
              <planeGeometry args={[S, S]} />
              <meshStandardMaterial
                ref={(m) => note(m, new Color("#ffffff"), PICTURE_EVEN)}
                map={picture}
                emissiveMap={picture}
                roughness={0.7}
              />
            </mesh>
            {/* back: warm paper (the note is laid over it as text) */}
            <mesh position={[0, 0, -(T / 2 + 0.0004)]} rotation-y={Math.PI}>
              <planeGeometry args={[W - 0.004, H - 0.004]} />
              <meshStandardMaterial
                ref={(m) => note(m, new Color(PAPER), PAPER_EVEN)}
                color={PAPER}
                map={grain}
                emissiveMap={grain}
                roughness={0.95}
              />
            </mesh>
            {/* tape across the top edge travels with the card and lets go as it lifts */}
            {useTape && (
              <group ref={tape} position={[0, H / 2 - 0.004, T / 2 + 0.0012]} rotation-z={(index % 2 ? 1 : -1) * 0.06}>
                <mesh>
                  <planeGeometry args={[W * 0.34, W * 0.1]} />
                  <meshStandardMaterial color={tapeColor} transparent opacity={0.88} roughness={0.6} />
                </mesh>
              </group>
            )}
            {selectable && <HitArea position={[0, 0, 0.01]} size={[W + 0.02, H + 0.02, 0.03]} />}
          </group>
        </group>
      </Interactive>
    </>
  );
}
