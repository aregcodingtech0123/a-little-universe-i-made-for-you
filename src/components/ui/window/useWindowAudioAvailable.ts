"use client";

import { useEffect, useState } from "react";

const SRC = "/audio/window-ambience.mp3";

/**
 * Probes once when the window hotspot is active. Resets when leaving so stale
 * availability never persists across visits.
 */
export function useWindowAudioAvailable(atWindow: boolean) {
  const [available, setAvailable] = useState<boolean | null>(null);

  useEffect(() => {
    if (!atWindow) {
      setAvailable(null);
      return;
    }
    let cancelled = false;
    const probe = async () => {
      try {
        const res = await fetch(SRC, { method: "HEAD" });
        if (!cancelled) setAvailable(res.ok);
      } catch {
        if (!cancelled) setAvailable(false);
      }
    };
    void probe();
    return () => {
      cancelled = true;
    };
  }, [atWindow]);

  return available;
}