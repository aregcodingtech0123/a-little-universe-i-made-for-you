"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { DESK_ITEM_ORDER, DESK_ITEMS, isReadable, type DeskItemId } from "@/lib/deskItems";
import { CHIP_ORDER, HOTSPOTS, type HotspotId } from "@/lib/hotspots";
import { LIBRARY, type BookId, type InsertId } from "@/lib/library";
import { findPhoto, type PhotoId } from "@/lib/photoWall";
import type { NoteId } from "@/lib/notes";
import type { NavState } from "@/lib/navigation";
import { Reader } from "./desk/Reader";
import { DrawerControls, SealPill } from "./drawer/DrawerControls";
import { DrawerNote } from "./drawer/DrawerNote";
import { BookReader } from "./library/BookReader";
import { PhotoControls, PhotoPill } from "./photos/PhotoControls";
import { PhotoFace } from "./photos/PhotoFace";
import { WindowControls } from "./window/WindowControls";
import { ComputerWindow } from "./computer/ComputerWindow";
import { findComputerApp, type ComputerApp } from "@/lib/computer/screens";
import type { CelestialDomeMessageId } from "@/lib/celestialDomeMessage";
import { CelestialDomeNote } from "./library/CelestialDomeNote";
import { WindowNote } from "./window/WindowNote";
import { useWindowAmbience } from "./window/useWindowAmbience";
import { useWindowAudioAvailable } from "./window/useWindowAudioAvailable";
import type { WindowAtmosphereId } from "@/lib/windowAtmospheres";
import type { WindowMessageId } from "@/lib/windowMessages";
import { usePrefersReducedMotion } from "@/lib/useMediaQuery";
import styles from "./Overlay.module.css";

interface OverlayProps {
  selected: HotspotId | null;
  hovered: HotspotId | null;
  moving: boolean;
  interactive: boolean;
  touch: boolean;
  last: HotspotId | null;
  desk: NavState["desk"];
  library: NavState["library"];
  drawer: NavState["drawer"];
  photos: NavState["photos"];
  window: NavState["window"];
  computer: NavState["computer"];
  onComputerOpenApp: (app: ComputerApp) => void;
  onComputerOpenVideo: (id: string) => void;
  soundOn: boolean;
  onSoundToggle: () => void;
  onWindowAtmosphere: (id: WindowAtmosphereId) => void;
  onOpenWindowMessage: (id: WindowMessageId) => void;
  onWindowMessageSettled: (id: WindowMessageId) => void;
  onDomeMessageSettled: (id: CelestialDomeMessageId) => void;
  hoveredItem: DeskItemId | null;
  hoveredBook: BookId | null;
  onDrawerUp: () => void;
  onPhotoOpen: (id: PhotoId) => void;
  onPhotoFlip: () => void;
  onOpenItem: (id: DeskItemId) => void;
  onOpenNote: (id: NoteId) => void;
  onNoteSettled: (id: NoteId) => void;
  onHoverItem: (id: DeskItemId | null) => void;
  onOpenBook: (id: BookId) => void;
  onOpenInsert: (id: InsertId) => void;
  onInsertSettled: (id: InsertId) => void;
  onHoverBook: (id: BookId | null) => void;
  onSelect: (id: HotspotId) => void;
  onBack: () => void;
  /** Small control shown beside the title (Corverde's settings). */
  titleAccessory?: ReactNode;
  /** The camera is at (or returning from) Corverde: the chips step aside and Back is offered. */
  closeUp?: boolean;
}

/** All 2D UI on top of the canvas: title, hint, keyboard nav, detail panel, back. */
export function Overlay({
  selected,
  hovered,
  moving,
  interactive,
  touch,
  last,
  desk,
  library,
  drawer,
  photos,
  window,
  computer,
  onComputerOpenApp,
  onComputerOpenVideo,
  soundOn,
  onSoundToggle,
  onWindowAtmosphere,
  onOpenWindowMessage,
  onWindowMessageSettled,
  onDomeMessageSettled,
  hoveredItem,
  hoveredBook,
  onDrawerUp,
  onPhotoOpen,
  onPhotoFlip,
  onOpenItem,
  onOpenNote,
  onNoteSettled,
  onHoverItem,
  onOpenBook,
  onOpenInsert,
  onInsertSettled,
  onHoverBook,
  onSelect,
  onBack,
  titleAccessory,
  closeUp = false,
}: OverlayProps) {
  const reducedMotion = usePrefersReducedMotion();
  const panelOpen = selected !== null && !moving;
  const backRef = useRef<HTMLButtonElement>(null);
  const chipRefs = useRef<Partial<Record<HotspotId, HTMLButtonElement | null>>>({});

  // Move focus into the panel when it opens, and back to the matching chip when it closes.
  useEffect(() => {
    if (panelOpen) backRef.current?.focus({ preventScroll: true });
  }, [panelOpen]);

  // Letter and notebook: the panel steps aside while one is out of its place.
  const inHand = desk.item ?? desk.closing;
  const readable = inHand && isReadable(inHand) ? inHand : null;
  // Likewise a book: the panel steps aside while one is out of the shelf.
  const bookInHand = library.book ?? library.closing;
  // And the drawer: the panel steps aside while the envelope or the note is out (also while
  // either is on its way back, so its button does not flash up mid-step).
  const drawerOut = selected === "drawer" && (drawer.stage >= 2 || drawer.settled >= 2);
  // And a photograph: the panel steps aside while one is off the wall, or flying back to it.
  const photoOut = selected === "photos" && (photos.stage > 0 || photos.settled > 0);
  const domeOut = desk.domeFocus !== "off" || desk.domeMessage !== null;
  // The computer's window is the whole interface: no side panel or sheet beside it.
  const computerOut = selected === "computer";
  // It stays mounted while the camera flies back, so the window can fade out where it was.
  const computerMounted = computerOut || (last === "computer" && moving);
  const panelVisible = panelOpen && !readable && !bookInHand && !drawerOut && !photoOut && !domeOut && !computerOut;
  const itemRefs = useRef<Partial<Record<DeskItemId, HTMLButtonElement | null>>>({});
  const lastReadable = useRef<DeskItemId | null>(null);
  const bookRefs = useRef<Record<BookId, HTMLButtonElement | null>>({});
  const lastBook = useRef<BookId | null>(null);

  useEffect(() => {
    if (readable) {
      lastReadable.current = readable;
      // Escape hatch while it opens; the reader takes focus once it is visible.
      backRef.current?.focus({ preventScroll: true });
    } else if (lastReadable.current) {
      if (panelOpen) itemRefs.current[lastReadable.current]?.focus({ preventScroll: true });
      lastReadable.current = null;
    }
  }, [readable, panelOpen]);

  // Same for a book: Back is the escape hatch while it opens (its reader takes focus once
  // visible), and the book's own button gets focus back once it is on the shelf again.
  useEffect(() => {
    if (bookInHand) {
      lastBook.current = bookInHand;
      backRef.current?.focus({ preventScroll: true });
    } else if (lastBook.current) {
      if (panelOpen) bookRefs.current[lastBook.current]?.focus({ preventScroll: true });
      lastBook.current = null;
    }
  }, [bookInHand, panelOpen]);

  // The drawer: focus follows the level the scene has reached. The held envelope's "Break the
  // seal" button takes it at level 2; coming back down, it returns to the panel's action
  // (the same button for levels 0 and 1). The note's own seal takes it at level 3.
  const actionRef = useRef<HTMLButtonElement>(null);
  const musicboxRef = useRef<HTMLButtonElement>(null);
  const pillRef = useRef<HTMLButtonElement>(null);
  const settledBefore = useRef(drawer.settled);
  useEffect(() => {
    const before = settledBefore.current;
    settledBefore.current = drawer.settled;
    if (selected !== "drawer" || drawer.settled !== drawer.stage || before === drawer.settled) return;
    if (drawer.settled === 2) pillRef.current?.focus({ preventScroll: true });
    else if (drawer.settled < before) actionRef.current?.focus({ preventScroll: true });
  }, [drawer.settled, drawer.stage, selected]);

  // The photo wall: focus follows the level the scene has reached. The "Turn Over" button takes
  // it each time a photograph lands (held, or turned); when one is back on the wall its number
  // gets it back.
  const photoRefs = useRef<Record<PhotoId, HTMLButtonElement | null>>({});
  const photoPillRef = useRef<HTMLButtonElement>(null);
  const settledPhotoBefore = useRef(photos.settled);
  const lastPhoto = useRef<PhotoId | null>(null);
  const windowMessageRefs = useRef<Partial<Record<WindowMessageId, HTMLButtonElement | null>>>({});
  const lastWindowMessage = useRef<WindowMessageId | null>(null);
  const [windowControlsRevealed, setWindowControlsRevealed] = useState(false);
  const atWindow = selected === "window";
  const soundAvailable = useWindowAudioAvailable(atWindow);
  useWindowAmbience(soundOn && atWindow, soundAvailable);

  useEffect(() => {
    if (selected !== "window") {
      setWindowControlsRevealed(false);
      return;
    }
    if (moving) {
      setWindowControlsRevealed(false);
      return;
    }
    if (reducedMotion) {
      setWindowControlsRevealed(true);
      return;
    }
    const t = globalThis.setTimeout(() => setWindowControlsRevealed(true), 1200);
    return () => globalThis.clearTimeout(t);
  }, [selected, moving, reducedMotion]);

  useEffect(() => {
    if (!window.messageClosing) return;
    const id = window.messageClosing;
    const ms = reducedMotion ? 0 : 350;
    const t = globalThis.setTimeout(() => onWindowMessageSettled(id), ms);
    return () => globalThis.clearTimeout(t);
  }, [window.messageClosing, reducedMotion, onWindowMessageSettled]);

  useEffect(() => {
    if (window.message) lastWindowMessage.current = window.message;
    else if (lastWindowMessage.current && selected === "window" && panelOpen && !window.messageClosing) {
      windowMessageRefs.current[lastWindowMessage.current]?.focus({ preventScroll: true });
      lastWindowMessage.current = null;
    }
  }, [window.message, window.messageClosing, selected, panelOpen]);

  useEffect(() => {
    if (!desk.domeMessageClosing) return;
    const id = desk.domeMessageClosing;
    const ms = reducedMotion ? 0 : 350;
    const t = globalThis.setTimeout(() => onDomeMessageSettled(id), ms);
    return () => globalThis.clearTimeout(t);
  }, [desk.domeMessageClosing, reducedMotion, onDomeMessageSettled]);

  useEffect(() => {
    if (photos.id) lastPhoto.current = photos.id;
    const before = settledPhotoBefore.current;
    settledPhotoBefore.current = photos.settled;
    if (selected !== "photos" || photos.settled !== photos.stage || before === photos.settled) return;
    if (photos.settled > 0) photoPillRef.current?.focus({ preventScroll: true });
    else if (lastPhoto.current) photoRefs.current[lastPhoto.current]?.focus({ preventScroll: true });
  }, [photos.id, photos.settled, photos.stage, selected]);

  const atHome = selected === null && desk.domeFocus === "off";
  useEffect(() => {
    if (atHome && interactive && last) {
      const active = document.activeElement;
      if (active === document.body || active === backRef.current) {
        chipRefs.current[last]?.focus({ preventScroll: true });
      }
    }
  }, [atHome, interactive, last]);

  const hint = hovered
    ? HOTSPOTS[hovered].label
    : touch
      ? "Tap something that catches your eye"
      : "Click something that catches your eye";

  // Keep the last object's text while the panel fades out.
  const shown = selected ?? last;
  const detail = shown ? HOTSPOTS[shown] : null;

  return (
    <div className={styles.overlay}>
      <header className={styles.title}>
        <span className={styles.titleMark} aria-hidden>
          ✦
        </span>
        <span>A room, opened for you</span>
        {titleAccessory}
      </header>

      {/* Home-state guidance + keyboard / screen-reader access to every hotspot */}
      <nav
        className={styles.nav}
        data-visible={atHome && !moving && !closeUp}
        aria-label="Objects in the room"
        aria-hidden={!atHome || closeUp}
      >
        <p className={styles.hint} aria-live="polite">
          {hint}
        </p>
        <ul className={styles.chips}>
          {CHIP_ORDER.map((id) => (
            <li key={id}>
              <button
                ref={(el) => {
                  chipRefs.current[id] = el;
                }}
                type="button"
                className={styles.chip}
                data-active={hovered === id}
                disabled={!interactive}
                tabIndex={atHome && !closeUp ? 0 : -1}
                onClick={() => onSelect(id)}
              >
                {HOTSPOTS[id].label}
              </button>
            </li>
          ))}
        </ul>
      </nav>

      {/* Back control appears as soon as an object is chosen (usable mid-flight) */}
      <button
        ref={backRef}
        type="button"
        className={styles.back}
        data-visible={!atHome || closeUp}
        data-reading={
          (readable !== null && desk.revealed) ||
          (library.book !== null && library.revealed) ||
          (selected === "drawer" && drawer.stage === 3 && drawer.settled === 3)
        }
        tabIndex={atHome && !closeUp ? -1 : 0}
        aria-hidden={atHome && !closeUp}
        onClick={onBack}
      >
        <span aria-hidden>←</span>{" "}
        {selected === "computer" && computer.on && computer.video
          ? "Back to the messages"
          : selected === "computer" && computer.on && computer.screen !== "desktop"
            ? findComputerApp(computer.screen).backLabel
            : desk.note
          ? "Back to the notes"
          : inHand
            ? "Back to the desk"
            : library.insert
              ? "Back to the book"
              : bookInHand
                ? "Back to the shelf"
                : selected === "drawer" && drawer.stage === 3
                  ? "Back to the envelope"
                  : selected === "drawer" && drawer.stage === 2
                    ? "Put the envelope back"
                    : selected === "drawer" && drawer.stage === 1
                      ? "Close the drawer"
                      : selected === "photos" && photos.stage === 2
                        ? "Back to the photo"
                        : selected === "photos" && photos.stage === 1
                          ? "Back to the wall"
                          : selected === "window" && window.message
                            ? "Close the note"
                            : desk.domeMessage || desk.domeFocus !== "off"
                              ? "Close the message"
                            : "Back to the room"}
      </button>

      <section
        className={styles.panel}
        data-visible={panelVisible}
        data-for={shown ?? undefined}
        aria-hidden={!panelVisible}
        aria-labelledby="detail-title"
        role="region"
        aria-live="polite"
      >
        {detail && (
          <>
            <p className={styles.eyebrow}>{detail.eyebrow}</p>
            <h2 id="detail-title" className={styles.panelTitle}>
              {detail.label}
            </h2>
            {/* the drawer and the photo wall word their own text */}
            {shown !== "drawer" && shown !== "photos" && shown !== "window" && (
              <p className={styles.panelBody}>
                {shown === "desk" && desk.item && !readable ? DESK_ITEMS[desk.item].note : detail.description}
              </p>
            )}
            {shown === "desk" ? (
              <ul className={styles.items} aria-label="Things on the desk">
                {DESK_ITEM_ORDER.map((id) => (
                  <li key={id}>
                    <button
                      ref={(el) => {
                        itemRefs.current[id] = el;
                      }}
                      type="button"
                      className={styles.item}
                      data-active={hoveredItem === id}
                      aria-pressed={desk.item === id}
                      tabIndex={panelVisible ? 0 : -1}
                      onPointerEnter={(e) => e.pointerType === "mouse" && onHoverItem(id)}
                      onPointerLeave={() => onHoverItem(null)}
                      onClick={() => onOpenItem(id)}
                    >
                      {DESK_ITEMS[id].label}
                    </button>
                  </li>
                ))}
              </ul>
            ) : shown === "bookshelf" ? (
              <ul className={styles.books} aria-label="Books on the shelf">
                {LIBRARY.map((book) => (
                  <li key={book.id}>
                    <button
                      ref={(el) => {
                        bookRefs.current[book.id] = el;
                      }}
                      type="button"
                      className={styles.book}
                      data-active={hoveredBook === book.id}
                      aria-pressed={library.book === book.id}
                      tabIndex={panelVisible ? 0 : -1}
                      onPointerEnter={(e) => e.pointerType === "mouse" && onHoverBook(book.id)}
                      onPointerLeave={() => onHoverBook(null)}
                      onClick={() => onOpenBook(book.id)}
                    >
                      <span className={styles.bookTitle}>{book.title}</span>
                      <span className={styles.bookSub}>{book.subtitle}</span>
                    </button>
                  </li>
                ))}
              </ul>
            ) : shown === "drawer" ? (
              <DrawerControls
                stage={drawer.stage}
                ready={!moving && drawer.stage === drawer.settled}
                touch={touch}
                description={detail.description}
                musicboxOpen={desk.item === "musicbox"}
                musicboxNote={DESK_ITEMS.musicbox.note}
                onMusicboxToggle={() => onOpenItem("musicbox")}
                onUp={onDrawerUp}
                actionRef={actionRef}
                musicboxRef={musicboxRef}
              />
            ) : shown === "photos" ? (
              <PhotoControls
                ready={!moving && photos.stage === photos.settled}
                touch={touch}
                description={detail.description}
                onOpen={onPhotoOpen}
                buttonRefs={photoRefs}
              />
            ) : shown === "window" ? (
              <WindowControls
                ready={!moving}
                revealed={windowControlsRevealed}
                description={detail.description}
                atmosphere={window.atmosphere}
                activeMessage={window.message}
                soundOn={soundOn}
                soundAvailable={soundAvailable}
                onAtmosphere={onWindowAtmosphere}
                onOpenMessage={onOpenWindowMessage}
                onSoundToggle={onSoundToggle}
                messageRefs={windowMessageRefs}
              />
            ) : (
              <div className={styles.placeholder}>Content for this space comes later.</div>
            )}
            <p className={styles.kbd}>
              <kbd>Esc</kbd> to step back
            </p>
          </>
        )}
      </section>

      {computerMounted && (
        <ComputerWindow computer={computer} onOpenApp={onComputerOpenApp} onOpenVideo={onComputerOpenVideo} />
      )}

      {readable && (
        <Reader
          id={readable}
          visible={desk.item === readable && desk.revealed}
          onClose={onBack}
          notes={{
            note: desk.note,
            closing: desk.noteClosing,
            onOpen: onOpenNote,
            onBack,
            onSettled: onNoteSettled,
          }}
        />
      )}

      {bookInHand && (
        <BookReader
          id={bookInHand}
          visible={library.book === bookInHand && library.revealed}
          onClose={onBack}
          inserts={{
            insert: library.insert,
            closing: library.insertClosing,
            onOpen: onOpenInsert,
            onBack,
            onSettled: onInsertSettled,
          }}
        />
      )}

      {selected === "photos" && (
        <>
          <PhotoPill
            visible={photos.stage >= 1 && photos.stage === photos.settled}
            label={photos.stage === 2 ? "Back to Photo" : "Turn Over"}
            onPress={onPhotoFlip}
            buttonRef={photoPillRef}
          />
          {photos.id && findPhoto(photos.id) && (
            <PhotoFace
              photo={findPhoto(photos.id)!}
              frontVisible={photos.stage === 1 && photos.settled === 1}
              backVisible={photos.stage === 2 && photos.settled === 2}
            />
          )}
        </>
      )}

      {selected === "drawer" && (
        <>
          <SealPill visible={drawer.stage === 2 && drawer.settled === 2} onPress={onDrawerUp} buttonRef={pillRef} />
          {(drawer.stage >= 3 || drawer.settled >= 3) && (
            <DrawerNote visible={drawer.stage === 3 && drawer.settled === 3} onClose={onBack} />
          )}
        </>
      )}

      {selected === "window" && window.message && (
        <WindowNote
          id={window.message}
          visible={!window.messageClosing}
          onClose={onBack}
        />
      )}

      {desk.domeMessage && (
        <CelestialDomeNote
          id={desk.domeMessage}
          visible={!desk.domeMessageClosing}
          onClose={onBack}
        />
      )}
    </div>
  );
}
