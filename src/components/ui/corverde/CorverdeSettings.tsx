"use client";

import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import type { CorverdeController } from "@/components/corverde/useCorverde";
import styles from "./Corverde.module.css";

interface CorverdeSettingsProps {
  corverde: CorverdeController;
  /** Close the menu when the room asks for full attention (a page opens). */
  quiet: boolean;
}

/** A small heart beside the title: shows or hides Corverde, and its speech bubbles. */
export function CorverdeSettings({ corverde, quiet }: CorverdeSettingsProps) {
  const { settings, setSettings, loaded } = corverde;
  const [open, setOpen] = useState(false);
  const wrap = useRef<HTMLSpanElement>(null);
  const toggle = useRef<HTMLButtonElement>(null);
  const menuId = useId();

  useEffect(() => {
    if (quiet) setOpen(false);
  }, [quiet]);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (!wrap.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", onDown);
    return () => document.removeEventListener("pointerdown", onDown);
  }, [open]);

  // Esc closes the menu only; it must not also step back out of a close-up.
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === "Escape" && open) {
      e.stopPropagation();
      setOpen(false);
      toggle.current?.focus();
    }
  };

  if (!loaded) return null;

  return (
    <span className={styles.settings} ref={wrap} onKeyDown={onKeyDown}>
      <button
        ref={toggle}
        type="button"
        className={styles.toggle}
        data-off={!settings.visible}
        aria-label="Corverde settings"
        aria-expanded={open}
        aria-controls={menuId}
        onClick={() => setOpen((o) => !o)}
      >
        <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden focusable="false">
          <path d="M12 20.5s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7.6a4.3 4.3 0 0 1 7.5 2.7c0 5.6-7.5 10.2-7.5 10.2z" />
        </svg>
      </button>
      <span id={menuId} className={styles.menu} role="group" aria-label="Corverde" hidden={!open}>
        <label className={styles.option}>
          <input
            type="checkbox"
            checked={settings.visible}
            onChange={(e) => setSettings({ visible: e.target.checked })}
          />
          <span>Show Corverde</span>
        </label>
        <label className={styles.option} data-disabled={!settings.visible}>
          <input
            type="checkbox"
            checked={settings.talk}
            disabled={!settings.visible}
            onChange={(e) => setSettings({ talk: e.target.checked })}
          />
          <span>Speech bubbles</span>
        </label>
      </span>
    </span>
  );
}
