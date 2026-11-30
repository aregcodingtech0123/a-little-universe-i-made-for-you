import type { Book } from "../types";

/**
 * Placeholder copy only. Each page holds one small observation; replace the text
 * (and add or remove pages) freely. One page carries a folded letter (`insert`).
 */
const placeholder = "Placeholder text. Replace this with one short, specific thing worth noticing.";

export const littleThings: Book = {
  id: "little-things",
  title: "The Little Things",
  subtitle: "Small details worth noticing",
  theme: "emerald",
  pages: [
    { kind: "observation", heading: "Placeholder · a small habit", text: placeholder, ornament: "leaf" },
    { kind: "observation", heading: "Placeholder · a particular smile", text: placeholder },
    { kind: "observation", heading: "Placeholder · a way of saying something", text: placeholder, ornament: "feather" },
    { kind: "observation", heading: "Placeholder · a little preference", text: placeholder },
    { kind: "observation", heading: "Placeholder · a quiet detail", text: placeholder, ornament: "sparkle", insert: "folded-letter" },
    { kind: "observation", heading: "Placeholder · something easily missed", text: placeholder },
    { kind: "observation", heading: "Placeholder · one more small thing", text: placeholder, ornament: "star" },
  ],
  inserts: [
    {
      id: "folded-letter",
      kind: "letter",
      label: "A small folded letter, tucked between the pages",
      title: "A folded note",
      paragraphs: [
        "Placeholder text for a short, folded note.",
        "Replace this with something small and kind. A few lines are plenty.",
      ],
    },
  ],
};
