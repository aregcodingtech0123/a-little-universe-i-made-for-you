"use client";

import { useState, type CSSProperties } from "react";
import type { Polaroid as PolaroidData } from "@/lib/library";
import styles from "./Book.module.css";

interface PolaroidProps {
  data: PolaroidData;
  /** Degrees; each photograph lies a little crooked, as pasted ones do. */
  tilt: number;
}

/**
 * A pasted photograph. Pressing it turns it over to its back, where a short note is
 * written. The turn is local to the page: it is not a navigation level, so Back and
 * Escape close the book as usual.
 */
export function Polaroid({ data, tilt }: PolaroidProps) {
  const [flipped, setFlipped] = useState(false);

  const label = flipped
    ? `The back of the photograph: ${data.back} Turn it over again.`
    : `${data.caption}${data.date ? `, ${data.date}` : ""}. Turn the photograph over.`;

  return (
    <div className={styles.polaroid} data-flipped={flipped} style={{ "--tilt": `${tilt}deg` } as CSSProperties}>
      <div className={styles.card} aria-hidden>
        <div className={styles.cardFace}>
          <div className={styles.photo}>
            {data.image ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={data.image} alt="" draggable={false} />
            ) : (
              <span className={styles.photoPlaceholder}>Photo placeholder</span>
            )}
          </div>
          <span className={styles.caption}>{data.caption}</span>
          {data.date && <span className={styles.date}>{data.date}</span>}
        </div>
        <div className={`${styles.cardFace} ${styles.cardBack}`}>
          <span className={styles.backNote}>{data.back}</span>
        </div>
      </div>
      <button type="button" className={styles.flip} aria-label={label} onClick={() => setFlipped((f) => !f)} />
    </div>
  );
}
