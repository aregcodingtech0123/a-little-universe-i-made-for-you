/**
 * Which of the room's own light sources are switched on.
 *
 * Only practical lights are listed: the hemisphere/ambient fill and the moonlight through the
 * window belong to the atmosphere (they keep the room navigable at night), and the dome, music
 * box and computer glow belong to their objects. No light is ever added or removed from the
 * scene by this state: the scene only scales intensities, so no material is recompiled.
 */
export const LIGHT_IDS = ["ceiling", "desk", "floor", "fairy", "candle"] as const;
export type LightId = (typeof LIGHT_IDS)[number];

export type LightState = Readonly<Record<LightId, boolean>>;
/** What the master switch shows: every light on, every light off, or a mix. */
export type MasterState = "on" | "off" | "mixed";

export const LIGHT_LABELS: Record<LightId, string> = {
  ceiling: "Ceiling light",
  desk: "Desk lamp",
  floor: "Floor lamp",
  fairy: "Fairy lights",
  candle: "Candle",
};

/** The room as it was designed: everything lit. */
export const INITIAL_LIGHTS: LightState = {
  ceiling: true,
  desk: true,
  floor: true,
  fairy: true,
  candle: true,
};

export function toggleLight(state: LightState, id: LightId): LightState {
  return { ...state, [id]: !state[id] };
}

export function setLight(state: LightState, id: LightId, on: boolean): LightState {
  return state[id] === on ? state : { ...state, [id]: on };
}

export function setAllLights(on: boolean): LightState {
  return Object.fromEntries(LIGHT_IDS.map((id) => [id, on])) as Record<LightId, boolean>;
}

/** The master reflects the individual lights; it holds no state of its own, so they cannot disagree. */
export function masterState(state: LightState): MasterState {
  const on = LIGHT_IDS.filter((id) => state[id]).length;
  return on === LIGHT_IDS.length ? "on" : on === 0 ? "off" : "mixed";
}

/** Master switch: all on → all off; anything else (off or mixed) → all on. */
export function toggleMaster(state: LightState): LightState {
  return setAllLights(masterState(state) !== "on");
}

/** A tiny external store, so the scene can read it every frame without any React re-render. */
export interface LightingStore {
  get: () => LightState;
  subscribe: (listener: () => void) => () => void;
  toggle: (id: LightId) => void;
  set: (id: LightId, on: boolean) => void;
  toggleMaster: () => void;
  setAll: (on: boolean) => void;
}

export function createLightingStore(initial: LightState = INITIAL_LIGHTS): LightingStore {
  let state = initial;
  const listeners = new Set<() => void>();
  const update = (next: LightState) => {
    if (next === state) return;
    state = next;
    listeners.forEach((l) => l());
  };
  return {
    get: () => state,
    subscribe: (l) => {
      listeners.add(l);
      return () => {
        listeners.delete(l);
      };
    },
    toggle: (id) => update(toggleLight(state, id)),
    set: (id, on) => update(setLight(state, id, on)),
    toggleMaster: () => update(toggleMaster(state)),
    setAll: (on) => update(masterState(state) === (on ? "on" : "off") ? state : setAllLights(on)),
  };
}

/** The room's single lighting state (in memory only: a reload lights the room again). */
export const lightingStore = createLightingStore();
