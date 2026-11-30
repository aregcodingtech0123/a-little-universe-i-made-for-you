"use client";

import type { MutableRefObject } from "react";
import type { WindowAtmosphereId } from "@/lib/windowAtmospheres";
import { WINDOW_ATMOSPHERES } from "@/lib/windowAtmospheres";
import { WINDOW_MESSAGES, type WindowMessageId } from "@/lib/windowMessages";
import styles from "./Window.module.css";

interface WindowControlsProps {
  ready: boolean;
  revealed: boolean;
  description: string;
  atmosphere: WindowAtmosphereId;
  activeMessage: WindowMessageId | null;
  soundOn: boolean;
  soundAvailable: boolean | null;
  onAtmosphere: (id: WindowAtmosphereId) => void;
  onOpenMessage: (id: WindowMessageId) => void;
  onSoundToggle: () => void;
  messageRefs: MutableRefObject<Partial<Record<WindowMessageId, HTMLButtonElement | null>>>;
}

export function WindowControls({
  ready,
  revealed,
  description,
  atmosphere,
  activeMessage,
  soundOn,
  soundAvailable,
  onAtmosphere,
  onOpenMessage,
  onSoundToggle,
  messageRefs,
}: WindowControlsProps) {
  return (
    <div className={styles.wrap} data-revealed={revealed}>
      <div className={styles.controls} aria-hidden={!revealed}>
        <p className={styles.copy}>{description}</p>

        <fieldset className={styles.fieldset}>
          <legend className={styles.legend}>Atmosphere</legend>
          <div className={styles.atmGrid} role="radiogroup" aria-label="Outside atmosphere">
            {WINDOW_ATMOSPHERES.map((a) => (
              <button
                key={a.id}
                type="button"
                className={styles.atmBtn}
                role="radio"
                aria-checked={atmosphere === a.id}
                aria-disabled={!ready}
                tabIndex={revealed ? 0 : -1}
                onClick={() => onAtmosphere(a.id)}
              >
                {a.label}
              </button>
            ))}
          </div>
        </fieldset>

        <fieldset className={`${styles.fieldset} ${styles.sectionGap}`}>
          <legend className={styles.legend}>Notes</legend>
          <ul className={styles.messages} aria-label="Window notes">
            {WINDOW_MESSAGES.map((m) => (
              <li key={m.id}>
                <button
                  ref={(el) => {
                    messageRefs.current[m.id] = el;
                  }}
                  type="button"
                  className={styles.msgBtn}
                  aria-pressed={activeMessage === m.id}
                  aria-disabled={!ready}
                  tabIndex={revealed ? 0 : -1}
                  onClick={() => onOpenMessage(m.id)}
                >
                  {m.symbol && <span aria-hidden>{m.symbol} </span>}
                  {m.title}
                </button>
              </li>
            ))}
          </ul>
        </fieldset>

        {soundAvailable === true && (
          <div className={styles.soundRow}>
            <button
              type="button"
              className={styles.soundBtn}
              aria-pressed={soundOn}
              tabIndex={revealed ? 0 : -1}
              onClick={onSoundToggle}
            >
              {soundOn ? "Sound on" : "Sound off"}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}