"use client";

import { useCallback, useEffect, useLayoutEffect, useReducer, useRef, useState } from "react";
import type { SpotKey } from "@/lib/corverde/anchors";
import { DIALOGUE_TIMING, firstGreetingLine, pickLine, type DialogueTopic } from "@/lib/corverde/dialogue";
import {
  canEngage,
  CLOSE_UP_OFF,
  closeUpReducer,
  isLocked,
  rigCloseUp,
  type CloseUpAction,
  type Mode,
  type Phase,
} from "@/lib/corverde/closeUp";
import { hotspotOf, isReadingPlace, placeFor, type CorverdePlace, type NavSnapshot } from "@/lib/corverde/places";
import {
  acceptTap,
  autoExitDecision,
  busyUntilFor,
  freshReactions,
  IDLE_RETURN_MS,
  nextReaction,
  SETTLE_MS,
  shouldTryLine,
  topicFor,
} from "@/lib/corverde/reactions";
import { freshSlimeReactions, pickSlimeReaction } from "@/lib/corverde/slimeReactions";
import {
  createLink,
  GESTURE_TIME,
  type CorverdeDirective,
  type CorverdeMessage,
  type Cue,
  type Expression,
  type Gesture,
} from "@/lib/corverde/types";
import {
  ENTRANCE_LANDING_WAIT_MS,
  ENTRANCE_REDUCED_REVEAL_MS,
  entranceSchedule,
  initialIntroSpot,
  INTRO_ENTRANCE_KEY,
  readEntranceSeen,
  shouldRunEntrance,
  type IntroPhase,
} from "@/lib/corverde/introEntrance";
import type { HotspotId } from "@/lib/hotspots";
import type { WindowAtmosphereId } from "@/lib/windowAtmospheres";

export interface CorverdeSettings {
  /** Corverde is in the room at all. */
  visible: boolean;
  /** Corverde may show its occasional speech bubbles. */
  talk: boolean;
}

/** The corners of the room that count as "explored" for the one small celebration. */
type Corner = HotspotId;
const CORNERS: readonly Corner[] = ["desk", "bookshelf", "photos", "drawer", "window"];

const SPONTANEOUS_TOPICS: readonly DialogueTopic[] = ["gentle", "curiosity", "encouragement"];
/** No input for this long and Corverde dozes off (wakes on the next input). */
const SLEEP_AFTER = 75_000;
/** Taps faster than this are ignored, so mashing never stacks animations. */
const POKE_GAP = 900;

const BASE_EXPRESSION: Record<CorverdePlace, Expression> = {
  home: "happy",
  desk: "curious",
  "desk.letter": "thoughtful",
  "desk.notebook": "thoughtful",
  bookshelf: "curious",
  "bookshelf.book": "curious",
  photos: "happy",
  "photos.held": "happy",
  window: "thoughtful",
  "window.note": "thoughtful",
  drawer: "curious",
  "drawer.open": "curious",
  "drawer.envelope": "surprised",
  "drawer.note": "shy",
  computer: "curious",
  "computer.screen": "happy",
};

const WINDOW_EXPRESSION: Record<WindowAtmosphereId, Expression> = {
  snowy: "happy",
  rainy: "thoughtful",
  sunset: "happy",
  starry: "curious",
};

/** The first glance at a new atmosphere. */
const WINDOW_REACTION: Record<WindowAtmosphereId, Expression> = {
  snowy: "happy",
  rainy: "thoughtful",
  sunset: "happy",
  starry: "surprised",
};

const WARMTH: Record<WindowAtmosphereId, number> = { snowy: 0.55, rainy: 0, sunset: 1, starry: 0.15 };

// ---------- tiny, failure-proof storage (private windows may throw) ----------
const store = (kind: "local" | "session") => ({
  get(key: string): string | null {
    try {
      return (kind === "local" ? localStorage : sessionStorage).getItem(key);
    } catch {
      return null;
    }
  },
  set(key: string, value: string) {
    try {
      (kind === "local" ? localStorage : sessionStorage).setItem(key, value);
    } catch {
      /* not essential */
    }
  },
});
const local = store("local");
const session = store("session");
const readSet = (key: string) => {
  try {
    const v = JSON.parse(session.get(key) ?? "[]");
    return new Set<string>(Array.isArray(v) ? v.filter((x) => typeof x === "string") : []);
  } catch {
    return new Set<string>();
  }
};
const writeSet = (key: string, set: Set<string>) => session.set(key, JSON.stringify([...set]));

const KEYS = {
  settings: "corverde.settings",
  visits: "corverde.visits",
  greeted: "corverde.greeted",
  entrance: INTRO_ENTRANCE_KEY,
  said: "corverde.said",
  found: "corverde.found",
} as const;

const markEntranceDone = () => session.set(KEYS.entrance, "1");

const between = (a: number, b: number) => a + Math.random() * (b - a);

interface Options {
  nav: NavSnapshot;
  reducedMotion: boolean;
}

/**
 * Corverde's behaviour: where it is, how it feels, what it does and (occasionally) says.
 * It only observes the room's navigation state, never changes it.
 *
 * Priorities, highest first; each suppresses everything below it:
 *   1. a page is open (reading)      → still, silent, beside the page
 *   2. the camera is moving          → flies along, silent
 *   3. the visitor pokes Corverde    → a small reaction
 *   4. contextual reactions          → arrivals, discoveries, the window's atmosphere
 *   5. spontaneous idle behaviour    → rare lines here, small idle variations in the animator
 */
export function useCorverde({ nav, reducedMotion }: Options) {
  const place = placeFor(nav);
  const reading = isReadingPlace(place);
  const { moving, selected } = nav;
  const atmosphere = selected === "window" ? nav.window.atmosphere : null;

  const [link] = useState(createLink);
  const [settings, setSettingsState] = useState<CorverdeSettings>({ visible: true, talk: true });
  const [loaded, setLoaded] = useState(false);
  /** Unseen at its home spot until the once-per-session entrance; otherwise normal placement. */
  const [intro, setIntro] = useState<SpotKey | null>(() =>
    typeof window === "undefined"
      ? null
      : initialIntroSpot(sessionStorage.getItem(KEYS.entrance) === "1"),
  );
  /** First-visit choreography phase; `null` when idle or before the sequence starts. */
  const [introPhase, setIntroPhase] = useState<IntroPhase | null>(null);
  const [transient, setTransient] = useState<Expression | null>(null);
  const [sleepy, setSleepy] = useState(false);
  const [cue, setCue] = useState<Cue | null>(null);
  const [message, setMessage] = useState<CorverdeMessage | null>(null);
  // The close-up interaction: separate from navigation, which it only ever reads.
  const [closeUp, dispatchCloseUp] = useReducer(closeUpReducer, CLOSE_UP_OFF);
  /** Spot locked when close-up starts so the camera targets where Corverde actually is. */
  const [closeUpAnchor, setCloseUpAnchor] = useState<SpotKey | null>(null);
  const [announcement, setAnnouncement] = useState("");
  const flying = closeUp.phase === "entering" || closeUp.phase === "leaving";

  const introLock = introPhase !== null && introPhase !== "idle";
  const calm = settings.visible && !reading && !moving && intro === null && !introLock && !flying;

  const mem = useRef({
    said: new Set<string>(),
    found: new Set<string>(),
    visited: new Set<HotspotId>(),
    lastSaidAt: -Infinity,
    nextSpontaneousAt: Infinity,
    lastPokeAt: -Infinity,
    lastInputAt: 0,
    lastGesture: null as Gesture | null,
    slimeReaction: freshSlimeReactions(),
    pokeBusyUntil: 0,
    pokes: 0,
    cueSeq: 0,
    msgSeq: 0,
    transientToken: 0,
    introStarted: false,
    introAborted: false,
    /** Greeting phase started; return-to-wall waits for the intro dialogue bubble to clear. */
    introGreetingAwaitingDismiss: false,
    celebration: "none" as "none" | "pending" | "done",
    // close-up session
    reaction: freshReactions(),
    busyUntil: 0,
    buffered: false,
    exitPending: false,
    goodbyeShown: false,
    idleTimer: undefined as ReturnType<typeof setTimeout> | undefined,
    bufferTimer: undefined as ReturnType<typeof setTimeout> | undefined,
    graceTimer: undefined as ReturnType<typeof setTimeout> | undefined,
    timers: new Set<ReturnType<typeof setTimeout>>(),
  });

  // What timers and callbacks see "now", without re-subscribing to every change.
  const live = useRef({ settings, reading, moving, selected, place, message, sleepy, calm, atmosphere, closeUp, intro, introPhase, reducedMotion });
  useLayoutEffect(() => {
    live.current = { settings, reading, moving, selected, place, message, sleepy, calm, atmosphere, closeUp, intro, introPhase, reducedMotion };
    link.speechActive = message !== null;
  });

  /** A timer that only unmounting cancels; callers re-check `live` when it fires. */
  const later = useCallback((fn: () => void, ms: number) => {
    const timers = mem.current.timers;
    const id = setTimeout(() => {
      timers.delete(id);
      fn();
    }, ms);
    timers.add(id);
  }, []);
  useEffect(() => {
    const timers = mem.current.timers;
    return () => {
      for (const id of timers) clearTimeout(id);
      timers.clear();
    };
  }, []);

  // ---------- settings and session memory ----------
  useEffect(() => {
    const m = mem.current;
    m.said = readSet(KEYS.said);
    m.found = readSet(KEYS.found);
    m.lastInputAt = performance.now();
    if (CORNERS.every((c) => m.found.has(c))) m.celebration = "done";
    try {
      const saved = JSON.parse(local.get(KEYS.settings) ?? "null");
      if (saved && typeof saved === "object") {
        const visible = saved.visible !== false;
        setSettingsState({ visible, talk: saved.talk !== false });
        if (!visible) {
          markEntranceDone();
          setIntro(null);
        }
      }
    } catch {
      /* defaults */
    }
    if (readEntranceSeen(session.get.bind(session))) setIntro(null);
    setLoaded(true);
  }, []);

  const setSettings = useCallback((update: Partial<CorverdeSettings>) => {
    setSettingsState((s) => {
      const next = { ...s, ...update };
      local.set(KEYS.settings, JSON.stringify(next));
      return next;
    });
  }, []);

  // ---------- primitives ----------
  const play = useCallback((gesture: Gesture) => {
    setCue({ gesture, seq: ++mem.current.cueSeq });
  }, []);

  const react = useCallback(
    (expression: Expression, ms: number) => {
      const token = ++mem.current.transientToken;
      setTransient(expression);
      later(() => {
        if (mem.current.transientToken === token) setTransient(null);
      }, ms);
    },
    [later],
  );

  type SayKind = "greeting" | "contextual" | "interaction" | "spontaneous" | "closeUp";
  const say = useCallback((topic: DialogueTopic, kind: SayKind) => {
    const m = mem.current;
    const l = live.current;
    if (!l.settings.talk || !l.settings.visible || l.reading || l.moving) return false;
    if (kind === "closeUp") {
      // only once the camera is there (and never on the way in or out); a new line may replace the last
      if (l.closeUp.phase !== "active") return false;
    } else if (l.message || l.closeUp.phase !== "off") {
      return false;
    }
    const now = performance.now();
    const gap = kind === "closeUp" ? DIALOGUE_TIMING.closeUpGap : DIALOGUE_TIMING.between;
    if (kind !== "greeting" && now - m.lastSaidAt < gap) return false;
    if (kind === "spontaneous" && now < m.nextSpontaneousAt) return false;
    const line = pickLine(topic, m.said);
    if (!line) return false;
    m.said.add(line.id);
    writeSet(KEYS.said, m.said);
    m.lastSaidAt = now;
    m.nextSpontaneousAt =
      now +
      between(DIALOGUE_TIMING.spontaneousMin, DIALOGUE_TIMING.spontaneousMax) +
      (line.meaningful ? DIALOGUE_TIMING.afterMeaningful : 0);
    setMessage({ id: line.id, text: line.text, seq: ++m.msgSeq });
    return true;
  }, []);

  /** Say something about `topic` shortly, if Corverde is still where it was asked from. */
  const sayLater = useCallback(
    (topic: DialogueTopic, ms: number, at: CorverdePlace) => {
      later(() => {
        if (live.current.place === at) say(topic, "contextual");
      }, ms);
    },
    [later, say],
  );

  const discover = useCallback((corner: Corner) => {
    const m = mem.current;
    if (m.found.has(corner)) return;
    m.found.add(corner);
    writeSet(KEYS.found, m.found);
    if (m.celebration === "none" && CORNERS.every((c) => m.found.has(c))) m.celebration = "pending";
  }, []);

  const dismiss = useCallback(() => setMessage(null), []);

  // ---------- messages: one at a time, never during reading or a camera move ----------
  useEffect(() => {
    if (!message) return;
    const t = setTimeout(() => setMessage(null), DIALOGUE_TIMING.visible);
    return () => clearTimeout(t);
  }, [message]);

  // Escape puts away a bubble that is up (it never competes with Back: a bubble is only ever
  // shown in the overview, and Escape there has nothing else to do).
  useEffect(() => {
    if (!message) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && live.current.selected === null && live.current.closeUp.phase === "off") setMessage(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [message]);

  useEffect(() => {
    if (reading || moving || flying || !settings.talk || !settings.visible) setMessage(null);
  }, [reading, moving, flying, settings.talk, settings.visible]);

  /** After the intro greeting bubble clears, continue nudge → home (dialogue lifecycle drives heart eyes). */
  useEffect(() => {
    const m = mem.current;
    if (introPhase !== "greeting" || message !== null || !m.introGreetingAwaitingDismiss) return;
    m.introGreetingAwaitingDismiss = false;

    const sched = entranceSchedule(reducedMotion);
    const guard = () => !m.introAborted && live.current.selected === null;
    const step = (ms: number, fn: () => void) => later(() => guard() && fn(), ms);

    setIntroPhase("returning");
    setIntro("intro.nudge");
    step(sched.nudgeHoldMs, () => {
      setIntro("home");
      let waited = 0;
      const poll = () => {
        if (!guard()) return;
        if (link.flightIdle || waited >= sched.returnWaitMs) {
          setIntro(null);
          setIntroPhase(null);
          return;
        }
        waited += 100;
        step(100, poll);
      };
      poll();
    });
  }, [introPhase, message, reducedMotion, link, later]);

  // ---------- first visit: emerge, approach, greet, nudge, return ----------
  useEffect(() => {
    const m = mem.current;
    if (readEntranceSeen(session.get.bind(session))) {
      if (intro !== null && !m.introStarted) setIntro(null);
      return;
    }
    if (!shouldRunEntrance({ entranceSeen: false, loaded, moving, selected, introStarted: m.introStarted })) return;

    m.introStarted = true;
    markEntranceDone();

    const firstInSession = session.get(KEYS.greeted) === null;
    session.set(KEYS.greeted, "1");
    const visits = Number(local.get(KEYS.visits) ?? "0") || 0;
    if (firstInSession) local.set(KEYS.visits, String(visits + 1));
    const greetingTopic: "greetingFirst" | "greetingReturn" = visits === 0 ? "greetingFirst" : "greetingReturn";
    m.nextSpontaneousAt = performance.now() + 60_000;

    if (!settings.visible) {
      setIntro(null);
      return;
    }

    const sched = entranceSchedule(reducedMotion);
    const guard = () => !m.introAborted && live.current.selected === null && live.current.settings.visible;
    const step = (ms: number, fn: () => void) => later(() => guard() && fn(), ms);
    const waitUntil = (test: () => boolean, onDone: () => void, cap = ENTRANCE_LANDING_WAIT_MS) => {
      let waited = 0;
      const poll = () => {
        if (!guard()) return;
        if (test() || waited >= cap) {
          onDone();
          return;
        }
        waited += 100;
        step(100, poll);
      };
      poll();
    };

    const lockPokes = (ms: number) => {
      m.pokeBusyUntil = Math.max(m.pokeBusyUntil, performance.now() + ms);
    };

    const sayIntroLine = (): boolean => {
      if (!live.current.settings.talk) return false;
      const line = firstGreetingLine(greetingTopic, m.said);
      if (!line) return false;
      m.said.add(line.id);
      writeSet(KEYS.said, m.said);
      m.lastSaidAt = performance.now();
      setMessage({ id: line.id, text: line.text, seq: ++m.msgSeq });
      return true;
    };

    const continueAfterGreeting = () => {
      const schedLocal = entranceSchedule(reducedMotion);
      setIntroPhase("returning");
      setIntro("intro.nudge");
      step(schedLocal.nudgeHoldMs, () => {
        setIntro("home");
        let waited = 0;
        const poll = () => {
          if (!guard()) return;
          if (link.flightIdle || waited >= schedLocal.returnWaitMs) {
            setIntro(null);
            setIntroPhase(null);
            return;
          }
          waited += 100;
          step(100, poll);
        };
        poll();
      });
    };

  // hidden → emerging → approaching → greeting → returning → idle
    setIntroPhase("hidden");
    lockPokes(
      sched.anticipationMs +
        sched.approachWaitMs +
        sched.returnWaitMs +
        DIALOGUE_TIMING.visible +
        sched.nudgeHoldMs +
        8000,
    );

    step(sched.anticipationMs, () => {
      setIntroPhase("emerging");
      setIntro("intro.recess");
      if (!reducedMotion) {
        play("popIn");
        react("surprised", 700);
      }
      let emergeVisibleFor = 0;
      waitUntil(
        () => {
          if (reducedMotion) {
            if (link.reachable) emergeVisibleFor += 100;
            return emergeVisibleFor >= ENTRANCE_REDUCED_REVEAL_MS;
          }
          return link.popLanded;
        },
        () => {
          setIntroPhase("approaching");
          setIntro("intro.greet");
          waitUntil(() => link.flightIdle, () => {
            setIntroPhase("greeting");
            const spoke = sayIntroLine();
            play("heartEyes");
            react("happy", DIALOGUE_TIMING.visible + 400);
            if (spoke) {
              m.introGreetingAwaitingDismiss = true;
            } else {
              step(GESTURE_TIME.heartEyes * 1000, continueAfterGreeting);
            }
          }, sched.approachWaitMs);
        },
      );
    });
  }, [loaded, moving, selected, reducedMotion, settings.visible, intro, link, later, play, react]);

  useEffect(() => {
    if (selected !== null && (intro !== null || introPhase !== null)) {
      mem.current.introAborted = true;
      mem.current.introGreetingAwaitingDismiss = false;
      markEntranceDone();
      setIntro(null);
      setIntroPhase(null);
    }
  }, [selected, intro, introPhase]);

  /** If choreography stalls on the hidden spot after it has started, release to normal behaviour. */
  useEffect(() => {
    if (!loaded || moving || selected !== null || intro !== "intro.hide" || !mem.current.introStarted) return;
    const t = setTimeout(() => {
      const l = live.current;
      if (l.intro !== "intro.hide" || l.moving || l.selected !== null) return;
      setIntro(null);
    }, 6000);
    return () => clearTimeout(t);
  }, [loaded, moving, selected, intro]);

  // ---------- arrivals ----------
  const wasMoving = useRef(moving);
  useEffect(() => {
    const was = wasMoving.current;
    wasMoving.current = moving;
    if (!was || moving || selected === null) return;
    const m = mem.current;
    const first = !m.visited.has(selected);
    m.visited.add(selected);
    if (selected === "window") discover("window");
    if (selected === "photos" && first) {
      react("happy", 2600);
      play("hop");
    }
    const topic: Partial<Record<HotspotId, DialogueTopic>> = { desk: "desk", bookshelf: "bookshelf", photos: "photos" };
    const t = topic[selected];
    if (t && Math.random() < (first ? 0.8 : 0.25)) sayLater(t, DIALOGUE_TIMING.arrivalDelay, live.current.place);
  }, [moving, selected, discover, react, play, sayLater]);

  // ---------- opening and putting things away ----------
  const prevPlace = useRef<CorverdePlace>(place);
  useEffect(() => {
    const from = prevPlace.current;
    prevPlace.current = place;
    if (from === place) return;
    const m = mem.current;
    const once = (key: string) => {
      if (m.found.has(key)) return false;
      m.found.add(key);
      writeSet(KEYS.found, m.found);
      return true;
    };

    // Opening something: a brief first-time reaction (it is quiet while reading anyway).
    switch (place) {
      case "desk.letter":
        discover("desk");
        if (once("first.letter")) {
          react("surprised", 1500);
          play("hop");
        }
        break;
      case "desk.notebook":
        discover("desk");
        if (once("first.notebook")) react("curious", 1500);
        break;
      case "bookshelf.book":
        discover("bookshelf");
        if (once("first.book")) {
          react("curious", 1800);
          play("bounce");
        }
        break;
      case "photos.held":
        discover("photos");
        if (once("first.photo")) react("happy", 1800);
        break;
      case "drawer.open":
        discover("drawer");
        if (from === "drawer" && once("first.drawer")) {
          play("excitedSpin");
          react("surprised", 1400);
          sayLater("drawer", 700, "drawer.open");
        }
        break;
      case "drawer.note":
        m.found.add("read.drawerNote");
        break;
    }

    // Putting something away: a reflective word, the first time only, never before the
    // visitor has seen what was inside.
    if (isReadingPlace(from) && !isReadingPlace(place)) {
      const after: Partial<Record<CorverdePlace, DialogueTopic>> = {
        "desk.letter": "letter",
        "bookshelf.book": "book",
        "photos.held": "photo",
      };
      const t = from === "drawer.envelope" && m.found.has("read.drawerNote") ? "drawerOpen" : after[from];
      if (t && once(`after.${from}`)) sayLater(t, 900, place);
    }
  }, [place, discover, react, play, sayLater]);

  // ---------- the window's atmospheres ----------
  useEffect(() => {
    if (!atmosphere || moving) return;
    const m = mem.current;
    const key = `atmosphere.${atmosphere}`;
    if (!m.found.has(key)) {
      m.found.add(key);
      writeSet(KEYS.found, m.found);
      react(WINDOW_REACTION[atmosphere], 1800);
    }
    // Only once the visitor has stayed with a sky for a moment; flicking through says nothing.
    const t = setTimeout(() => {
      if (live.current.place === "window" && live.current.atmosphere === atmosphere) say(`window.${atmosphere}`, "contextual");
    }, DIALOGUE_TIMING.atmosphereSettle);
    return () => clearTimeout(t);
  }, [atmosphere, moving, react, say]);

  // ---------- the one small celebration ----------
  useEffect(() => {
    const m = mem.current;
    if (!calm || m.celebration !== "pending") return;
    const t = setTimeout(() => {
      if (!live.current.calm || m.celebration !== "pending") return;
      m.celebration = "done";
      play("celebrate");
      react("happy", 3000);
      later(() => say("celebration", "contextual"), 1400);
    }, 1200);
    return () => clearTimeout(t);
  }, [calm, place, play, react, later, say]);

  // ---------- idle: dozing off, waking up, the rare spontaneous line ----------
  useEffect(() => {
    const m = mem.current;
    const onInput = () => {
      m.lastInputAt = performance.now();
      if (live.current.sleepy) {
        setSleepy(false);
        play("stretch");
      }
    };
    const opts = { passive: true } as const;
    window.addEventListener("pointerdown", onInput, opts);
    window.addEventListener("pointermove", onInput, opts);
    window.addEventListener("keydown", onInput, opts);
    window.addEventListener("wheel", onInput, opts);
    const tick = setInterval(() => {
      const l = live.current;
      const now = performance.now();
      // no dozing off or spontaneous chatter while the visitor is playing with Corverde
      if (!l.calm || l.closeUp.phase !== "off") return;
      if (!l.sleepy && now - m.lastInputAt > SLEEP_AFTER) {
        setSleepy(true);
        return;
      }
      if (l.sleepy || l.message || now < m.nextSpontaneousAt) return;
      // Not every opportunity is taken.
      if (Math.random() < 0.5) {
        const topic = SPONTANEOUS_TOPICS[Math.floor(Math.random() * SPONTANEOUS_TOPICS.length)];
        if (say(topic, "spontaneous")) return;
      }
      m.nextSpontaneousAt = now + between(15_000, 30_000);
    }, 5000);
    return () => {
      window.removeEventListener("pointerdown", onInput);
      window.removeEventListener("pointermove", onInput);
      window.removeEventListener("keydown", onInput);
      window.removeEventListener("wheel", onInput);
      clearInterval(tick);
    };
  }, [play, say]);

  // Navigating somewhere is input too.
  useEffect(() => {
    mem.current.lastInputAt = performance.now();
  }, [place]);

  // ---------- direct interaction ----------
  const poke = useCallback(() => {
    const m = mem.current;
    const l = live.current;
    const now = performance.now();
    m.lastInputAt = now;
    if (l.message) {
      setMessage(null);
      return;
    }
    if (l.reading || now - m.lastPokeAt < POKE_GAP || now < m.pokeBusyUntil) return;
    m.lastPokeAt = now;
    m.pokes += 1;
    if (l.sleepy) {
      setSleepy(false);
      play("stretch");
      return;
    }
    const pick = pickSlimeReaction(m.slimeReaction, reducedMotion);
    m.slimeReaction = pick.state;
    const gesture = pick.gesture;
    m.lastGesture = gesture;
    m.pokeBusyUntil = now + GESTURE_TIME[gesture] * 1000 + SETTLE_MS;
    play(gesture);
    react(gesture === "curiousLook" ? "curious" : gesture === "heartEyes" ? "happy" : "happy", 1700);
    // Now and then (never on every tap) a playful word.
    if (m.pokes >= 3 && Math.random() < 0.3) later(() => say("playful", "interaction"), 750);
  }, [reducedMotion, play, react, later, say]);

  // ---------- the close-up interaction ----------
  /** Apply a close-up action now; `live` is updated at once so the code that follows sees it. */
  const go = useCallback((action: CloseUpAction) => {
    const next = closeUpReducer(live.current.closeUp, action);
    if (next === live.current.closeUp) return false;
    live.current.closeUp = next;
    dispatchCloseUp(action);
    return true;
  }, []);

  const announce = useCallback(
    (text: string) => {
      setAnnouncement(text);
      later(() => setAnnouncement((a) => (a === text ? "" : a)), 6000);
    },
    [later],
  );

  /** Clears every pending close-up timer and any pending automatic exit. */
  const stopTimers = useCallback(() => {
    const m = mem.current;
    clearTimeout(m.idleTimer);
    clearTimeout(m.bufferTimer);
    clearTimeout(m.graceTimer);
    m.idleTimer = m.bufferTimer = m.graceTimer = undefined;
    m.buffered = false;
    m.exitPending = false;
    m.goodbyeShown = false;
  }, []);
  useEffect(() => stopTimers, [stopTimers]);

  // The automatic return, in order: never cut a bubble short, say goodbye once (travel, speech
  // on), wait for it to finish, then go. A reaction cancels it (see `armIdle`).
  const autoExitStep = useRef<() => void>(() => {});
  useLayoutEffect(() => {
    autoExitStep.current = () => {
      const m = mem.current;
      const l = live.current;
      if (l.closeUp.phase !== "active") return;
      const decision = autoExitDecision({
        mode: l.closeUp.mode,
        bubbleVisible: l.message !== null,
        talk: l.settings.talk && l.settings.visible,
        goodbyeAvailable: pickLine("closeUp.leave", m.said) !== null,
        goodbyeShown: m.goodbyeShown,
      });
      if (decision === "wait") {
        m.exitPending = true;
        return;
      }
      if (decision === "sayGoodbye") {
        m.exitPending = true;
        if (say("closeUp.leave", "closeUp")) {
          m.goodbyeShown = true;
          return;
        }
      }
      m.exitPending = false;
      go({ type: "leave" });
    };
  });

  // Once a bubble has cleared, a pending automatic exit carries on after a short pause.
  useEffect(() => {
    const m = mem.current;
    if (message !== null || !m.exitPending) return;
    m.graceTimer = setTimeout(() => autoExitStep.current(), DIALOGUE_TIMING.closeUpGrace);
    return () => clearTimeout(m.graceTimer);
  }, [message]);

  /** (Re)start the quiet-time countdown. Any reaction cancels a pending automatic exit. */
  const armIdle = useCallback(() => {
    const m = mem.current;
    clearTimeout(m.idleTimer);
    clearTimeout(m.graceTimer);
    m.exitPending = false;
    m.goodbyeShown = false;
    m.idleTimer = setTimeout(() => autoExitStep.current(), IDLE_RETURN_MS);
  }, []);

  /** One reaction to a tap: a gesture, a face, now and then a line. */
  const runReaction = useCallback(() => {
    const m = mem.current;
    const l = live.current;
    if (l.closeUp.phase !== "active") return;
    const now = performance.now();
    const mode = l.closeUp.mode;
    const r = nextReaction(m.reaction, mode);
    m.reaction = r.state;
    m.busyUntil = busyUntilFor(now, r.gesture);
    m.buffered = false;
    m.lastInputAt = now;
    play(r.gesture);
    react(r.expression, 1700);
    armIdle();
    if (mode === "still" && r.state.count === 1) {
      if (say("closeUp.enter", "closeUp")) m.reaction = { ...m.reaction, tapsSinceLine: 0 };
    } else if (shouldTryLine(r, mode, r.state.tapsSinceLine)) {
      if (say(topicFor(r.gesture), "closeUp")) m.reaction = { ...m.reaction, tapsSinceLine: 0 };
    }
  }, [play, react, say, armIdle]);

  /** A tap while the interaction is running: react now, keep one tap for the end, or ignore it. */
  const tapActive = useCallback(() => {
    const m = mem.current;
    const now = performance.now();
    m.lastInputAt = now;
    const decision = acceptTap({ now, busyUntil: m.busyUntil, phase: live.current.closeUp.phase, buffered: m.buffered });
    if (decision === "run") {
      runReaction();
    } else if (decision === "buffer") {
      m.buffered = true;
      m.bufferTimer = setTimeout(() => {
        mem.current.buffered = false;
        runReaction();
      }, Math.max(0, m.busyUntil - now));
    }
  }, [runReaction]);

  const begin = useCallback(
    (mode: Mode) => {
      const m = mem.current;
      m.lastInputAt = performance.now();
      stopTimers();
      m.reaction = freshReactions();
      if (!go({ type: "enter", mode })) return;
      setCloseUpAnchor((live.current.intro ?? live.current.place) as SpotKey);
      setMessage(null);
      setSleepy(false);
      if (mode === "travel") {
        // a startled "Oh!" while the camera comes closer; it speaks once the camera has arrived
        react("surprised", 900);
        play("hop");
        m.busyUntil = busyUntilFor(performance.now(), "hop");
        announce("Corverde is close. Press Escape or the Back button to return.");
      } else {
        // reduced motion: no camera, Corverde answers where it is
        runReaction();
      }
    },
    [go, stopTimers, react, play, announce, runReaction],
  );

  /** The tap handler: focus Corverde from anywhere at rest, or react once already in close-up. */
  const activate = useCallback(() => {
    const l = live.current;
    const mode = canEngage({
      selected: l.selected,
      moving: l.moving,
      reading: l.reading,
      introActive: l.intro !== null || (l.introPhase !== null && l.introPhase !== "idle"),
      visible: l.settings.visible,
      reducedMotion: l.reducedMotion,
      phase: l.closeUp.phase,
    });
    if (mode) begin(mode);
    else if (l.closeUp.phase === "active") tapActive();
    else if (l.closeUp.phase === "off") poke();
  }, [begin, tapActive, poke]);

  /**
   * Back and Esc: end the session at once and in silence. Returns whether there was one, so the
   * caller knows the key was used up. Outside a session it returns false and navigation proceeds
   * exactly as it always has.
   */
  const leaveCloseUp = useCallback((): boolean => {
    const { phase, mode } = live.current.closeUp;
    if (phase === "off") return false;
    if (phase === "leaving") return true;
    // the Back button is about to disappear: focus goes to Corverde first so nothing else claims it
    if (mode === "travel") link.button?.focus({ preventScroll: true });
    go({ type: "leave" });
    return true;
  }, [go, link]);

  /** The camera reported a finished move. The reducer ignores reports that do not apply. */
  const onCloseUpSettle = useCallback(
    (atCorverde: boolean) => {
      go({ type: atCorverde ? "arrived" : "left" });
    },
    [go],
  );

  // Phase changes: arriving, leaving, and the quiet that follows.
  useEffect(() => {
    if (closeUp.phase === "off") setCloseUpAnchor(null);
  }, [closeUp.phase]);

  const prevPhase = useRef<Phase>("off");
  useEffect(() => {
    const before = prevPhase.current;
    prevPhase.current = closeUp.phase;
    if (before === closeUp.phase) return;
    const m = mem.current;
    if (closeUp.phase === "active" && before === "entering") {
      play("wave");
      react("happy", 2200);
      m.busyUntil = busyUntilFor(performance.now(), "wave");
      armIdle();
      later(() => {
        if (live.current.closeUp.phase === "active" && say("closeUp.enter", "closeUp")) {
          m.reaction = { ...m.reaction, tapsSinceLine: 0 };
        }
      }, 450);
    }
    if (closeUp.phase === "leaving" || closeUp.phase === "off") {
      stopTimers();
      if (closeUp.phase === "off") m.nextSpontaneousAt = Math.max(m.nextSpontaneousAt, performance.now() + 45_000);
    }
    if (closeUp.phase === "off" && before === "leaving") {
      announce("Back in the room.");
      // if focus was lost along the way, bring it home to Corverde
      if (document.activeElement === document.body) link.button?.focus({ preventScroll: true });
    }
  }, [closeUp.phase, play, react, armIdle, later, say, stopTimers, announce, link]);

  // Navigation wins: a new hotspot selection ends the close-up; staying on the same focus does not.
  const prevSelectedForCloseUp = useRef<HotspotId | null>(selected);
  useEffect(() => {
    const prev = prevSelectedForCloseUp.current;
    prevSelectedForCloseUp.current = selected;
    if (prev === selected) return;
    if (closeUp.phase === "off") return;
    go({ type: "abort" });
  }, [selected, closeUp.phase, go]);
  // Hiding Corverde ends the session (a travel session flies the camera home first).
  useEffect(() => {
    if (!settings.visible) go({ type: "leave" });
  }, [settings.visible, go]);
  // Reduced motion switched on mid-flight: come back (the camera rig cuts, as it always does).
  useEffect(() => {
    if (reducedMotion && closeUp.mode === "travel") go({ type: "leave" });
  }, [reducedMotion, closeUp.mode, go]);

  const engageable =
    canEngage({
      selected,
      moving,
      reading,
      introActive: intro !== null || (introPhase !== null && introPhase !== "idle"),
      visible: settings.visible,
      reducedMotion,
      phase: closeUp.phase,
    }) !== null;
  const label =
    closeUp.phase !== "off"
      ? "Corverde. Play"
      : engageable
        ? "Corverde, the little green heart. Come a little closer"
        : "Corverde, the little green heart. Say hello";

  const base =
    place === "window" && atmosphere ? WINDOW_EXPRESSION[atmosphere] : BASE_EXPRESSION[place];
  const directive: CorverdeDirective = {
    spot: intro ?? place,
    expression: sleepy && calm ? "sleepy" : (transient ?? base),
    cue,
    calm: calm && !sleepy,
    reading,
    atmosphere: hotspotOf(place) === "window" ? atmosphere : null,
    warmth: atmosphere ? WARMTH[atmosphere] : 0.2,
    closeUp: rigCloseUp(closeUp, selected),
    introLock,
    holdIntroHeartEyes: introPhase === "greeting" && message !== null,
  };

  return {
    link,
    settings,
    setSettings,
    /** Settings are read from storage after mount; nothing renders before. */
    loaded,
    directive,
    message: settings.talk && settings.visible ? message : null,
    dismiss,
    /** A tap, click, Enter or Space on Corverde. */
    activate,
    /** Back / Esc. True when it ended a close-up session (and so should not also navigate). */
    leaveCloseUp,
    onCloseUpSettle,
    /** The camera is at, or flying to, Corverde. */
    rigCloseUp: rigCloseUp(closeUp, selected),
    /** Contextual spot used to frame the close-up (locked at enter). */
    closeUpFocusSpot: rigCloseUp(closeUp, selected)
      ? (closeUpAnchor ?? ((intro ?? place) as SpotKey))
      : null,
    /** Hotspots and chips are inert while the camera is in or returning from a close-up. */
    locked: isLocked(closeUp),
    phase: closeUp.phase,
    announcement,
    label,
  };
}

export type CorverdeController = ReturnType<typeof useCorverde>;
