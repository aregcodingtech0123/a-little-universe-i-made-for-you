import { describe, expect, it } from "vitest";
import { CORVERDE_LINES, DIALOGUE_TIMING, firstGreetingLine, pickLine, type DialogueTopic } from "../dialogue";

const CLOSE_UP_TOPICS: DialogueTopic[] = [
  "closeUp.enter",
  "closeUp.react",
  "closeUp.sparkle",
  "closeUp.spin",
  "closeUp.somersault",
  "closeUp.leave",
];

describe("greeting catalogue", () => {
  it("uses the first greetingFirst line for the entrance", () => {
    expect(firstGreetingLine("greetingFirst", new Set())?.text).toBe("Oh, you're here!");
  });
});

describe("close-up dialogue catalogue", () => {
  it("contains exactly the approved lines", () => {
    const text = (t: DialogueTopic) => CORVERDE_LINES.filter((l) => l.topic === t).map((l) => l.text);
    expect(text("closeUp.enter")).toEqual(["Oh! You came closer!", "I was hoping you'd say hello.", "Hello again, up close!"]);
    expect(text("closeUp.react")).toEqual(["Hehe, look at me!", "I can do that again!", "Did you see that?"]);
    expect(text("closeUp.sparkle")).toEqual(["You're making me feel sparkly!"]);
    expect(text("closeUp.spin")).toEqual(["A little spin for you!"]);
    expect(text("closeUp.somersault")).toEqual(["Oops! A tiny tumble!"]);
    expect(text("closeUp.leave")).toEqual(["See you in a moment!"]);
  });

  it("keeps every line id unique and every line short", () => {
    const ids = CORVERDE_LINES.map((l) => l.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const l of CORVERDE_LINES) expect(l.text.length).toBeLessThanOrEqual(60);
  });
});

describe("pickLine for the close-up topics", () => {
  it("never repeats a line within a session and then falls silent", () => {
    for (const topic of CLOSE_UP_TOPICS) {
      const said = new Set<string>();
      const spoken: string[] = [];
      for (let i = 0; i < 10; i++) {
        const l = pickLine(topic, said);
        if (!l) break;
        said.add(l.id);
        spoken.push(l.text);
      }
      expect(new Set(spoken).size).toBe(spoken.length);
      expect(spoken.length).toBe(CORVERDE_LINES.filter((l) => l.topic === topic).length);
      expect(pickLine(topic, said)).toBeNull();
    }
  });

  it("does not say a sentence again when it already lives under another topic", () => {
    // "Did you see that?" exists as a playful line as well
    const said = new Set<string>(["playful.see"]);
    const spoken = new Set<string>();
    for (let i = 0; i < 5; i++) {
      const l = pickLine("closeUp.react", said);
      if (!l) break;
      said.add(l.id);
      spoken.add(l.text);
    }
    expect(spoken.has("Did you see that?")).toBe(false);
    expect(spoken).toEqual(new Set(["Hehe, look at me!", "I can do that again!"]));
  });

  it("does not repeat across the playful topic either", () => {
    const said = new Set<string>(["closeUp.react.see"]);
    const rest = new Set<string>();
    for (let i = 0; i < 5; i++) {
      const l = pickLine("playful", said);
      if (!l) break;
      said.add(l.id);
      rest.add(l.text);
    }
    expect(rest.has("Did you see that?")).toBe(false);
  });

  it("returns nothing once the goodbye has been said", () => {
    expect(pickLine("closeUp.leave", new Set(["closeUp.leave.moment"]))).toBeNull();
    expect(pickLine("closeUp.leave", new Set())?.text).toBe("See you in a moment!");
  });
});

describe("close-up timing", () => {
  it("spaces lines beyond one bubble's lifetime", () => {
    expect(DIALOGUE_TIMING.closeUpGap).toBeGreaterThan(DIALOGUE_TIMING.visible);
  });

  it("returns by itself after 18 s of quiet", () => {
    expect(DIALOGUE_TIMING.closeUpIdleReturn).toBe(18_000);
  });
});
