/**
 * Corverde's dialogue catalogue. Pure data: copy can change here without touching any
 * animation, behaviour or navigation code. Each line belongs to one topic; the behaviour
 * layer asks for a topic and gets a line not yet said this session (or nothing).
 */

export type DialogueTopic =
  | "greetingFirst"
  | "greetingReturn"
  | "curiosity"
  | "gentle"
  | "playful"
  | "encouragement"
  | "desk"
  | "letter"
  | "bookshelf"
  | "book"
  | "photos"
  | "photo"
  | "drawer"
  | "drawerOpen"
  | "window.snowy"
  | "window.rainy"
  | "window.sunset"
  | "window.starry"
  | "celebration"
  | "closeUp.enter"
  | "closeUp.react"
  | "closeUp.sparkle"
  | "closeUp.spin"
  | "closeUp.somersault"
  | "closeUp.leave";

export interface DialogueLine {
  id: string;
  topic: DialogueTopic;
  text: string;
  /** Meaningful lines hold back spontaneous chatter for longer afterwards. */
  meaningful?: boolean;
}

const line = (topic: DialogueTopic, id: string, text: string, meaningful = false): DialogueLine => ({
  id: `${topic}.${id}`,
  topic,
  text,
  meaningful,
});

export const CORVERDE_LINES: readonly DialogueLine[] = [
  line("greetingFirst", "here", "Oh, you're here!", true),
  line("greetingFirst", "light", "I've been keeping a little light on.", true),
  line("greetingReturn", "there", "There you are!"),
  line("greetingReturn", "sunshine", "Welcome back, little sunshine."),
  line("greetingReturn", "light", "I've been keeping a little light on."),

  line("curiosity", "inside", "I wonder what's inside."),
  line("curiosity", "over", "What's that over there?"),
  line("curiosity", "new", "Oh, something new!"),
  line("curiosity", "found", "I found something interesting."),

  line("gentle", "time", "Take your time."),
  line("gentle", "slow", "It's nice to slow down sometimes."),
  line("gentle", "smile", "I hope something makes you smile today."),
  line("gentle", "moments", "Little moments can mean a lot."),

  line("playful", "see", "Did you see that?"),
  line("playful", "hehe", "Hehe!"),
  line("playful", "almost", "I almost caught it!"),
  line("playful", "oops", "Oops! A little too fast."),

  line("encouragement", "lovely", "You're doing lovely."),
  line("encouragement", "discover", "There's always something beautiful to discover."),
  line("encouragement", "happiness", "I hope today brings you a little happiness."),

  line("desk", "write", "Some things are easier to write down."),
  line("desk", "rush", "Take your time. There's no rush."),
  line("letter", "special", "This one is special.", true),

  line("bookshelf", "place", "Every little story has a place here."),
  line("bookshelf", "inside", "I wonder what's inside."),
  line("book", "adventure", "This feels like a good adventure."),

  line("photos", "matter", "Little moments matter."),
  line("photos", "sunshine", "Some memories feel like sunshine."),
  line("photo", "smile", "I think this one deserves a smile."),

  line("drawer", "what", "Oh! What's this?"),
  line("drawerOpen", "surprise", "A tiny surprise!"),
  line("drawerOpen", "find", "I think someone wanted you to find this.", true),

  line("window.snowy", "cozy", "It's a little colder out there. Stay cozy."),
  line("window.rainy", "sound", "I like the sound of the rain."),
  line("window.sunset", "last", "I wish this moment could last a little longer."),
  line("window.starry", "lights", "So many little lights in one sky."),

  line("celebration", "everything", "You found every little corner.", true),

  // the close-up interaction (visitor tapped Corverde in the room overview)
  line("closeUp.enter", "closer", "Oh! You came closer!"),
  line("closeUp.enter", "hello", "I was hoping you'd say hello."),
  line("closeUp.enter", "again", "Hello again, up close!"),
  line("closeUp.react", "look", "Hehe, look at me!"),
  line("closeUp.react", "again", "I can do that again!"),
  line("closeUp.react", "see", "Did you see that?"),
  line("closeUp.sparkle", "sparkly", "You're making me feel sparkly!"),
  line("closeUp.spin", "spin", "A little spin for you!"),
  line("closeUp.somersault", "tumble", "Oops! A tiny tumble!"),
  line("closeUp.leave", "moment", "See you in a moment!"),
];

/** Starting values; tune during visual QA. All in milliseconds. */
export const DIALOGUE_TIMING = {
  /** How long a bubble stays up. */
  visible: 3600,
  /** Gap before any spontaneous line, picked between these on each wait. */
  spontaneousMin: 45_000,
  spontaneousMax: 90_000,
  /** Extra quiet after a meaningful line. */
  afterMeaningful: 90_000,
  /** Minimum gap between any two lines (contextual reactions included). */
  between: 12_000,
  /** The atmosphere must stay this long before Corverde comments on it. */
  atmosphereSettle: 2500,
  /** Wait after arriving somewhere before a contextual line. */
  arrivalDelay: 900,
  /** Minimum gap between lines while Corverde is close: just over one bubble's lifetime. */
  closeUpGap: 4500,
  /** Quiet time after the last reaction before the close-up ends by itself. */
  closeUpIdleReturn: 18_000,
  /** Pause after a bubble clears before the automatic return carries on. */
  closeUpGrace: 400,
} as const;

/**
 * A line for `topic` that has not been said yet, or null when there is none left: within a
 * session Corverde rather stays quiet than repeats itself.
 */
/** First catalogue line for a greeting topic (stable order for the entrance sequence). */
export function firstGreetingLine(
  topic: "greetingFirst" | "greetingReturn",
  said: ReadonlySet<string>,
): DialogueLine | null {
  for (const l of CORVERDE_LINES) {
    if (l.topic === topic && !said.has(l.id) && !saidText(l, said)) return l;
  }
  return null;
}

export function pickLine(
  topic: DialogueTopic,
  said: ReadonlySet<string>,
  random: () => number = Math.random,
): DialogueLine | null {
  const fresh = CORVERDE_LINES.filter((l) => l.topic === topic && !said.has(l.id) && !saidText(l, said));
  if (fresh.length === 0) return null;
  return fresh[Math.floor(random() * fresh.length)];
}

/** The same sentence lives under two topics in a few places; never say it twice either. */
function saidText(l: DialogueLine, said: ReadonlySet<string>) {
  return CORVERDE_LINES.some((o) => o.id !== l.id && o.text === l.text && said.has(o.id));
}
