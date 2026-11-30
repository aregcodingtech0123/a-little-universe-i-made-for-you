import type { MutableRefObject, Ref } from "react";
import { PHOTOS, type PhotoId } from "@/lib/photoWall";
import styles from "./Photos.module.css";

interface PhotoControlsProps {
  /** The camera is at rest and nothing is mid-step; otherwise the buttons wait. */
  ready: boolean;
  touch: boolean;
  /** The hotspot's own description. */
  description: string;
  onOpen: (id: PhotoId) => void;
  /** Lets the overlay put focus back on a photograph's number when it is back on the wall. */
  buttonRefs: MutableRefObject<Record<PhotoId, HTMLButtonElement | null>>;
}

/**
 * The photo wall's part of the side panel (or bottom sheet): one numbered button per
 * photograph, built from the data. It is the keyboard / screen-reader / thumb alternative to
 * clicking a Polaroid on the wall, whose cards can be small on a phone.
 */
export function PhotoControls({ ready, touch, description, onOpen, buttonRefs }: PhotoControlsProps) {
  return (
    <div>
      <p className={styles.copy}>{description}</p>
      <ul className={styles.grid} aria-label="Photographs on the wall">
        {PHOTOS.map((photo, i) => (
          <li key={photo.id}>
            <button
              ref={(el) => {
                buttonRefs.current[photo.id] = el;
              }}
              type="button"
              className={styles.num}
              aria-label={`Photograph ${i + 1}: ${photo.caption}`}
              // aria-disabled, not disabled: focus must not be lost while a step is running
              aria-disabled={!ready}
              onClick={() => onOpen(photo.id)}
            >
              {i + 1}
            </button>
          </li>
        ))}
      </ul>
      <p className={styles.hint}>{touch ? "Or tap a photograph on the wall." : "Or click a photograph on the wall."}</p>
    </div>
  );
}

interface PhotoPillProps {
  visible: boolean;
  /** "Turn Over" while the picture shows, "Back to Photo" while the note does. */
  label: string;
  onPress: () => void;
  buttonRef: Ref<HTMLButtonElement>;
}

/** Under the held photograph: turns it over and back. */
export function PhotoPill({ visible, label, onPress, buttonRef }: PhotoPillProps) {
  return (
    <div className={styles.pillWrap} data-visible={visible} aria-hidden={!visible} inert={!visible}>
      <button ref={buttonRef} type="button" className={styles.pill} tabIndex={visible ? 0 : -1} onClick={onPress}>
        {label}
      </button>
    </div>
  );
}
