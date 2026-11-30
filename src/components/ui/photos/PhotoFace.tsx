"use client";

import { useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import { photoRect } from "@/lib/photoLayout";
import type { WallPhoto } from "@/lib/photoWall";
import { useViewportSize } from "@/lib/useViewportSize";
import styles from "./Photos.module.css";

/** How long the viewport must stay still before the text comes back after a resize. */
const SETTLE_MS = 150;

interface PhotoFaceProps {
  photo: WallPhoto;
  /** The picture is showing and the card has landed: the caption may appear. */
  frontVisible: boolean;
  /** The note is showing and the card has landed: the note may appear. */
  backVisible: boolean;
}

/**
 * The words on the held Polaroid: its caption on the front's white strip, its handwritten note
 * on the back. There is no card, border or background here: this is only text, laid exactly over
 * the 3D card (see `photoRect`) and clipped to it, so it reads as written on the Polaroid. It is
 * shown only once the card has landed on that face, hidden at once the moment a turn begins, and
 * hidden while the window is being resized (the 3D card follows the canvas, the text the window,
 * so they could differ by a frame) until the size has been still for a moment.
 */
export function PhotoFace({ photo, frontVisible, backVisible }: PhotoFaceProps) {
  const { width, height } = useViewportSize();
  const rect = photoRect(width, height);

  const [stable, setStable] = useState(true);
  const first = useRef(true);
  // a layout effect, so the text is already hidden in the first frame painted at the new size
  useLayoutEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    setStable(false);
    const timer = setTimeout(() => setStable(true), SETTLE_MS);
    return () => clearTimeout(timer);
  }, [width, height]);

  // a note too long for the card scrolls inside it; a soft fade at the foot says so
  const note = useRef<HTMLDivElement>(null);
  const [more, setMore] = useState(false);
  const measure = () => {
    const el = note.current;
    if (el) setMore(el.scrollHeight - el.clientHeight > 2 && el.scrollTop + el.clientHeight < el.scrollHeight - 2);
  };
  useLayoutEffect(measure, [photo.backNote, width, height, backVisible]);

  const box = {
    left: rect.x,
    top: rect.y,
    width: rect.width,
    height: rect.height,
    "--w": `${rect.width}px`,
  } as CSSProperties;

  return (
    <div className={styles.card} style={box} data-border={photo.border ?? "cream"} role="group" aria-label={`${photo.caption}. ${photo.alt ?? ""}`.trim()}>
      <div
        className={`${styles.block} ${styles.front}`}
        data-visible={frontVisible && stable}
        aria-hidden={!frontVisible}
        inert={!frontVisible}
      >
        <p className={styles.caption}>{photo.caption}</p>
        {photo.date && <p className={styles.date}>{photo.date}</p>}
      </div>
      <div
        ref={note}
        className={`${styles.block} ${styles.back}`}
        data-visible={backVisible && stable}
        data-more={more}
        aria-hidden={!backVisible}
        inert={!backVisible}
        tabIndex={0}
        aria-label="Handwritten note"
        onScroll={measure}
      >
        <p>{photo.backNote}</p>
      </div>
    </div>
  );
}
