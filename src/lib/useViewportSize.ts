"use client";

import { useEffect, useState } from "react";

const read = () => ({ width: window.innerWidth, height: window.innerHeight });

/** Live viewport size in px. Only use in components that mount after user input. */
export function useViewportSize() {
  const [size, setSize] = useState(read);
  useEffect(() => {
    const update = () => setSize(read());
    update();
    window.addEventListener("resize", update);
    return () => window.removeEventListener("resize", update);
  }, []);
  return size;
}
