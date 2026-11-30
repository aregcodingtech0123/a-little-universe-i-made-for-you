import { useThree } from "@react-three/fiber";
import { useRef } from "react";
import { MathUtils } from "three";
import type { BookId } from "@/lib/library";

/** Everything the shelf needs to know about, and report back on, its books. */
export interface LibraryInteraction {
  /** The camera is at rest at the shelf and no book is out. */
  enabled: boolean;
  book: BookId | null;
  closing: BookId | null;
  hovered: BookId | null;
  onOpen: (id: BookId) => void;
  onHover: (id: BookId | null) => void;
  onRevealed: (id: BookId) => void;
  onSettled: (id: BookId) => void;
}

/** Long enough that a double press on Back cannot also leave the shelf. */
const MIN_CLOSE_TIME = 0.5;
/** The book counts as back on the shelf once it is this close to its slot. */
const SETTLED_BELOW = 0.1;

/**
 * Drives one book's timeline (0 = standing on the shelf, 1 = open in hand). Like the
 * desk's `useItemProgress` it can be reversed at any moment: the speed changes sign
 * smoothly instead of jumping. Call the returned function once per frame.
 */
export function useBookProgress(id: BookId, lib: LibraryInteraction, animate: boolean, duration: number) {
  const gl = useThree((s) => s.gl);
  const s = useRef({ p: 0, v: 0, lift: 0, closingFor: 0, told: false });

  return (rawDelta: number) => {
    const st = s.current;
    const delta = Math.min(rawDelta, 0.1);
    const open = lib.book === id;
    const before = st.p;
    const liftBefore = st.lift;

    if (animate) {
      st.v = MathUtils.damp(st.v, open ? 1 / duration : -1.5 / duration, 8, delta);
      st.p = MathUtils.clamp(st.p + st.v * delta, 0, 1);
      if (st.p === 0 || st.p === 1) st.v = 0;
      const hover = lib.hovered === id && lib.enabled && !open ? 1 : 0;
      st.lift = MathUtils.damp(st.lift, hover, 10, delta);
      if (Math.abs(st.lift - hover) < 0.002) st.lift = hover;
    } else {
      st.p = open ? 1 : 0;
      st.v = 0;
      st.lift = 0;
    }

    // Tell the state machine once per opening, not once per frame.
    if (open && st.p > 0.97) {
      if (!st.told) {
        st.told = true;
        lib.onRevealed(id);
      }
    } else if (!open) {
      st.told = false;
    }

    if (lib.closing === id) {
      st.closingFor += delta;
      if (st.closingFor >= MIN_CLOSE_TIME && st.p < SETTLED_BELOW) lib.onSettled(id);
    } else {
      st.closingFor = 0;
    }

    const changed = st.p !== before || st.lift !== liftBefore;
    if (changed) gl.shadowMap.needsUpdate = true; // shadows are otherwise frozen
    return { p: st.p, lift: st.lift, open, changed };
  };
}
