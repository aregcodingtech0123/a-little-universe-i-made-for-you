import type { ReactNode } from "react";
import type { OrnamentId } from "@/lib/library";

const DRAWINGS: Record<OrnamentId, ReactNode> = {
  star: <path d="M12 3l2.6 5.6 6 .7-4.5 4.1 1.3 6L12 16.4l-5.4 3 1.3-6-4.5-4.1 6-.7z" />,
  moon: <path d="M20 14.5A8.5 8.5 0 1 1 9.5 4a7 7 0 0 0 10.5 10.5z" />,
  heart: <path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.5A4 4 0 0 1 19 10c0 5.6-7 10-7 10z" />,
  leaf: <path d="M5 19C5 10 10 5 19 5c0 9-5 14-14 14zM5 19l8-8" />,
  sun: (
    <>
      <circle cx="12" cy="12" r="4" />
      <path d="M12 3v2.5M12 18.5V21M3 12h2.5M18.5 12H21M5.6 5.6l1.8 1.8M16.6 16.6l1.8 1.8M5.6 18.4l1.8-1.8M16.6 7.4l1.8-1.8" />
    </>
  ),
  cup: <path d="M5 10h11v4a4 4 0 0 1-4 4H9a4 4 0 0 1-4-4zM16 11h1.5a2.2 2.2 0 0 1 0 4.4H16M8 4.5v2M11.5 4.5v2" />,
  compass: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M15.5 8.5l-2 5-5 2 2-5z" />
    </>
  ),
  flower: (
    <>
      <circle cx="12" cy="7" r="3" />
      <circle cx="16.7" cy="10.4" r="3" />
      <circle cx="14.9" cy="16" r="3" />
      <circle cx="9.1" cy="16" r="3" />
      <circle cx="7.3" cy="10.4" r="3" />
      <circle cx="12" cy="12" r="1.4" />
    </>
  ),
  book: <path d="M4 5.5A1.5 1.5 0 0 1 5.5 4H11v15H5.5A1.5 1.5 0 0 0 4 20.5zM20 5.5A1.5 1.5 0 0 0 18.5 4H13v15h5.5a1.5 1.5 0 0 1 1.5 1.5z" />,
  umbrella: <path d="M3 12a9 9 0 0 1 18 0zM12 12v6a2 2 0 0 1-4 0" />,
  city: <path d="M4 20V10h5v10M9 20V5h6v15M15 20v-8h5v8M3 20h18M11 8.5h2M11 12h2M11 15.5h2" />,
  dice: (
    <>
      <rect x="4" y="4" width="16" height="16" rx="3" />
      <circle cx="9" cy="9" r="1" fill="currentColor" />
      <circle cx="12" cy="12" r="1" fill="currentColor" />
      <circle cx="15" cy="15" r="1" fill="currentColor" />
    </>
  ),
  footsteps: (
    <>
      <ellipse cx="8" cy="9" rx="2.4" ry="3.8" transform="rotate(-12 8 9)" />
      <ellipse cx="16" cy="16" rx="2.4" ry="3.8" transform="rotate(12 16 16)" />
      <path d="M6.2 4.6v.1M8.4 4v.1M10.2 4.8v.1M14 11.6v.1M16.2 11v.1M18 11.8v.1" />
    </>
  ),
  constellation: (
    <>
      <path d="M5 17l5-7 5 3 4-7M15 13l5 4" />
      <circle cx="5" cy="17" r="1.2" fill="currentColor" />
      <circle cx="10" cy="10" r="1.2" fill="currentColor" />
      <circle cx="15" cy="13" r="1.2" fill="currentColor" />
      <circle cx="19" cy="6" r="1.2" fill="currentColor" />
      <circle cx="20" cy="17" r="1.2" fill="currentColor" />
    </>
  ),
  sparkle: <path d="M12 3c.6 4.5 1.5 6.9 9 9-7.5 2.1-8.4 4.5-9 9-.6-4.5-1.5-6.9-9-9 7.5-2.1 8.4-4.5 9-9z" />,
  feather: <path d="M20 4c-9 0-14 5-14 12l-2 4M6 16c5 0 9-3 10-8M9 13h5" />,
  letter: (
    <>
      <rect x="3" y="6" width="18" height="13" rx="1.5" />
      <path d="M3 8l9 6 9-6" />
    </>
  ),
};

interface OrnamentProps {
  id: OrnamentId;
  className?: string;
  /** Solid instead of outlined (stars, hearts, the moon). */
  filled?: boolean;
}

/** A small line drawing in the current text colour. Decorative: always hidden from screen readers. */
export function Ornament({ id, className, filled = false }: OrnamentProps) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill={filled ? "currentColor" : "none"}
      stroke="currentColor"
      strokeWidth={1.3}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
      focusable="false"
    >
      {DRAWINGS[id]}
    </svg>
  );
}
