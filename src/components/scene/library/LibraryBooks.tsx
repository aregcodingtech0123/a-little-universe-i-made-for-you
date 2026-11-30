"use client";

import { useEffect, useMemo } from "react";
import { LIBRARY } from "@/lib/library";
import { createEdgeTexture } from "./coverTextures";
import { LibraryBook } from "./LibraryBook";
import { layoutBooks } from "./slots";
import type { LibraryInteraction } from "./motion";

interface LibraryBooksProps {
  library: LibraryInteraction;
  animate: boolean;
  /** Shelf y of the board the books stand on. */
  baseY: number;
  /** Shelf z of the line the spines stand on. */
  spineZ: number;
}

/** The five books, side by side on one shelf, in the order of `LIBRARY`. */
export function LibraryBooks({ library, animate, baseY, spineZ }: LibraryBooksProps) {
  const { slots } = useMemo(() => layoutBooks(LIBRARY), []);
  const edgeAlongU = useMemo(() => createEdgeTexture(true), []);
  const edgeAlongV = useMemo(() => createEdgeTexture(false), []);
  useEffect(
    () => () => {
      edgeAlongU.dispose();
      edgeAlongV.dispose();
    },
    [edgeAlongU, edgeAlongV],
  );

  return (
    <>
      {LIBRARY.map((book, i) => (
        <LibraryBook
          key={book.id}
          book={book}
          x={slots[i].x}
          baseY={baseY}
          spineZ={spineZ}
          edgeAlongU={edgeAlongU}
          edgeAlongV={edgeAlongV}
          library={library}
          animate={animate}
        />
      ))}
    </>
  );
}
