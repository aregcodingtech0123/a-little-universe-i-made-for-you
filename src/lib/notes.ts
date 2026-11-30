/**
 * Note content is plain data. Presentation lives in `components/ui/desk/` and never
 * names an individual note, so adding, removing or reordering entries is an edit here only.
 */
export type NoteId = string;

export interface Note {
  id: NoteId;
  title: string;
  subtitle: string;
  paragraphs: readonly string[];
  /** Small decorative glyph shown beside the title (text symbol or emoji). */
  symbol?: string;
}

export interface NoteCollection {
  id: string;
  title: string;
  subtitle: string;
  notes: readonly Note[];
}

/** Neutral placeholder copy only. The real notes replace these later. */
const placeholder = (topic: string): string[] => [
  `This is placeholder text for “${topic}”. The final note will be written here.`,
  "Lorem ipsum dolor sit amet, consectetur adipiscing elit. Sed do eiusmod tempor incididunt ut labore et dolore magna aliqua.",
  "Ut enim ad minim veniam, quis nostrud exercitation ullamco laboris nisi ut aliquip ex ea commodo consequat.",
];

const note = (id: string, title: string, symbol: string): Note => ({
  id,
  title,
  subtitle: "Placeholder subtitle",
  paragraphs: placeholder(title),
  symbol,
});

export const OPEN_WHEN: NoteCollection = {
  id: "open-when",
  title: "Open When…",
  subtitle: "A small collection of notes, saved for the moments you need them. 💚",
  notes: [
    note("sad", "When you feel sad…", "☂"),
    note("lonely", "When you feel lonely…", "☾"),
    note("smile", "When you need a smile…", "☺"),
    note("sleep", "When you cannot sleep…", "✧"),
    note("doubt", "When you doubt yourself…", "❦"),
    note("miss", "When you miss me…", "♡"),
  ],
};

export const findNote = (collection: NoteCollection, id: NoteId): Note | undefined =>
  collection.notes.find((n) => n.id === id);
