/**
 * Glass-dome message copy lives here as data. Presentation is in
 * `components/ui/library/CelestialDomeNote.tsx` — edit text only in this file.
 */

export type CelestialDomeMessageId = "little-universe";

export interface CelestialDomeMessage {
  id: CelestialDomeMessageId;
  title: string;
  subtitle?: string;
  paragraphs: readonly string[];
  symbol?: string;
}

/** Default note shown when the dome is awakened. Replace placeholder copy when approved. */
export const CELESTIAL_DOME_MESSAGE: CelestialDomeMessage = {
  id: "little-universe",
  title: "A Little Universe",
  subtitle: "Placeholder — customize this message later",
  paragraphs: [
    "This is temporary placeholder text for the celestial glass dome on the writing desk.",
    "When you are ready, replace these lines with the personal note that belongs here.",
    "The stars will keep their gentle light until then.",
  ],
  symbol: "✦",
};

export const CELESTIAL_DOME_MESSAGE_ID = CELESTIAL_DOME_MESSAGE.id;

export const findCelestialDomeMessage = (id: CelestialDomeMessageId): CelestialDomeMessage | undefined =>
  id === CELESTIAL_DOME_MESSAGE.id ? CELESTIAL_DOME_MESSAGE : undefined;