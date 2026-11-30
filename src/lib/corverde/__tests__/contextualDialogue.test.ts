import { describe, expect, it } from "vitest";
import { CORVERDE_LINES, pickLine, type DialogueTopic } from "../dialogue";

const CONTEXTUAL_TOPICS: DialogueTopic[] = [
  "desk",
  "bookshelf",
  "photos",
  "drawer",
  "drawerOpen",
  "letter",
  "book",
  "photo",
  "window.snowy",
  "window.rainy",
  "window.sunset",
  "window.starry",
  "celebration",
];

describe("contextual dialogue catalogue", () => {
  it("keeps at least one line per room context topic", () => {
    for (const topic of CONTEXTUAL_TOPICS) {
      const line = pickLine(topic, new Set());
      expect(line, topic).not.toBeNull();
      expect(line!.topic).toBe(topic);
    }
  });

  it("stays silent once every line in a topic was said this session", () => {
    for (const topic of CONTEXTUAL_TOPICS) {
      const said = new Set<string>();
      let count = 0;
      for (;;) {
        const line = pickLine(topic, said);
        if (!line) break;
        said.add(line.id);
        count++;
      }
      expect(count).toBe(CORVERDE_LINES.filter((l) => l.topic === topic).length);
      expect(pickLine(topic, said)).toBeNull();
    }
  });
});