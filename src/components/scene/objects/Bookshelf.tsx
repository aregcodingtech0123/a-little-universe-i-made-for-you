"use client";

import { useLayoutEffect, useMemo, useRef } from "react";
import { Color, InstancedMesh, Matrix4, Quaternion, Vector3, Euler } from "three";
import { LIBRARY } from "@/lib/library";
import { palette } from "@/lib/palette";
import { seededRandom } from "@/lib/textures";
import { LibraryBooks } from "../library/LibraryBooks";
import type { LibraryInteraction } from "../library/motion";
import { HERO_SHELF, layoutBooks } from "../library/slots";
import { ROOM } from "../room/dimensions";

const WIDTH = 1.1;
const HEIGHT = 2.0;
const DEPTH = 0.32;
const BOARD = 0.025;
const SHELVES = [0.08, 0.48, 0.88, 1.28, 1.66];

/** The Little Library's books stand on one shelf, a little proud of the generic spines. */
const HERO = layoutBooks(LIBRARY);
const HERO_BASE = SHELVES[HERO_SHELF] + BOARD / 2;
const HERO_SPINE_Z = DEPTH / 2 - 0.025;

const BOOK_COLORS = [
  palette.navy,
  palette.emerald,
  palette.sage,
  palette.cream,
  palette.rose,
  palette.walnut,
  palette.mustard,
  palette.emeraldDeep,
  palette.paper,
  palette.sageDeep,
];

interface Book {
  position: Vector3;
  scale: Vector3;
  rotationZ: number;
  color: string;
}

/** Fill shelves with procedurally sized books (deterministic). */
function generateBooks(): Book[] {
  const rand = seededRandom(42);
  const books: Book[] = [];
  const inner = WIDTH / 2 - BOARD;
  // [shelf index, free space reserved on left, on right]
  const layout: [number, number, number][] = [
    [0, 0, 0.1],
    [1, 0.0, 0.3],
    [2, 0.28, 0],
    [3, 0, 0.36],
    [4, 0.12, 0.2],
  ];

  for (const [s, gapL, gapR] of layout) {
    const baseY = SHELVES[s] + BOARD / 2;
    const maxH = (SHELVES[s + 1] ?? HEIGHT) - SHELVES[s] - 0.06;
    let x = -inner + gapL + 0.01;
    const end = inner - gapR;
    while (x < end - 0.03) {
      const w = 0.022 + rand() * 0.03;
      if (x + w > end) break;
      const h = Math.min(maxH, 0.2 + rand() * 0.12);
      const d = 0.18 + rand() * 0.06;
      books.push({
        position: new Vector3(x + w / 2, baseY + h / 2, -DEPTH / 2 + d / 2 + 0.03),
        scale: new Vector3(w, h, d),
        rotationZ: 0,
        color: BOOK_COLORS[Math.floor(rand() * BOOK_COLORS.length)],
      });
      x += w + 0.002 + (rand() > 0.85 ? 0.01 : 0);
    }
    // a single book leaning into the gap
    if (gapR > 0.05) {
      const w = 0.03;
      const h = Math.min(maxH, 0.26);
      books.push({
        position: new Vector3(x + h * 0.22 + w / 2, baseY + h * 0.47, -DEPTH / 2 + 0.14),
        scale: new Vector3(w, h, 0.2),
        rotationZ: -0.42,
        color: palette.emerald,
      });
    }
  }

  // a horizontal stack on shelf 2's left gap
  const s2 = SHELVES[2] + BOARD / 2;
  [0.04, 0.03, 0.035].reduce((y, h, i) => {
    books.push({
      position: new Vector3(-inner + 0.15, s2 + y + h / 2, -0.01),
      scale: new Vector3(0.22 - i * 0.02, h, 0.17),
      rotationZ: 0,
      color: [palette.sage, palette.navy, palette.cream][i],
    });
    return y + h;
  }, 0);

  return books;
}

interface BookshelfProps {
  library: LibraryInteraction;
  animate: boolean;
}

/**
 * Tall walnut bookshelf against the left wall. The generic books are one instanced
 * draw call; the five Little Library books are real objects that open.
 */
export function Bookshelf({ library, animate }: BookshelfProps) {
  const booksRef = useRef<InstancedMesh>(null);
  // Generate everything exactly as before (so the other shelves are unchanged), then
  // clear the generic books that would stand where the library's books do.
  const books = useMemo(
    () =>
      generateBooks().filter(
        (b) =>
          !(
            b.position.y > SHELVES[HERO_SHELF] &&
            b.position.y < SHELVES[HERO_SHELF + 1] &&
            b.position.x > HERO.min - 0.03 &&
            b.position.x < HERO.max + 0.03
          ),
      ),
    [],
  );

  useLayoutEffect(() => {
    const mesh = booksRef.current;
    if (!mesh) return;
    const m = new Matrix4();
    const q = new Quaternion();
    const c = new Color();
    books.forEach((b, i) => {
      q.setFromEuler(new Euler(0, 0, b.rotationZ));
      m.compose(b.position, q, b.scale);
      mesh.setMatrixAt(i, m);
      mesh.setColorAt(i, c.set(b.color));
    });
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.computeBoundingSphere();
  }, [books]);

  const wood = <meshStandardMaterial color={palette.walnut} roughness={0.65} />;

  return (
    <group position={[ROOM.minX + DEPTH / 2 + 0.02, 0, -1.0]} rotation-y={Math.PI / 2}>
      {/* carcass */}
      {[-1, 1].map((side) => (
        <mesh key={side} position={[side * (WIDTH / 2 - BOARD / 2), HEIGHT / 2, 0]} castShadow receiveShadow>
          <boxGeometry args={[BOARD, HEIGHT, DEPTH]} />
          {wood}
        </mesh>
      ))}
      <mesh position={[0, HEIGHT / 2, -DEPTH / 2 + 0.01]} receiveShadow>
        <boxGeometry args={[WIDTH, HEIGHT, 0.02]} />
        <meshStandardMaterial color={palette.navyInk} roughness={0.9} />
      </mesh>
      {[...SHELVES, HEIGHT - BOARD / 2].map((y) => (
        <mesh key={y} position={[0, y, 0]} castShadow receiveShadow>
          <boxGeometry args={[WIDTH, BOARD, DEPTH]} />
          {wood}
        </mesh>
      ))}
      <mesh position={[0, 0.03, DEPTH / 2 - 0.01]}>
        <boxGeometry args={[WIDTH, 0.06, 0.02]} />
        {wood}
      </mesh>

      <instancedMesh ref={booksRef} args={[undefined, undefined, books.length]} castShadow receiveShadow>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial roughness={0.8} />
      </instancedMesh>

      <LibraryBooks library={library} animate={animate} baseY={HERO_BASE} spineZ={HERO_SPINE_Z} />

      {/* keepsakes in the gaps */}
      <mesh position={[0.42, SHELVES[1] + 0.12, 0.0]} castShadow>
        <sphereGeometry args={[0.07, 20, 16]} />
        <meshStandardMaterial color={palette.cream} roughness={0.4} />
      </mesh>
      <mesh position={[0.42, SHELVES[1] + 0.22, 0.0]}>
        <cylinderGeometry args={[0.02, 0.03, 0.08, 12]} />
        <meshStandardMaterial color={palette.cream} roughness={0.4} />
      </mesh>
      <group position={[0.36, SHELVES[3] + 0.0125, -0.02]} rotation-x={-0.12}>
        <mesh position={[0, 0.11, 0]} castShadow>
          <boxGeometry args={[0.16, 0.21, 0.015]} />
          <meshStandardMaterial color={palette.brass} metalness={0.5} roughness={0.4} />
        </mesh>
        <mesh position={[0, 0.11, 0.009]}>
          <planeGeometry args={[0.12, 0.17]} />
          <meshStandardMaterial color={palette.sage} roughness={0.9} />
        </mesh>
      </group>
      <group position={[0.43, SHELVES[4] + 0.0125, 0]}>
        <mesh position={[0, 0.05, 0]} castShadow>
          <cylinderGeometry args={[0.05, 0.04, 0.1, 14]} />
          <meshStandardMaterial color={palette.rose} roughness={0.8} />
        </mesh>
        <mesh position={[0, 0.15, 0]} castShadow>
          <icosahedronGeometry args={[0.08, 0]} />
          <meshStandardMaterial color={palette.sageDeep} roughness={0.9} flatShading />
        </mesh>
      </group>
      <mesh position={[-0.44, SHELVES[4] + 0.07, 0]} castShadow>
        <cylinderGeometry args={[0.035, 0.035, 0.11, 16]} />
        <meshStandardMaterial color={palette.paper} roughness={0.6} />
      </mesh>
    </group>
  );
}
