import type { Insert, InsertId } from "@/lib/library";
import styles from "./Book.module.css";
import { Ornament } from "./Ornaments";

interface InsertTriggerProps {
  insert: Insert;
  onOpen: (id: InsertId) => void;
  /** Lets the reader put focus back on this button when the insert is put away. */
  register: (id: InsertId, el: HTMLButtonElement | null) => void;
}

/** The small thing on a page that opens an insert: a pressed flower, a folded letter, a star. */
export function InsertTrigger({ insert, onOpen, register }: InsertTriggerProps) {
  return (
    <button
      ref={(el) => register(insert.id, el)}
      type="button"
      className={`${styles.insert} ${styles[insert.kind]}`}
      aria-label={insert.label}
      onClick={() => onOpen(insert.id)}
    >
      {insert.kind === "flower" && <PressedFlower />}
      {insert.kind === "letter" && (
        <span className={styles.envelope} aria-hidden>
          <span className={styles.flap} />
        </span>
      )}
      {insert.kind === "secret" && <Ornament id={insert.glyph ?? "star"} filled className={styles.secretGlyph} />}
    </button>
  );
}

/** A flattened, dried bloom with a stem and two leaves. */
function PressedFlower() {
  return (
    <svg className={styles.pressed} viewBox="0 0 60 104" aria-hidden focusable="false">
      <path d="M31 46C29 66 31 84 28 100" fill="none" stroke="#6e8763" strokeWidth="2.2" strokeLinecap="round" />
      <path d="M30 78C20 74 14 66 13 58c10 0 16 8 17 20z" fill="#9aae8c" opacity="0.85" />
      <path d="M30 66c8-3 14-10 15-18-9 1-14 8-15 18z" fill="#8aa07d" opacity="0.85" />
      <g transform="translate(32 28)">
        {[0, 72, 144, 216, 288].map((a) => (
          <ellipse key={a} cx="0" cy="-13" rx="8.5" ry="14" transform={`rotate(${a})`} fill="#e6b7aa" opacity="0.92" />
        ))}
        <circle r="6" fill="#c49a4a" />
        <circle r="2.6" fill="#8a6420" opacity="0.6" />
      </g>
    </svg>
  );
}
