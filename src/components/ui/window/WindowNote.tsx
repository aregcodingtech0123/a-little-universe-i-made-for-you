"use client";

import { useEffect, useRef, type CSSProperties } from "react";
import { findWindowMessage, type WindowMessageId } from "@/lib/windowMessages";
import { windowNoteRect } from "@/lib/windowLayout";
import { useViewportSize } from "@/lib/useViewportSize";
import readerStyles from "../desk/Reader.module.css";
import styles from "./Window.module.css";

interface WindowNoteProps {
  id: WindowMessageId;
  visible: boolean;
  onClose: () => void;
}

export function WindowNote({ id, visible, onClose }: WindowNoteProps) {
  const { width, height } = useViewportSize();
  const rect = windowNoteRect(width, height);
  const closeRef = useRef<HTMLButtonElement>(null);
  const note = findWindowMessage(id);

  useEffect(() => {
    if (visible) closeRef.current?.focus({ preventScroll: true });
  }, [visible]);

  if (!note) return null;

  const box = { left: rect.x, top: rect.y, width: rect.width, height: rect.height } as CSSProperties;

  return (
    <div className={readerStyles.reader} data-visible={visible}>
      <div
        className={readerStyles.page}
        style={box}
        role="dialog"
        data-compact={rect.height < 420}
        aria-label={note.title}
        aria-hidden={!visible}
        inert={!visible}
      >
        <article className={`${readerStyles.paper} ${styles.notePaper}`} tabIndex={0} aria-label="Note text">
          <div className={styles.noteBody}>
            {note.symbol && (
              <span className={styles.symbol} aria-hidden>
                {note.symbol}
              </span>
            )}
            <h2 className={styles.noteTitle}>{note.title}</h2>
            {note.subtitle && <p className={styles.noteSub}>{note.subtitle}</p>}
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
          aria-label="Close this note"
          onClick={onClose}
        >
          <span aria-hidden>×</span>
        </button>
      </div>
    </div>
  );
}