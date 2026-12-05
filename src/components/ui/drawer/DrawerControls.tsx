import type { Ref } from "react";
import type { DrawerStage } from "@/lib/navigation";
import styles from "./Drawer.module.css";

interface DrawerControlsProps {
  stage: DrawerStage;
  /** The camera is at rest and no step is running; otherwise the button waits. */
  ready: boolean;
  touch: boolean;
  /** The hotspot's own description, shown while the drawer is shut. */
  description: string;
  musicboxOpen: boolean;
  musicboxNote: string;
  onMusicboxToggle: () => void;
  onUp: () => void;
  actionRef: Ref<HTMLButtonElement>;
  musicboxRef: Ref<HTMLButtonElement>;
}

/**
 * The drawer's part of the side panel (or bottom sheet): one primary action for the current
 * level. It is the keyboard / screen-reader / thumb alternative to clicking the 3D drawer and
 * the envelope, and it stays the same element across the two levels, so focus stays on it.
 */
export function DrawerControls({
  stage,
  ready,
  touch,
  description,
  musicboxOpen,
  musicboxNote,
  onMusicboxToggle,
  onUp,
  actionRef,
  musicboxRef,
}: DrawerControlsProps) {
  const showMusicBox = stage <= 1;
  return (
    <div>
      <p className={styles.copy}>
        {musicboxOpen
          ? musicboxNote
          : stage === 0
            ? description
            : "A small envelope waits inside, sealed in green wax."}
      </p>
      {showMusicBox && (
        <button
          ref={musicboxRef}
          type="button"
          className={styles.action}
          aria-pressed={musicboxOpen}
          aria-label="Music box"
          aria-disabled={!ready}
          onClick={onMusicboxToggle}
        >
          Music box
        </button>
      )}
      <button
        ref={actionRef}
        type="button"
        className={styles.action}
        // aria-disabled, not disabled: focus must not be lost while a step is running
        aria-disabled={!ready}
        onClick={onUp}
      >
        {stage === 0 ? "Open the drawer" : "Take out the envelope"}
      </button>
      {stage === 0 && !musicboxOpen && (
        <p className={styles.hint}>
          {touch ? "Or tap the drawer or music box on the nightstand." : "Or click the drawer or music box on the nightstand."}
        </p>
      )}
    </div>
  );
}

interface SealPillProps {
  visible: boolean;
  onPress: () => void;
  buttonRef: Ref<HTMLButtonElement>;
}

/** Shown under the held envelope: the accessible way to press its wax seal. */
export function SealPill({ visible, onPress, buttonRef }: SealPillProps) {
  return (
    <div className={styles.pillWrap} data-visible={visible} aria-hidden={!visible} inert={!visible}>
      <button ref={buttonRef} type="button" className={styles.pill} tabIndex={visible ? 0 : -1} onClick={onPress}>
        Break the seal
      </button>
    </div>
  );
}
