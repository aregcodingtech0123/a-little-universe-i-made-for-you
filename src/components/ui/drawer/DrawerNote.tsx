"use client";

import { useEffect, useRef, type CSSProperties } from "react";
import { SECRET_NOTE } from "@/lib/drawer";
import { noteRect } from "@/lib/drawerLayout";
import { useViewportSize } from "@/lib/useViewportSize";
import { Ornament } from "../library/Ornaments";
import readerStyles from "../desk/Reader.module.css";
import styles from "./Drawer.module.css";

interface DrawerNoteProps {
  /** The 3D letter has unfolded, so the text may appear on it. */
  visible: boolean;
  onClose: () => void;
}

/**
 * The secret note's text. It lies exactly over the 3D letter (see `noteRect`) and fades in once
 * that letter has unfolded. Every word comes from `lib/drawer.ts`.
 */
export function DrawerNote({ visible, onClose }: DrawerNoteProps) {
  const { width, height } = useViewportSize();
  const rect = noteRect(width, height);
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (visible) closeRef.current?.focus({ preventScroll: true });
  }, [visible]);

  const box = { left: rect.x, top: rect.y, width: rect.width, height: rect.height } as CSSProperties;
  const note = SECRET_NOTE;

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
        <article className={`${readerStyles.paper} ${readerStyles.letter} ${styles.note}`} tabIndex={0} aria-label="Note text">
          <div className={styles.noteBody}>
            {note.symbol && <Ornament id={note.symbol} className={styles.symbol} />}
            <h2 className={styles.title}>{note.title}</h2>
            {note.subtitle && <p className={styles.subtitle}>{note.subtitle}</p>}
            <hr className={styles.rule} />
            {note.paragraphs.map((text, i) => (
              <p key={i}>{text}</p>
            ))}
            {note.closing && <p className={styles.closing}>{note.closing}</p>}
            {note.detail && <Ornament id={note.detail} className={styles.detail} />}
          </div>
        </article>
        {/* the wax seal puts the note away again */}
        <button ref={closeRef} type="button" className={readerStyles.seal} aria-label="Put the note away" onClick={onClose}>
          <span aria-hidden>×</span>
        </button>
      </div>
    </div>
  );
}
