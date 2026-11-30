"use client";

import { useEffect, useRef, type CSSProperties, type ReactNode } from "react";
import { DESK_ITEMS, type ReadableId } from "@/lib/deskItems";
import { readerRect, slipReach } from "@/lib/readerLayout";
import { useViewportSize } from "@/lib/useViewportSize";
import { LetterPage } from "./LetterPage";
import { OPEN_WHEN } from "@/lib/notes";
import { NotebookPages, type NotebookNotesProps } from "./NotebookPages";
import styles from "./Reader.module.css";

interface ReaderProps {
  id: ReadableId;
  visible: boolean;
  onClose: () => void;
  /** Notebook only: the open note and its handlers. */
  notes: NotebookNotesProps;
}

/**
 * The readable side of a desk object. It lies exactly over the 3D paper (see
 * `readerRect`) and only fades in once that paper has arrived.
 */
export function Reader({ id, visible, onClose, notes }: ReaderProps) {
  const { width, height } = useViewportSize();
  const rect = readerRect(id, width, height);
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (visible) closeRef.current?.focus({ preventScroll: true });
  }, [visible]);

  const label = DESK_ITEMS[id].label;
  const reach = slipReach(rect, width, height);
  const box = {
    left: rect.x,
    top: rect.y,
    width: rect.width,
    height: rect.height,
    "--slip-y": `${reach.y}px`,
    "--slip-left": `${reach.left}px`,
  } as CSSProperties;
  const content: Record<ReadableId, () => ReactNode> = {
    letter: () => <LetterPage />,
    notebook: () => <NotebookPages active={visible} compact={rect.height < 500} collection={OPEN_WHEN} notes={notes} />,
  };

  return (
    <div className={styles.reader} data-visible={visible}>
      <div
        className={styles.page}
        style={box}
        role="dialog"
        data-compact={rect.height < 500}
        data-note={notes.note !== null}
        aria-label={label}
        aria-hidden={!visible}
      >
        {content[id]()}
        {/* a wax seal closes what a wax seal opened */}
        <button
          ref={closeRef}
          type="button"
          className={styles.seal}
          aria-label={id === "notebook" && notes.note ? "Back to the notes" : `Close the ${label.toLowerCase()}`}
          onClick={onClose}
        >
          <span aria-hidden>×</span>
        </button>
      </div>
    </div>
  );
}
