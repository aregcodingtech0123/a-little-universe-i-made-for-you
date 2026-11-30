"use client";

import { useEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent } from "react";
import { findBook, findInsert, type BookId, type InsertId } from "@/lib/library";
import { bookLayout } from "@/lib/library/layout";
import { THEMES } from "@/lib/library/themes";
import { usePrefersReducedMotion } from "@/lib/useMediaQuery";
import { useViewportSize } from "@/lib/useViewportSize";
import readerStyles from "../desk/Reader.module.css";
import styles from "./Book.module.css";
import { InsertSlip } from "./InsertSlip";
import { PageView } from "./PageView";

/** Keep in sync with the slip transition in Reader.module.css. */
const SLIP_MS = 380;
/** Horizontal travel (px) that counts as a swipe. */
const SWIPE = 48;

export interface BookInsertProps {
  /** The insert being read, if any. */
  insert: InsertId | null;
  /** An insert being put away; its text stays while the slip fades. */
  closing: InsertId | null;
  onOpen: (id: InsertId) => void;
  onBack: () => void;
  onSettled: (id: InsertId) => void;
}

interface BookReaderProps {
  id: BookId;
  /** The 3D book has opened, so its pages may appear. */
  visible: boolean;
  onClose: () => void;
  inserts: BookInsertProps;
}

/**
 * The readable side of an open book. It lies exactly over the 3D book (see
 * `bookLayout`) and only fades in once that book has arrived. Wide screens show a
 * two-page spread, small ones a single page; leaves turn about the spine as in the
 * notebook. Which page is showing is local state, so it survives an insert.
 */
export function BookReader({ id, visible, onClose, inserts }: BookReaderProps) {
  const book = findBook(id);
  const reducedMotion = usePrefersReducedMotion();
  const { width, height } = useViewportSize();
  const { rect, spread } = bookLayout(width, height);
  const per = spread ? 2 : 1;
  const count = book?.pages.length ?? 0;
  // A spread has the last page on the left and a blank right-hand page when the count is even.
  const leafCount = spread ? Math.floor(count / 2) + 1 : Math.max(1, count);
  const leaves = useMemo(() => Array.from({ length: leafCount }, (_, i) => i), [leafCount]);
  const last = leafCount - 1;

  // Remember the first page on screen, not the leaf number, so rotating a phone or
  // resizing a window (which changes pages per leaf) keeps the visitor on the same page.
  const [anchor, setAnchor] = useState(0);
  const leaf = Math.min(last, Math.floor(anchor / per));
  const turn = (by: number) => setAnchor((a) => Math.min(last, Math.max(0, Math.floor(a / per) + by)) * per);

  const open = inserts.insert;
  const shown = findInsert(book, open ?? inserts.closing ?? "");
  const closeRef = useRef<HTMLButtonElement>(null);
  const slipBack = useRef<HTMLButtonElement>(null);
  const triggers = useRef<Record<InsertId, HTMLButtonElement | null>>({});
  const previous = useRef<InsertId | null>(null);
  const swipe = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    if (visible) closeRef.current?.focus({ preventScroll: true });
  }, [visible]);

  useEffect(() => {
    if (!visible || open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight") turn(1);
      if (e.key === "ArrowLeft") turn(-1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible, open, per, last]);

  // Focus follows the visitor: into the slip, then back onto the thing they pressed.
  useEffect(() => {
    if (open) slipBack.current?.focus({ preventScroll: true });
    else if (previous.current) triggers.current[previous.current]?.focus({ preventScroll: true });
    previous.current = open;
  }, [open]);

  // Input stays locked until the slip has gone, so Back cannot be double-pressed through it.
  const { closing, onSettled } = inserts;
  useEffect(() => {
    if (!closing) return;
    const timer = setTimeout(() => onSettled(closing), reducedMotion ? 0 : SLIP_MS);
    return () => clearTimeout(timer);
  }, [closing, onSettled, reducedMotion]);

  if (!book) return null;
  const theme = THEMES[book.theme];
  const box = {
    left: rect.x,
    top: rect.y,
    width: rect.width,
    height: rect.height,
    // an insert lies within the page, so the seal never has to ride up with it
    "--slip-y": "0px",
    "--slip-left": "0px",
    "--bk-cover": theme.cover,
    "--bk-endpaper": theme.endpaper,
    "--bk-ribbon": theme.ribbon,
    "--bk-accent": theme.accent,
    "--bk-gold": theme.foil,
  } as CSSProperties;

  const onPointerDown = (e: PointerEvent) => {
    swipe.current = e.pointerType === "mouse" ? null : { x: e.clientX, y: e.clientY };
  };
  const onPointerUp = (e: PointerEvent) => {
    const start = swipe.current;
    swipe.current = null;
    if (!start || open) return;
    const dx = e.clientX - start.x;
    const dy = e.clientY - start.y;
    if (Math.abs(dx) > SWIPE && Math.abs(dx) > Math.abs(dy) * 1.4) turn(dx < 0 ? 1 : -1);
  };

  const register = (insertId: InsertId, el: HTMLButtonElement | null) => {
    triggers.current[insertId] = el;
  };
  const face = (pageIndex: number) => ({
    page: book.pages[pageIndex],
    book,
    number: pageIndex + 1,
    onOpenInsert: inserts.onOpen,
    registerInsert: register,
  });

  return (
    <div className={readerStyles.reader} data-visible={visible}>
      <div
        className={readerStyles.page}
        style={box}
        role="dialog"
        data-compact={rect.height < 500}
        data-note={open !== null}
        aria-label={book.title}
        aria-hidden={!visible}
        onPointerDown={onPointerDown}
        onPointerUp={onPointerUp}
        onPointerCancel={() => (swipe.current = null)}
      >
        {spread && <div className={styles.endpaper} aria-hidden />}
        <div className={readerStyles.sheets}>
          {leaves.map((i) => {
            // Which faces can be seen: this leaf's front while it is current, and (in a
            // spread) the back of the leaf before it, which is now the left-hand page.
            const frontVisible = i === leaf;
            const backVisible = spread && i === leaf - 1;
            return (
              <div
                key={i}
                className={`${readerStyles.sheet} ${styles.leaf}`}
                data-turned={i < leaf}
                // single-page mode: a turned leaf has nothing to show on the left, so it fades away
                data-single={!spread}
                // the sheet in motion must pass over the others
                style={{ zIndex: i < leaf ? i : leaves.length - i }}
              >
                <div
                  className={`${readerStyles.paper} ${styles.face}`}
                  data-side="right"
                  data-kind={book.pages[per * i]?.kind}
                  aria-hidden={!frontVisible}
                  inert={!frontVisible || open !== null}
                >
                  <PageView {...face(per * i)} />
                </div>
                <div
                  className={`${readerStyles.paper} ${readerStyles.verso} ${styles.face}`}
                  data-side="left"
                  data-kind={book.pages[2 * i + 1]?.kind}
                  aria-hidden={!backVisible}
                  inert={!backVisible || open !== null}
                >
                  {spread && <PageView {...face(2 * i + 1)} />}
                </div>
              </div>
            );
          })}
        </div>

        {/* the bookmark lies in the gutter; the 3D book has the same one */}
        <div className={styles.ribbon} aria-hidden />

        <InsertSlip insert={shown} open={open !== null} backRef={slipBack} bookTitle={book.title} onBack={inserts.onBack} />

        <div className={readerStyles.pager} data-hidden={open !== null} inert={open !== null}>
          {/* aria-disabled, not disabled: focus must not be lost on the last page */}
          <button type="button" aria-label="Previous page" aria-disabled={leaf === 0} onClick={() => turn(-1)}>
            <span aria-hidden>‹</span>
          </button>
          <span aria-live="polite">
            <span className={readerStyles.srOnly}>{spread ? "Spread " : "Page "}</span>
            {leaf + 1} / {leafCount}
          </span>
          <button type="button" aria-label="Next page" aria-disabled={leaf === last} onClick={() => turn(1)}>
            <span aria-hidden>›</span>
          </button>
        </div>

        {/* a wax seal closes what a wax seal opened */}
        <button
          ref={closeRef}
          type="button"
          className={readerStyles.seal}
          aria-label={open ? `Back to ${book.title}` : `Close ${book.title}`}
          onClick={onClose}
        >
          <span aria-hidden>×</span>
        </button>
      </div>
    </div>
  );
}
