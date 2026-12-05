import { isReadable } from "../deskItems";
import type { HotspotId } from "../hotspots";
import type { NavState } from "../navigation";

/**
 * Where Corverde is, derived only from the room's navigation state (never stored
 * separately), so it can never disagree with the camera or the panels.
 */
export type CorverdePlace =
  | "home"
  | "desk"
  | "desk.letter"
  | "desk.notebook"
  | "bookshelf"
  | "bookshelf.book"
  | "photos"
  | "photos.held"
  | "window"
  | "window.note"
  | "drawer"
  | "drawer.open"
  | "drawer.envelope"
  | "drawer.note"
  | "computer"
  | "computer.screen";

export type NavSnapshot = Pick<NavState, "selected" | "moving" | "desk" | "library" | "drawer" | "photos" | "window" | "computer">;

/** The place for the current navigation state. During a camera move it is the destination. */
export function placeFor(nav: NavSnapshot): CorverdePlace {
  const { selected, desk, library, drawer, photos, window, computer } = nav;
  switch (selected) {
    case null:
      return "home";
    case "desk": {
      const item = desk.item;
      if (item && isReadable(item)) return item === "letter" ? "desk.letter" : "desk.notebook";
      return "desk";
    }
    case "bookshelf":
      return library.book ? "bookshelf.book" : "bookshelf";
    case "photos":
      return photos.stage > 0 ? "photos.held" : "photos";
    case "window":
      return window.message ? "window.note" : "window";
    case "drawer":
      if (drawer.stage >= 3) return "drawer.note";
      if (drawer.stage === 2) return "drawer.envelope";
      return drawer.stage === 1 ? "drawer.open" : "drawer";
    case "computer":
      return computer.on ? "computer.screen" : "computer";
  }
}

/** Something is being read or held up to read: Corverde keeps still and quiet. */
export function isReadingPlace(place: CorverdePlace) {
  return (
    place === "desk.letter" ||
    place === "desk.notebook" ||
    place === "bookshelf.book" ||
    place === "photos.held" ||
    place === "window.note" ||
    place === "drawer.envelope" ||
    place === "drawer.note" ||
    // the lit screen is something to use, not to interrupt: Corverde keeps still and quiet beside it
    place === "computer.screen"
  );
}

export const hotspotOf = (place: CorverdePlace): HotspotId | null =>
  place === "home" ? null : (place.split(".")[0] as HotspotId);
