"use client";

import { useEffect, useId, useRef, useState, useSyncExternalStore, type KeyboardEvent } from "react";
import { INITIAL_LIGHTS, LIGHT_IDS, LIGHT_LABELS, lightingStore, masterState } from "@/lib/lighting";
import styles from "./LightSwitches.module.css";

interface LightSwitchesProps {
  /** Close the menu when the room asks for full attention (a page opens). */
  quiet: boolean;
}

/** A small bulb beside the title: a master switch and one switch per light in the room. */
export function LightSwitches({ quiet }: LightSwitchesProps) {
  const lights = useSyncExternalStore(lightingStore.subscribe, lightingStore.get, () => INITIAL_LIGHTS);
  const master = masterState(lights);
  const [open, setOpen] = useState(false);
  const wrap = useRef<HTMLSpanElement>(null);
  const toggle = useRef<HTMLButtonElement>(null);
  const masterInput = useRef<HTMLInputElement>(null);
  const menuId = useId();

  useEffect(() => {
    if (quiet) setOpen(false);
  }, [quiet]);

  useEffect(() => {
    if (masterInput.current) masterInput.current.indeterminate = master === "mixed";
  }, [master]);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (!wrap.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", onDown);
    return () => document.removeEventListener("pointerdown", onDown);
  }, [open]);

  // Esc closes the menu only; it must not also step back out of an object.
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === "Escape" && open) {
      e.stopPropagation();
      setOpen(false);
      toggle.current?.focus();
    }
  };

  return (
    <span className={styles.settings} ref={wrap} onKeyDown={onKeyDown}>
      <button
        ref={toggle}
        type="button"
        className={styles.toggle}
        data-off={master === "off"}
        aria-label="Room lights"
        title="Room lights"
        aria-expanded={open}
        aria-controls={menuId}
        onClick={() => setOpen((o) => !o)}
      >
        <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden focusable="false">
          <path d="M12 3a6 6 0 0 0-3.6 10.8c.6.5 1.1 1.3 1.1 2.2v.5h5V16c0-.9.5-1.7 1.1-2.2A6 6 0 0 0 12 3z" />
          <path d="M9.6 19h4.8M10.4 21.2h3.2" />
        </svg>
      </button>
      <span id={menuId} className={styles.menu} role="group" aria-label="Room lights" hidden={!open}>
        <label className={`${styles.option} ${styles.master}`}>
          <input
            ref={masterInput}
            type="checkbox"
            role="switch"
            checked={master === "on"}
            aria-checked={master === "mixed" ? "mixed" : master === "on"}
            onChange={lightingStore.toggleMaster}
          />
          <span>All lights</span>
        </label>
        {LIGHT_IDS.map((id) => (
          <label key={id} className={styles.option}>
            <input
              type="checkbox"
              role="switch"
              checked={lights[id]}
              onChange={() => lightingStore.toggle(id)}
            />
            <span>{LIGHT_LABELS[id]}</span>
          </label>
        ))}
      </span>
    </span>
  );
}
