"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { usePrefersReducedMotion } from "@/lib/useMediaQuery";
import { findNote, type Note, type NoteCollection, type NoteId } from "@/lib/notes";
import styles from "./Reader.module.css";

/** Keep in sync with the slip transition in Reader.module.css. */
const SLIP_MS = 380;

export interface NotebookNotesProps {
  /** The note being read, if any. */
  note: NoteId | null;
  /** A note that is being put away; its text stays while the slip fades. */
  closing: NoteId | null;
  onOpen: (id: NoteId) => void;
  onBack: () => void;
  onSettled: (id: NoteId) => void;
}

interface NotebookPagesProps {
  active: boolean;
  /** Small pages (phones) show fewer entries per sheet instead of scrolling. */
  compact: boolean;
  collection: NoteCollection;
  notes: NotebookNotesProps;
}

function chunk<T>(items: readonly T[], size: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += size) out.push(items.slice(i, i + size));
  return out.length ? out : [[]];
}

/**
 * A stack of sheets hinged on the spine; turned sheets come to rest on the left.
 * The sheets list a collection's notes; a chosen note lies over the right-hand page
 * as a slip of paper, so the collection (and its page) is exactly where it was left.
 */
export function NotebookPages({ active, compact, collection, notes }: NotebookPagesProps) {
  const reducedMotion = usePrefersReducedMotion();
  const per = compact ? 2 : 3;
  const pages = useMemo(() => chunk(collection.notes, per), [collection, per]);
  const last = pages.length - 1;

  // Remember the first entry on screen, not the page number, so rotating the phone
  // (which changes entries per sheet) keeps the visitor on the same entries.
  const [anchor, setAnchor] = useState(0);
  const page = Math.min(last, Math.floor(anchor / per));
  const turn = (by: number) =>
    setAnchor((a) => Math.min(last, Math.max(0, Math.floor(a / per) + by)) * per);

  const open = notes.note;
  const shownNote = findNote(collection, open ?? notes.closing ?? "");
  const entryRefs = useRef<Record<NoteId, HTMLButtonElement | null>>({});
  const slipBack = useRef<HTMLButtonElement>(null);
  const previous = useRef<NoteId | null>(null);

  useEffect(() => {
    if (!active || open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight") turn(1);
      if (e.key === "ArrowLeft") turn(-1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, open, per, last]);

  // Focus follows the visitor: into the slip, then back onto the entry they came from.
  useEffect(() => {
    if (open) slipBack.current?.focus({ preventScroll: true });
    else if (previous.current) entryRefs.current[previous.current]?.focus({ preventScroll: true });
    previous.current = open;
  }, [open]);

  // Input stays locked until the slip has gone, so Back cannot be double-pressed through it.
  const { closing, onSettled } = notes;
  useEffect(() => {
    if (!closing) return;
    const timer = setTimeout(() => onSettled(closing), reducedMotion ? 0 : SLIP_MS);
    return () => clearTimeout(timer);
  }, [closing, onSettled, reducedMotion]);

  return (
    <>
      <div className={styles.endpaper} aria-hidden />
      <div className={styles.sheets}>
        {pages.map((entries, i) => (
          <div
            key={i}
            className={styles.sheet}
            data-turned={i < page}
            // the sheet in motion must pass over the others
            style={{ zIndex: i < page ? i : pages.length - i }}
            aria-hidden={i !== page}
            inert={i !== page || open !== null}
          >
            <div className={`${styles.paper} ${styles.ruled}`}>
              <h2 className={styles.heading}>{collection.title}</h2>
              <p className={styles.contentsSub}>{i === 0 ? collection.subtitle : "Continued"}</p>
              <ul className={styles.entries} aria-label={collection.title}>
                {entries.map((n) => (
                  <li key={n.id}>
                    <button
                      ref={(el) => {
                        entryRefs.current[n.id] = el;
                      }}
                      type="button"
                      className={styles.entry}
                      onClick={() => notes.onOpen(n.id)}
                    >
                      <span className={styles.entrySymbol} aria-hidden>
                        {n.symbol}
                      </span>
                      <span className={styles.entryTitle}>{n.title}</span>
                      <span className={styles.entrySub}>{n.subtitle}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
            <div className={`${styles.paper} ${styles.verso}`} />
          </div>
        ))}
      </div>

      <NoteSlip
        note={shownNote}
        open={open !== null}
        backRef={slipBack}
        collectionTitle={collection.title}
        onBack={notes.onBack}
      />

      <div className={styles.pager} data-hidden={open !== null} inert={open !== null}>
        {/* aria-disabled, not disabled: focus must not be lost on the last page */}
        <button type="button" aria-label="Previous page" aria-disabled={page === 0} onClick={() => turn(-1)}>
          <span aria-hidden>‹</span>
        </button>
        <span aria-live="polite">
          <span className={styles.srOnly}>Page </span>
          {page + 1} / {pages.length}
        </span>
        <button type="button" aria-label="Next page" aria-disabled={page === last} onClick={() => turn(1)}>
          <span aria-hidden>›</span>
        </button>
      </div>
    </>
  );
}

interface NoteSlipProps {
  note: Note | undefined;
  open: boolean;
  backRef: React.RefObject<HTMLButtonElement | null>;
  collectionTitle: string;
  onBack: () => void;
}

/** One note, set out for reading. Driven entirely by the `Note` it is given. */
function NoteSlip({ note, open, backRef, collectionTitle, onBack }: NoteSlipProps) {
  return (
    <article
      className={`${styles.paper} ${styles.slip}`}
      data-open={open}
      aria-hidden={!open}
      inert={!open}
      aria-labelledby="note-title"
    >
      <button ref={backRef} type="button" className={styles.slipBack} onClick={onBack}>
        <span aria-hidden>←</span> {collectionTitle}
      </button>
      {note && (
        <div className={styles.slipBody} tabIndex={0} aria-label="Note text">
          {note.symbol && (
            <span className={styles.slipSymbol} aria-hidden>
              {note.symbol}
            </span>
          )}
          <h2 id="note-title" className={styles.slipTitle}>
            {note.title}
          </h2>
          <p className={styles.slipSub}>{note.subtitle}</p>
          <hr className={styles.slipRule} />
          {note.paragraphs.map((text, i) => (
            <p key={i}>{text}</p>
          ))}
        </div>
      )}
    </article>
  );
}
