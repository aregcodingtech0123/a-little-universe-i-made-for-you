"use client";

import { useEffect, useRef, type CSSProperties } from "react";
import { findCelestialDomeMessage, type CelestialDomeMessageId } from "@/lib/celestialDomeMessage";
import { celestialDomeNoteRect } from "@/lib/celestialDomeLayout";
import { useViewportSize } from "@/lib/useViewportSize";
import readerStyles from "../desk/Reader.module.css";
import domeStyles from "./CelestialDomeNote.module.css";
import styles from "../window/Window.module.css";

interface CelestialDomeNoteProps {
  id: CelestialDomeMessageId;
  visible: boolean;
  onClose: () => void;
}

export function CelestialDomeNote({ id, visible, onClose }: CelestialDomeNoteProps) {
  const { width, height } = useViewportSize();
  const rect = celestialDomeNoteRect(width, height);
  const closeRef = useRef<HTMLButtonElement>(null);
  const note = findCelestialDomeMessage(id);

  useEffect(() => {
    if (visible) closeRef.current?.focus({ preventScroll: true });
  }, [visible]);

  if (!note) return null;

  const box = { left: rect.x, top: rect.y, width: rect.width, height: rect.height } as CSSProperties;

  return (
    <div className={readerStyles.reader} data-visible={visible}>
      <div
        className={`${readerStyles.page} ${domeStyles.page}`}
        style={box}
        role="dialog"
        data-compact="true"
        aria-label={note.title}
        aria-hidden={!visible}
        inert={!visible}
      >
        <article
          className={`${readerStyles.paper} ${styles.notePaper} ${domeStyles.paper}`}
          tabIndex={0}
          aria-label="Message text"
        >
          <div className={`${styles.noteBody} ${domeStyles.body}`}>
            {note.symbol && (
              <span className={`${styles.symbol} ${domeStyles.symbol}`} aria-hidden>
                {note.symbol}
              </span>
            )}
            <h2 className={`${styles.noteTitle} ${domeStyles.title}`}>{note.title}</h2>
            {note.subtitle && <p className={`${styles.noteSub} ${domeStyles.sub}`}>{note.subtitle}</p>}
            <hr className={styles.rule} />
            {note.paragraphs.map((text, i) => (
              <p key={i}>{text}</p>
            ))}
          </div>
        </article>
        <button
          ref={closeRef}
          type="button"
          className={readerStyles.seal}
          aria-label="Close this message"
          onClick={onClose}
        >
          <span aria-hidden>×</span>
        </button>
      </div>
    </div>
  );
}