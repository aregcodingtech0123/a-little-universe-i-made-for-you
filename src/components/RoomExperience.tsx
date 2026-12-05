"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useReducer, useState } from "react";
import { isReadable, type DeskItemId } from "@/lib/deskItems";
import type { HotspotId } from "@/lib/hotspots";
import type { BookId, InsertId } from "@/lib/library";
import type { NoteId } from "@/lib/notes";
import { initialNavState, navReducer, type DrawerStage, type PhotoStage } from "@/lib/navigation";
import type { PhotoId } from "@/lib/photoWall";
import type { WindowAtmosphereId } from "@/lib/windowAtmospheres";
import type { ComputerApp } from "@/lib/computer/screens";
import type { CelestialDomeMessageId } from "@/lib/celestialDomeMessage";
import type { WindowMessageId } from "@/lib/windowMessages";
import { useCoarsePointer, usePrefersReducedMotion } from "@/lib/useMediaQuery";
import { Overlay } from "./ui/Overlay";
import { useCorverde } from "./corverde/useCorverde";
import { CorverdeLayer } from "./ui/corverde/CorverdeLayer";
import { CorverdeSettings } from "./ui/corverde/CorverdeSettings";
import { LightSwitches } from "./ui/lights/LightSwitches";
import styles from "./RoomExperience.module.css";

// WebGL only exists in the browser; keep three.js out of the server bundle.
const RoomCanvas = dynamic(() => import("./scene/RoomCanvas"), { ssr: false });

export function RoomExperience() {
  const reducedMotion = usePrefersReducedMotion();
  const coarse = useCoarsePointer();

  const [nav, dispatch] = useReducer(navReducer, initialNavState);
  const { selected, last, moving, desk, library, drawer, photos, window: windowNav, computer } = nav;
  // Corverde only observes the navigation state; it never dispatches.
  const corverde = useCorverde({ nav, reducedMotion });
  const [hovered, setHovered] = useState<HotspotId | null>(null);
  const [hoveredItem, setHoveredItem] = useState<DeskItemId | null>(null);
  const [hoveredBook, setHoveredBook] = useState<BookId | null>(null);
  const [domeHovered, setDomeHovered] = useState(false);
  const [ready, setReady] = useState(false);
  const [windowSoundOn, setWindowSoundOn] = useState(false);

  useEffect(() => {
    if (selected !== "window") setWindowSoundOn(false);
  }, [selected]);

  // hotspots and chips are inert while the camera is at (or returning from) Corverde
  const domeLocked = desk.domeFocus !== "off";
  const interactive = !moving && selected === null && !corverde.locked && !domeLocked;
  // hold the camera still while something lies in front of it, so the 3D object stays under its page
  const reading =
    (desk.item !== null && isReadable(desk.item)) ||
    library.book !== null ||
    drawer.stage >= 2 ||
    photos.stage >= 1 ||
    windowNav.message !== null ||
    desk.domeMessage !== null ||
    desk.domeFocus === "active" ||
    // the computer's window lies over its glass: no parallax drift while the screen is lit
    computer.on;

  const select = useCallback((id: HotspotId) => {
    setHovered(null);
    dispatch({ type: "select", id });
  }, []);
  // One level up: put an item down, or leave the close-up. Leaving also works
  // mid-flight: the rig bends the current move towards home.
  const { leaveCloseUp } = corverde;
  const back = useCallback(() => {
    // Corverde's close-up takes Back and Esc first; outside one, navigation is exactly as before
    if (leaveCloseUp()) return;
    setHoveredItem(null);
    setHoveredBook(null);
    dispatch({ type: "back" });
  }, [leaveCloseUp]);
  const arrive = useCallback((at: HotspotId | null) => dispatch({ type: "arrive", at }), []);

  const openItem = useCallback((id: DeskItemId) => {
    setHoveredItem(null);
    dispatch({ type: "openItem", id });
  }, []);
  const itemRevealed = useCallback((id: DeskItemId) => dispatch({ type: "itemRevealed", id }), []);
  const openNote = useCallback((id: NoteId) => dispatch({ type: "openNote", id }), []);
  const noteSettled = useCallback((id: NoteId) => dispatch({ type: "noteSettled", id }), []);
  const itemSettled = useCallback((id: DeskItemId) => dispatch({ type: "itemSettled", id }), []);

  const openBook = useCallback((id: BookId) => {
    setHoveredBook(null);
    dispatch({ type: "openBook", id });
  }, []);
  const bookRevealed = useCallback((id: BookId) => dispatch({ type: "bookRevealed", id }), []);
  const bookSettled = useCallback((id: BookId) => dispatch({ type: "bookSettled", id }), []);
  const openInsert = useCallback((id: InsertId) => dispatch({ type: "openInsert", id }), []);
  const insertSettled = useCallback((id: InsertId) => dispatch({ type: "insertSettled", id }), []);

  const drawerUp = useCallback(() => dispatch({ type: "drawerUp" }), []);
  const drawerSettled = useCallback((stage: DrawerStage) => dispatch({ type: "drawerSettled", stage }), []);

  const photoOpen = useCallback((id: PhotoId) => dispatch({ type: "photoOpen", id }), []);
  const photoFlip = useCallback(() => dispatch({ type: "photoFlip" }), []);
  const photoSettled = useCallback((stage: PhotoStage) => dispatch({ type: "photoSettled", stage }), []);

  const computerOpenApp = useCallback((app: ComputerApp) => dispatch({ type: "computerOpenApp", app }), []);
  const computerOpenVideo = useCallback((id: string) => dispatch({ type: "computerOpenVideo", id }), []);

  const windowAtmosphere = useCallback((id: WindowAtmosphereId) => dispatch({ type: "windowAtmosphere", id }), []);
  const openWindowMessage = useCallback((id: WindowMessageId) => dispatch({ type: "openWindowMessage", id }), []);
  const windowMessageSettled = useCallback((id: WindowMessageId) => dispatch({ type: "windowMessageSettled", id }), []);
  const focusDome = useCallback(() => {
    leaveCloseUp();
    setDomeHovered(false);
    dispatch({ type: "focusDome" });
  }, [leaveCloseUp]);
  const onDomeFocusSettle = useCallback((leg: "in" | "out") => {
    dispatch({ type: leg === "in" ? "domeFocusArrived" : "domeFocusLeft" });
  }, []);
  const domeMessageSettled = useCallback(
    (id: CelestialDomeMessageId) => dispatch({ type: "domeMessageSettled", id }),
    [],
  );

  const domeCanFocus =
    desk.domeFocus === "off" &&
    !desk.domeMessageClosing &&
    !desk.item &&
    !desk.closing &&
    !desk.note &&
    !desk.noteClosing &&
    !moving &&
    !corverde.locked &&
    (selected === null || selected === "desk");

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !e.repeat) back();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [back]);

  return (
    <main className={styles.stage} data-ready={ready}>
      <div className={styles.canvas}>
        <RoomCanvas
          selected={selected}
          interactive={interactive}
          reducedMotion={reducedMotion}
          // hold still while reading, so the 3D paper stays under its page
          parallax={!coarse && !reading}
          lowPower={coarse}
          desk={{
            enabled: selected === "desk" && !moving && !reading && !desk.closing && !domeLocked,
            item: desk.item,
            closing: desk.closing,
            hovered: hoveredItem,
            onOpen: openItem,
            onHover: setHoveredItem,
            onRevealed: itemRevealed,
            onSettled: itemSettled,
          }}
          dome={{
            enabled: domeCanFocus,
            focusPhase: desk.domeFocus,
            message: desk.domeMessage,
            messageClosing: desk.domeMessageClosing,
            hovered: domeHovered,
            onFocus: focusDome,
            onHover: setDomeHovered,
          }}
          domeFocusPhase={desk.domeFocus}
          onDomeFocusSettle={onDomeFocusSettle}
          musicBox={{
            enabled:
              selected === "drawer" &&
              !moving &&
              drawer.stage === drawer.settled &&
              drawer.stage < 2 &&
              !desk.closing,
            item: desk.item,
            closing: desk.closing,
            hovered: hoveredItem === "musicbox" ? "musicbox" : null,
            onOpen: openItem,
            onHover: (id) => setHoveredItem(id),
            onRevealed: itemRevealed,
            onSettled: itemSettled,
          }}
          library={{
            enabled: selected === "bookshelf" && !moving && !library.book && !library.closing,
            book: library.book,
            closing: library.closing,
            hovered: hoveredBook,
            onOpen: openBook,
            onHover: setHoveredBook,
            onRevealed: bookRevealed,
            onSettled: bookSettled,
          }}
          drawer={{
            // objects in the drawer can be selected only with the camera at rest and no step running
            enabled: selected === "drawer" && !moving && drawer.stage === drawer.settled,
            stage: drawer.stage,
            settled: drawer.settled,
            onUp: drawerUp,
            onSettled: drawerSettled,
          }}
          atmosphere={windowNav.atmosphere}
          // hidden at the window and on the whole flight back from it (select is blocked while moving)
          deskLampHidden={selected === "window" || (last === "window" && moving)}
          photos={{
            // photographs can be chosen only with the camera at rest and no step running
            enabled: selected === "photos" && !moving && photos.stage === photos.settled,
            id: photos.id,
            stage: photos.stage,
            settled: photos.settled,
            onOpen: photoOpen,
            onSettled: photoSettled,
          }}
          onSelect={select}
          onHover={setHovered}
          onArrive={arrive}
          closeUp={corverde.rigCloseUp}
          closeUpSpot={corverde.closeUpFocusSpot}
          onCloseUpSettle={corverde.onCloseUpSettle}
          onReady={() => setReady(true)}
          corverde={
            corverde.loaded && corverde.settings.visible
              ? { directive: corverde.directive, link: corverde.link, reducedMotion }
              : null
          }
        />
      </div>
      <div className={styles.vignette} aria-hidden />
      <Overlay
        selected={selected}
        hovered={hovered}
        moving={moving}
        interactive={interactive}
        touch={coarse}
        last={last}
        desk={desk}
        library={library}
        drawer={drawer}
        onDrawerUp={drawerUp}
        photos={photos}
        window={windowNav}
        computer={computer}
        onComputerOpenApp={computerOpenApp}
        onComputerOpenVideo={computerOpenVideo}
        soundOn={windowSoundOn}
        onSoundToggle={() => setWindowSoundOn((s) => !s)}
        onWindowAtmosphere={windowAtmosphere}
        onOpenWindowMessage={openWindowMessage}
        onWindowMessageSettled={windowMessageSettled}
        onDomeMessageSettled={domeMessageSettled}
        onPhotoOpen={photoOpen}
        onPhotoFlip={photoFlip}
        hoveredItem={hoveredItem}
        hoveredBook={hoveredBook}
        onOpenItem={openItem}
        onOpenNote={openNote}
        onNoteSettled={noteSettled}
        onHoverItem={setHoveredItem}
        onOpenBook={openBook}
        onOpenInsert={openInsert}
        onInsertSettled={insertSettled}
        onHoverBook={setHoveredBook}
        onSelect={select}
        onBack={back}
        closeUp={corverde.locked}
        titleAccessory={
          <>
            <LightSwitches quiet={corverde.directive.reading} />
            <CorverdeSettings corverde={corverde} quiet={corverde.directive.reading} />
          </>
        }
      />
      <CorverdeLayer corverde={corverde} />
      <div className={styles.curtain} aria-hidden />
    </main>
  );
}
