import { describe, expect, it } from "vitest";
import { COLORS } from "@/components/scene/corverde/model";
import {
  BLINK_TIME,
  ENVELOPE_SPRITE,
  HEART_SPRITE,
  PIXEL_PALETTE,
  REACTION_TIME,
  SPRITE_HEIGHT,
  SPRITE_WIDTH,
  STAR_SLOT_SPRITE,
  STAR_SPRITE,
  WALK_SPEED,
  composeSprite,
  createWalker,
  poke,
  startReaction,
  stepWalker,
  walkTo,
  walkerLook,
  type BodyFrame,
  type EyeFrame,
  type MouthFrame,
  type StepContext,
} from "../pixelCorverde";

const BODIES: BodyFrame[] = ["idle", "squash", "stretch"];
const EYES: EyeFrame[] = ["open", "lookLeft", "lookRight", "blink", "happy", "heart"];
const MOUTHS: MouthFrame[] = ["smile", "open", "none"];

const seq = (...values: number[]) => {
  let i = 0;
  return () => values[i++ % values.length];
};
const ctx = (over: Partial<StepContext> = {}): StepContext => ({ min: 10, max: 110, still: false, rng: seq(0.5), ...over });

describe("pixel Corverde sprite", () => {
  it("composes every frame at exactly the sprite size, using only palette keys", () => {
    for (const body of BODIES)
      for (const eyes of EYES)
        for (const mouth of MOUTHS)
          for (const blush of [false, true]) {
            const rows = composeSprite({ body, eyes, mouth, blush });
            expect(rows).toHaveLength(SPRITE_HEIGHT);
            for (const row of rows) {
              expect(row).toHaveLength(SPRITE_WIDTH);
              for (const ch of row) expect(ch === "." || ch in PIXEL_PALETTE, `${body}/${eyes}/${mouth}: "${ch}"`).toBe(true);
            }
          }
  });

  it("stands on the bottom row and caches frames", () => {
    for (const body of BODIES) {
      const rows = composeSprite({ body, eyes: "open", mouth: "smile", blush: false });
      expect(rows[SPRITE_HEIGHT - 1].replace(/\./g, "").length).toBeGreaterThan(0);
    }
    const a = composeSprite({ body: "idle", eyes: "open", mouth: "smile", blush: false });
    expect(composeSprite({ body: "idle", eyes: "open", mouth: "smile", blush: false })).toBe(a);
  });

  it("looks different when blinking, looking aside, or happy", () => {
    const frame = (eyes: EyeFrame) => composeSprite({ body: "idle", eyes, mouth: "smile", blush: false }).join("|");
    expect(new Set(EYES.map(frame)).size).toBe(EYES.length);
  });

  it("draws the props as rectangles of palette keys", () => {
    for (const art of [STAR_SPRITE, STAR_SLOT_SPRITE, HEART_SPRITE, ENVELOPE_SPRITE]) {
      const width = art[0].length;
      for (const row of art) {
        expect(row).toHaveLength(width);
        for (const ch of row) expect(ch === "." || ch in PIXEL_PALETTE).toBe(true);
      }
    }
  });

  it("uses the same greens as the 3D Corverde (the palette is hard-coded to avoid bundling the model)", () => {
    const hex = (c: { getHexString(): string }) => `#${c.getHexString()}`;
    const known = Object.values(COLORS).map((c) => (typeof c === "object" && "getHexString" in c ? hex(c) : null));
    const pixelGreens = ["d", "g", "h"].map((k) => PIXEL_PALETTE[k].toLowerCase());
    // each body green is close to one of the 3D model's colours (within a small RGB distance)
    const rgb = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
    for (const g of pixelGreens) {
      const nearest = Math.min(
        ...known.filter((k): k is string => !!k).map((k) => Math.hypot(...rgb(g).map((v, i) => v - rgb(k)[i]))),
      );
      expect(nearest).toBeLessThan(90);
    }
  });
});

describe("pixel Corverde walker", () => {
  it("is idle at first and blinks now and then", () => {
    const w = createWalker(60, seq(0.5));
    expect(w.mode).toBe("idle");
    expect(walkerLook({ ...w, blinkIn: 1 }).pose.eyes).not.toBe("blink");
    expect(walkerLook({ ...w, blinkIn: -0.05 }).pose.eyes).toBe("blink");
    // the blink ends and the next is scheduled
    const after = stepWalker({ ...w, blinkIn: -BLINK_TIME + 0.01 }, 0.05, ctx());
    expect(after.blinkIn).toBeGreaterThan(0);
  });

  it("walks to where it is sent at a steady speed, then stops exactly there", () => {
    let w = walkTo(createWalker(30, seq(0.5)), 70, ctx());
    expect(w.mode).toBe("walk");
    expect(w.face).toBe(1);
    const dt = 0.05;
    w = stepWalker(w, dt, ctx({ wander: false }));
    expect(w.x).toBeCloseTo(30 + WALK_SPEED * dt, 5);
    for (let i = 0; i < 400 && w.mode === "walk"; i++) w = stepWalker(w, dt, ctx({ wander: false }));
    expect(w.mode).toBe("idle");
    expect(w.x).toBe(70);
  });

  it("clamps the target to the walkable range and ignores a tiny step", () => {
    expect(walkTo(createWalker(30), 500, ctx()).target).toBe(110);
    expect(walkTo(createWalker(30), -500, ctx()).target).toBe(10);
    const w = createWalker(30);
    expect(walkTo(w, 30.4, ctx())).toBe(w);
  });

  it("does not wander when told not to, and strolls on its own when allowed", () => {
    let still = createWalker(60, seq(0.1));
    for (let i = 0; i < 400; i++) still = stepWalker(still, 0.05, ctx({ wander: false }));
    expect(still.mode).toBe("idle");
    expect(still.x).toBe(60);

    let free = createWalker(60, seq(0.9));
    let moved = false;
    for (let i = 0; i < 400; i++) {
      free = stepWalker(free, 0.05, ctx({ rng: seq(0.9, 0.2) }));
      if (free.mode === "walk") moved = true;
    }
    expect(moved).toBe(true);
  });

  it("stays put with reduced motion, but can still blink", () => {
    let w = createWalker(60, seq(0.5));
    for (let i = 0; i < 200; i++) w = stepWalker(w, 0.1, ctx({ still: true }));
    expect(w.x).toBe(60);
    expect(w.mode).toBe("idle");
    expect(walkTo(w, 100, ctx({ still: true }))).toBe(w);
  });

  it("reacts to a poke, never repeats a reaction, and offers hearts now and then", () => {
    let w = createWalker(60, seq(0.1));
    const seen: (string | null)[] = [];
    for (let i = 0; i < 9; i++) {
      w = poke({ ...w, mode: "idle" }, false, seq(0.1));
      expect(w.mode).toBe("react");
      seen.push(w.reaction);
    }
    for (let i = 1; i < seen.length; i++) expect(seen[i]).not.toBe(seen[i - 1]);
    expect(seen).toContain("hearts");
  });

  it("only shows hearts (no hopping) when motion is reduced", () => {
    let w = createWalker(60, seq(0.1));
    for (let i = 0; i < 5; i++) {
      w = poke({ ...w, mode: "idle" }, true, seq(0.7));
      expect(w.reaction).toBe("hearts");
    }
  });

  it("finishes a reaction after its time and goes back to idle", () => {
    for (const reaction of Object.keys(REACTION_TIME) as (keyof typeof REACTION_TIME)[]) {
      let w = startReaction(createWalker(60, seq(0.5)), reaction);
      w = stepWalker(w, REACTION_TIME[reaction] / 2, ctx());
      expect(w.mode).toBe("react");
      w = stepWalker(w, REACTION_TIME[reaction], ctx());
      expect(w.mode).toBe("idle");
      expect(w.reaction).toBeNull();
    }
  });

  it("looks happy and lifted at the top of a hop, with hearts during the hearts reaction", () => {
    const hop = walkerLook({ ...startReaction(createWalker(60), "hop"), modeT: REACTION_TIME.hop / 2 });
    expect(hop.dy).toBeGreaterThan(0);
    expect(hop.pose.eyes).toBe("happy");
    const hearts = walkerLook({ ...startReaction(createWalker(60), "hearts"), modeT: 0.5 });
    expect(hearts.hearts).toBe(true);
  });
});
