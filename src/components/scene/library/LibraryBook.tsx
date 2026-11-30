"use client";

import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import { Color, Group, MeshStandardMaterial, PerspectiveCamera, Quaternion, Texture, Vector3 } from "three";
import type { Book } from "@/lib/library";
import { bookLayout } from "@/lib/library/layout";
import { BOOK_WIDTH, THEMES } from "@/lib/library/themes";
import { createPaperTexture } from "@/lib/textures";
import { poseForRect, READING_DEPTH, setEvenLight, smooth } from "../desk/motion";
import { HitArea, Interactive } from "../Interactive";
import { createBookTextures, serifFamily } from "./coverTextures";
import { useBookProgress, type LibraryInteraction } from "./motion";

const W = BOOK_WIDTH;
/** Board thickness. */
const TC = 0.006;
/** How far a book slides out of the shelf before it turns, and how far a hovered one comes forward. */
const PULL = 0.25;
const HOVER_LIFT = 0.015;
const RIBBON_TAIL = 0.022;

const Y_AXIS = new Vector3(0, 1, 0);
const behind = new Vector3();
const PLAIN_PAGE = "#eadfc3";

interface LibraryBookProps {
  book: Book;
  /** Shelf x of the back cover. */
  x: number;
  /** Shelf y of the board the book stands on, and z of the line its spines stand on. */
  baseY: number;
  spineZ: number;
  edgeAlongU: Texture;
  edgeAlongV: Texture;
  library: LibraryInteraction;
  animate: boolean;
}

/**
 * One book. It is modelled lying flat like the desk notebook (front cover facing +z,
 * spine at -x, hinge on the spine) and stood on the shelf by a quarter turn. Opening
 * slides it out, turns it to face the reader, lands it under the page rectangle that
 * `bookLayout` describes and swings the cover open to the left.
 */
export function LibraryBook({ book, x, baseY, spineZ, edgeAlongU, edgeAlongV, library, animate }: LibraryBookProps) {
  const theme = THEMES[book.theme];
  const H = theme.height;
  const T = theme.thickness;
  /** The reading surface (top of the page block) sits this far above the model's origin plane. */
  const SURFACE = T - TC;

  const body = useRef<Group>(null);
  const cover = useRef<Group>(null);
  const page = useRef<MeshStandardMaterial>(null);
  const endpaper = useRef<MeshStandardMaterial>(null);

  const camera = useThree((s) => s.camera) as PerspectiveCamera;
  const size = useThree((s) => s.size);
  const step = useBookProgress(book.id, library, animate, 2.4);

  const grain = useMemo(createPaperTexture, []);
  useEffect(() => () => grain.dispose(), [grain]);

  const textures = useMemo(() => createBookTextures(book, theme), [book, theme]);
  useEffect(() => {
    let alive = true;
    // The cover is painted straight away; repaint once the page's serif is ready.
    const repaint = () => alive && textures.redraw(serifFamily());
    void document.fonts?.load(`italic 500 40px ${serifFamily()}`).then(repaint, () => {});
    void document.fonts?.ready.then(repaint);
    return () => {
      alive = false;
      textures.dispose();
    };
  }, [textures]);

  const endpaperLit = useMemo(() => new Color(theme.endpaper), [theme]);
  const endpaperEven = useMemo(() => endpaperLit.clone().multiplyScalar(0.62), [endpaperLit]);

  const rest = useMemo(
    () => ({
      position: new Vector3(x, baseY + H / 2, spineZ - W / 2),
      quaternion: new Quaternion().setFromAxisAngle(Y_AXIS, Math.PI / 2),
    }),
    [x, baseY, spineZ, H],
  );
  const reading = useRef({ position: new Vector3(), quaternion: new Quaternion(), scale: new Vector3(1, 1, 1) });
  const pulled = useRef(new Vector3());

  useFrame((_, delta) => {
    const g = body.current;
    const c = cover.current;
    if (!g || !c) return;
    const { p, lift, open, changed } = step(delta);
    if (!changed && p === 0) return;

    if (open) {
      // The page surface, not the back board, is what must land on the rectangle: aim the
      // surface at it, then move the origin plane one thickness behind it along the book's
      // own axis (which faces the camera), so the surface stays exactly on the ray.
      const r = reading.current;
      poseForRect(g, camera, size, bookLayout(size.width, size.height).rect, W, H, READING_DEPTH, r);
      r.position.addScaledVector(behind.set(0, 0, -SURFACE).applyQuaternion(r.quaternion), 1);
    }
    const r = reading.current;
    const pull = smooth(p, 0, 0.26);
    const fly = smooth(p, 0.22, 0.74);

    pulled.current.copy(rest.position);
    pulled.current.z += lift * HOVER_LIFT + pull * PULL;
    g.position.lerpVectors(pulled.current, r.position, fly);
    g.position.y += Math.sin(Math.PI * fly) * 0.03; // a small arc, so it never grazes the board
    g.quaternion.slerpQuaternions(rest.quaternion, r.quaternion, fly);
    g.scale.set(1 + (r.scale.x - 1) * fly, 1 + (r.scale.y - 1) * fly, 1);
    c.rotation.y = -Math.PI * 0.99 * smooth(p, 0.5, 0.97);

    // Held near the pendant lamp, the pages stay readable and match the HTML pages.
    setEvenLight(page.current, fly);
    setEvenLight(endpaper.current, fly, endpaperLit, endpaperEven);
  });

  const cloth = <meshStandardMaterial color={theme.cover} roughness={0.85} />;

  return (
    <Interactive id={book.id} nested enabled={library.enabled} onSelect={library.onOpen} onHover={library.onHover}>
      <group ref={body} position={rest.position} quaternion={rest.quaternion}>
        {/* back board */}
        <mesh position-z={TC / 2} castShadow receiveShadow>
          <boxGeometry args={[W, H, TC]} />
          {cloth}
        </mesh>
        {/* spine: the title faces out (-x) */}
        <mesh position={[-W / 2 + TC / 2, 0, T / 2]} castShadow receiveShadow>
          <boxGeometry args={[TC, H, T]} />
          <meshStandardMaterial attach="material-0" color={theme.cover} roughness={0.85} />
          <meshStandardMaterial attach="material-1" map={textures.spine} roughness={0.8} />
          <meshStandardMaterial attach="material-2" color={theme.cover} roughness={0.85} />
          <meshStandardMaterial attach="material-3" color={theme.cover} roughness={0.85} />
          <meshStandardMaterial attach="material-4" color={theme.cover} roughness={0.85} />
          <meshStandardMaterial attach="material-5" color={theme.cover} roughness={0.85} />
        </mesh>
        {/* page block, its cut edges showing */}
        <mesh position-z={T / 2} castShadow userData={{ noGlow: true }}>
          <boxGeometry args={[W - 0.012, H - 0.016, T - 2 * TC]} />
          <meshStandardMaterial attach="material-0" map={edgeAlongU} roughness={1} />
          <meshStandardMaterial attach="material-1" map={edgeAlongU} roughness={1} />
          <meshStandardMaterial attach="material-2" map={edgeAlongV} roughness={1} />
          <meshStandardMaterial attach="material-3" map={edgeAlongV} roughness={1} />
          <meshStandardMaterial attach="material-4" color={PLAIN_PAGE} roughness={1} />
          <meshStandardMaterial attach="material-5" color={PLAIN_PAGE} roughness={1} />
        </mesh>
        {/* the first page: what the reader's page lies over */}
        <mesh position-z={SURFACE + 0.0003} userData={{ noGlow: true }}>
          <planeGeometry args={[W - 0.016, H - 0.02]} />
          <meshStandardMaterial ref={page} map={grain} emissiveMap={grain} roughness={1} />
        </mesh>
        {/* bookmark: runs down the gutter, its tail hangs below the pages */}
        <mesh position={[-W / 2 + 0.013, -(RIBBON_TAIL - 0.012) / 2, SURFACE + 0.0008]} userData={{ noGlow: true }}>
          <planeGeometry args={[0.012, H - 0.012 + RIBBON_TAIL]} />
          <meshStandardMaterial color={theme.ribbon} roughness={0.7} />
        </mesh>

        {/* front cover, hinged on the spine */}
        <group ref={cover} position={[-W / 2, 0, SURFACE]}>
          <mesh position={[W / 2, 0, TC / 2]} castShadow>
            <boxGeometry args={[W, H, TC]} />
            {cloth}
          </mesh>
          <mesh position={[W / 2, 0, TC + 0.0004]}>
            <planeGeometry args={[W, H]} />
            <meshStandardMaterial map={textures.cover} roughness={0.8} />
          </mesh>
          {/* endpaper */}
          <mesh position={[W / 2, 0, -0.0004]} rotation-y={Math.PI} userData={{ noGlow: true }}>
            <planeGeometry args={[W - 0.008, H - 0.01]} />
            <meshStandardMaterial ref={endpaper} color={theme.endpaper} roughness={1} />
          </mesh>
        </group>

        <HitArea position={[0, 0, T / 2]} size={[W + 0.004, H + 0.01, T + 0.004]} />
      </group>
    </Interactive>
  );
}
