/**
 * Corverde's Little Star Garden: a tiny, pure state machine. There is no timer, no score and no
 * way to lose: five stars wait in the garden, the visitor collects them, gives them to Corverde,
 * watches it be happy, and can play again.
 *
 *   collecting ──(5th star)──▶ ready ──give──▶ giving ──given──▶ celebrating ──replay──▶ collecting
 *
 * The game's own state never touches the room's navigation reducer; leaving the garden simply
 * drops it.
 */
export const STAR_COUNT = 5;

/** The garden's logical size in pixels (drawn small, scaled up by whole numbers). */
export const GARDEN_SIZE = { width: 128, height: 96 } as const;

export type GardenPhase = "collecting" | "ready" | "giving" | "celebrating";

export interface GardenState {
  phase: GardenPhase;
  /** Indices (into `starSpots(round)`) of the stars picked up so far, in the order collected. */
  collected: readonly number[];
  /** How many times the garden has been replanted; picks the star layout. */
  round: number;
}

export type GardenAction =
  | { type: "collect"; index: number }
  | { type: "give" }
  | { type: "given" }
  | { type: "replay" };

export const gardenStart = (round = 0): GardenState => ({ phase: "collecting", collected: [], round });

/** Centres of the stars in logical pixels; each layout keeps every pair at least 26 px apart. */
const LAYOUTS: readonly (readonly (readonly [number, number])[])[] = [
  [[20, 24], [56, 16], [100, 26], [34, 56], [88, 54]],
  [[64, 14], [24, 34], [104, 34], [44, 60], [84, 62]],
  [[16, 18], [48, 36], [80, 18], [112, 36], [64, 62]],
];

export const LAYOUT_COUNT = LAYOUTS.length;

/** Where the five stars are in this round (a different arrangement each time it is replayed). */
export function starSpots(round: number): readonly (readonly [number, number])[] {
  return LAYOUTS[((round % LAYOUTS.length) + LAYOUTS.length) % LAYOUTS.length];
}

export function gardenReducer(state: GardenState, action: GardenAction): GardenState {
  switch (action.type) {
    case "collect": {
      if (state.phase !== "collecting") return state;
      if (!Number.isInteger(action.index) || action.index < 0 || action.index >= STAR_COUNT) return state;
      if (state.collected.includes(action.index)) return state;
      const collected = [...state.collected, action.index];
      return { ...state, collected, phase: collected.length === STAR_COUNT ? "ready" : "collecting" };
    }
    case "give":
      return state.phase === "ready" ? { ...state, phase: "giving" } : state;
    case "given":
      return state.phase === "giving" ? { ...state, phase: "celebrating" } : state;
    case "replay":
      return state.phase === "celebrating" ? gardenStart(state.round + 1) : state;
  }
}

export const isCollected = (state: GardenState, index: number) => state.collected.includes(index);

/** Plain-language status, for the live region and the visible caption. */
export function gardenStatus(state: GardenState): string {
  switch (state.phase) {
    case "collecting":
      return `${state.collected.length} of ${STAR_COUNT} stars collected`;
    case "ready":
      return `All ${STAR_COUNT} stars collected. Give them to Corverde.`;
    case "giving":
      return "Giving the stars to Corverde…";
    case "celebrating":
      return "Corverde is delighted! Thank you for the stars.";
  }
}
