import { isReadable, type DeskItemId } from "./deskItems";
import { findNote, OPEN_WHEN, type NoteId } from "./notes";
import { findBook, findInsert, type BookId, type InsertId } from "./library";
import { findPhoto, type PhotoId } from "./photoWall";
import type { HotspotId } from "./hotspots";
import { DEFAULT_WINDOW_ATMOSPHERE, findAtmosphere, type WindowAtmosphereId } from "./windowAtmospheres";
import { findWindowMessage, type WindowMessageId } from "./windowMessages";

/**
 * The little drawer's levels: 0 closed (the drawer view), 1 drawer open, 2 envelope held
 * (lifted and facing the reader, still sealed), 3 note (flap open, letter unfolded).
 */
export type DrawerStage = 0 | 1 | 2 | 3;

/** The photo wall's levels: 0 all on the wall, 1 one held showing its picture, 2 held showing its note. */
export type PhotoStage = 0 | 1 | 2;

export interface NavState {
  selected: HotspotId | null;
  /** Last object visited: restores focus and keeps the panel's text while it fades out. */
  last: HotspotId | null;
  moving: boolean;
  drawer: {
    /** The level asked for. */
    stage: DrawerStage;
    /** The level the 3D scene has actually reached. While they differ, input waits. */
    settled: DrawerStage;
  };
  photos: {
    /** The photograph taken off the wall. Kept while it flies back, cleared once it has landed. */
    id: PhotoId | null;
    /** The level asked for. */
    stage: PhotoStage;
    /** The level the 3D scene has reached. While they differ, input waits. */
    settled: PhotoStage;
  };
  /** The Little Library on the bookshelf. Mirrors `desk`: a book in hand, then an insert in it. */
  library: {
    /** The book currently out of the shelf, if any. */
    book: BookId | null;
    /** The 3D opening has finished, so its readable pages may appear. */
    revealed: boolean;
    /** Being put back. Input waits for it, so a double press cannot skip a level. */
    closing: BookId | null;
    /** The insert (pressed flower, folded letter, hidden message) open over the page. */
    insert: InsertId | null;
    /** An insert being put away. Input waits for it, as for `closing`. */
    insertClosing: InsertId | null;
  };
  window: {
    atmosphere: WindowAtmosphereId;
    message: WindowMessageId | null;
    messageClosing: WindowMessageId | null;
  };
  desk: {
    /** The thing on the desk currently in hand, if any. */
    item: DeskItemId | null;
    /** The 3D opening has finished, so its readable page may appear. */
    revealed: boolean;
    /** Being put back. Input waits for it, so a double press cannot skip a level. */
    closing: DeskItemId | null;
    /** The note open in the notebook. A level below the notebook itself. */
    note: NoteId | null;
    /** A note being put away. Input waits for it, as for `closing`. */
    noteClosing: NoteId | null;
  };
}

export type NavAction =
  | { type: "select"; id: HotspotId }
  | { type: "back" }
  | { type: "arrive"; at: HotspotId | null }
  | { type: "openItem"; id: DeskItemId }
  | { type: "itemRevealed"; id: DeskItemId }
  | { type: "itemSettled"; id: DeskItemId }
  | { type: "openNote"; id: NoteId }
  | { type: "noteSettled"; id: NoteId }
  | { type: "openBook"; id: BookId }
  | { type: "bookRevealed"; id: BookId }
  | { type: "bookSettled"; id: BookId }
  | { type: "openInsert"; id: InsertId }
  | { type: "insertSettled"; id: InsertId }
  | { type: "drawerUp" }
  | { type: "drawerSettled"; stage: DrawerStage }
  | { type: "photoOpen"; id: PhotoId }
  | { type: "photoFlip" }
  | { type: "photoSettled"; stage: PhotoStage }
  | { type: "windowAtmosphere"; id: WindowAtmosphereId }
  | { type: "openWindowMessage"; id: WindowMessageId }
  | { type: "windowMessageSettled"; id: WindowMessageId };

const DESK_AT_REST: NavState["desk"] = { item: null, revealed: false, closing: null, note: null, noteClosing: null };
const LIBRARY_AT_REST: NavState["library"] = { book: null, revealed: false, closing: null, insert: null, insertClosing: null };
const WINDOW_AT_REST: NavState["window"] = {
  atmosphere: DEFAULT_WINDOW_ATMOSPHERE,
  message: null,
  messageClosing: null,
};

/** Clears open notes when entering the window; atmosphere is left unchanged. */
const windowNotesAtRest = (window: NavState["window"]): NavState["window"] => ({
  ...window,
  message: null,
  messageClosing: null,
});

export const initialNavState: NavState = {
  selected: null,
  last: null,
  moving: true, // starts with the intro push-in
  desk: DESK_AT_REST,
  library: LIBRARY_AT_REST,
  drawer: { stage: 0, settled: 0 },
  photos: { id: null, stage: 0, settled: 0 },
  window: WINDOW_AT_REST,
};

/**
 * The only place navigation rules live; nav buttons, 3D objects and keys all
 * dispatch the same actions. A reducer keeps the guards atomic, so two inputs in
 * the same frame can never start competing moves.
 *
 *   home ──select──▶ close-up ──openItem──▶ item in hand ──openNote──▶ note
 *    ▲                 │   ▲                    │   ▲                    │
 *    └──────back───────┘   └───────back─────────┘   └───────back─────────┘
 *
 * The bookshelf has the same ladder: shelf ──openBook──▶ book in hand ──openInsert──▶ insert.
 * So does the little drawer, as numbered levels: drawer view ─▶ open ─▶ envelope ─▶ note.
 */
export function navReducer(state: NavState, action: NavAction): NavState {
  const { desk, library, drawer, photos, window } = state;
  switch (action.type) {
    case "select":
      if (state.moving || state.selected) return state;
      return {
        ...state,
        selected: action.id,
        last: action.id,
        moving: true,
        ...(action.id === "window" ? { window: windowNotesAtRest(window) } : {}),
      };

    case "back":
      if (
        !state.selected ||
        desk.closing ||
        desk.noteClosing ||
        library.closing ||
        library.insertClosing ||
        window.messageClosing
      )
        return state;
      // The drawer's scene is mid-step: wait for it, so Back can never skip a level.
      if (drawer.stage !== drawer.settled || photos.stage !== photos.settled) return state;
      // One level at a time: put the note away, then the item, then leave.
      if (desk.note) return { ...state, desk: { ...desk, note: null, noteClosing: desk.note } };
      if (desk.item) return { ...state, desk: { ...DESK_AT_REST, closing: desk.item } };
      // Likewise on the shelf: put the insert away, then the book, then leave.
      if (library.insert) return { ...state, library: { ...library, insert: null, insertClosing: library.insert } };
      if (library.book) return { ...state, library: { ...LIBRARY_AT_REST, closing: library.book } };
      // The drawer: note, then envelope, then the drawer itself, one level at a time.
      if (drawer.stage > 0) return { ...state, drawer: { ...drawer, stage: (drawer.stage - 1) as DrawerStage } };
      // The photo wall: from the note side back to the picture, then back onto the wall.
      if (photos.stage > 0) return { ...state, photos: { ...photos, stage: (photos.stage - 1) as PhotoStage } };
      // The window: put the note away, then leave the close-up.
      if (window.message) return { ...state, window: { ...window, message: null, messageClosing: window.message } };
      return { ...state, selected: null, moving: true };

    case "arrive":
      // Ignore an arrival that a newer request has already superseded.
      if (!state.moving || action.at !== state.selected) return state;
      return { ...state, moving: false };

    case "openItem":
      if (state.selected !== "desk" || state.moving || desk.closing) return state;
      // Repeats are no-ops; only the small items can be swapped directly.
      if (desk.item === action.id || (desk.item && isReadable(desk.item)) || desk.noteClosing) return state;
      return { ...state, desk: { ...DESK_AT_REST, item: action.id } };

    case "itemRevealed":
      if (desk.item !== action.id || desk.revealed) return state;
      return { ...state, desk: { ...desk, revealed: true } };

    case "itemSettled":
      if (desk.closing !== action.id) return state;
      return { ...state, desk: DESK_AT_REST };

    case "openNote":
      // Only from the opened notebook, at rest; repeats and unknown ids are no-ops.
      if (state.selected !== "desk" || state.moving || desk.item !== "notebook" || !desk.revealed) return state;
      if (desk.closing || desk.note || desk.noteClosing || !findNote(OPEN_WHEN, action.id)) return state;
      return { ...state, desk: { ...desk, note: action.id } };

    case "noteSettled":
      if (desk.noteClosing !== action.id) return state;
      return { ...state, desk: { ...desk, noteClosing: null } };

    case "openBook":
      // Only from the shelf at rest, with nothing in hand or being put away. Repeats
      // and unknown ids are no-ops, so rapid taps can neither stack nor swap books.
      if (state.selected !== "bookshelf" || state.moving) return state;
      if (library.book || library.closing || library.insertClosing || !findBook(action.id)) return state;
      return { ...state, library: { ...LIBRARY_AT_REST, book: action.id } };

    case "bookRevealed":
      if (library.book !== action.id || library.revealed) return state;
      return { ...state, library: { ...library, revealed: true } };

    case "bookSettled":
      if (library.closing !== action.id) return state;
      return { ...state, library: LIBRARY_AT_REST };

    case "openInsert":
      // Only from an opened book, at rest; repeats and ids the book does not have are no-ops.
      if (state.selected !== "bookshelf" || state.moving || !library.book || !library.revealed) return state;
      if (library.closing || library.insert || library.insertClosing) return state;
      if (!findInsert(findBook(library.book), action.id)) return state;
      return { ...state, library: { ...library, insert: action.id } };

    case "insertSettled":
      if (library.insertClosing !== action.id) return state;
      return { ...state, library: { ...library, insertClosing: null } };

    case "drawerUp":
      // One level up, only from the drawer view once the camera has arrived and the scene is
      // at rest: a click during the camera move or during any step is a no-op.
      if (state.selected !== "drawer" || state.moving) return state;
      if (drawer.stage !== drawer.settled || drawer.stage >= 3) return state;
      return { ...state, drawer: { ...drawer, stage: (drawer.stage + 1) as DrawerStage } };

    case "drawerSettled":
      // Only the scene's report for the level asked for counts; stale ones are ignored.
      if (drawer.stage !== action.stage || drawer.settled === action.stage) return state;
      return { ...state, drawer: { ...drawer, settled: action.stage } };

    case "photoOpen":
      // Take one photograph off the wall: only from the wall view at rest, with nothing held,
      // and only an id the data has. A click during the camera move or a step is a no-op.
      if (state.selected !== "photos" || state.moving) return state;
      if (photos.stage !== 0 || photos.settled !== 0 || !findPhoto(action.id)) return state;
      return { ...state, photos: { id: action.id, stage: 1, settled: 0 } };

    case "photoFlip":
      // Turn the held photograph over (or back), one step at a time.
      if (state.selected !== "photos" || state.moving || !photos.id) return state;
      if (photos.stage === 0 || photos.stage !== photos.settled) return state;
      return { ...state, photos: { ...photos, stage: photos.stage === 1 ? 2 : 1 } };

    case "photoSettled":
      // Only the scene's report for the level asked for counts; once the photograph is back
      // on the wall it is no longer "held".
      if (photos.stage !== action.stage || photos.settled === action.stage) return state;
      return { ...state, photos: { id: action.stage === 0 ? null : photos.id, stage: photos.stage, settled: action.stage } };

    case "windowAtmosphere":
      if (state.selected !== "window" || state.moving) return state;
      if (window.messageClosing || !findAtmosphere(action.id)) return state;
      if (window.atmosphere === action.id) return state;
      return { ...state, window: { ...window, atmosphere: action.id } };

    case "openWindowMessage":
      if (state.selected !== "window" || state.moving || window.messageClosing) return state;
      if (window.message === action.id || !findWindowMessage(action.id)) return state;
      return { ...state, window: { ...window, message: action.id } };

    case "windowMessageSettled":
      if (window.messageClosing !== action.id) return state;
      return { ...state, window: { ...window, messageClosing: null } };
  }
}
