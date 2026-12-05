export type DeskItemId = "letter" | "notebook" | "pen" | "crane" | "musicbox";
export type ReadableId = Extract<DeskItemId, "letter" | "notebook">;

export interface DeskItem {
  label: string;
  /** Shown in the panel while a small item is in hand. */
  note: string;
}

export const DESK_ITEMS: Record<DeskItemId, DeskItem> = {
  letter: { label: "Letter", note: "A sealed envelope." },
  notebook: { label: "Notebook", note: "A cloth-bound notebook." },
  pen: { label: "Pen", note: "A fountain pen with a brass nib." },
  crane: { label: "Paper crane", note: "A small crane, folded from a sheet of paper." },
  musicbox: { label: "Music box", note: "A dark walnut music box with emerald velvet and a golden star inside. Tap again to close it." },
};

export const DESK_ITEM_ORDER: DeskItemId[] = ["letter", "notebook", "pen", "crane"];

export const isReadable = (id: DeskItemId): id is ReadableId => id === "letter" || id === "notebook";

/** Placeholder copy only. The real letter and notes replace these later. */
export const LETTER = {
  heading: "Placeholder letter",
  paragraphs: [
    "This is placeholder text. The final letter will be written here.",
    "Lorem ipsum dolor sit amet, consectetur adipiscing elit. Sed do eiusmod tempor incididunt ut labore et dolore magna aliqua.",
    "Ut enim ad minim veniam, quis nostrud exercitation ullamco laboris nisi ut aliquip ex ea commodo consequat.",
  ],
};
