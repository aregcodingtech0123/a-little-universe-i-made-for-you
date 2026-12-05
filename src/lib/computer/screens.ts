/**
 * The computer's screens, as data. Navigation (lib/navigation.ts) only knows which screen is
 * showing; what a screen contains lives in components/ui/computer/.
 */
export type ComputerApp = "garden" | "videos";
export type ComputerScreen = "desktop" | ComputerApp;

export const COMPUTER_GREETING = "A little place, made just for you.";

export interface ComputerAppInfo {
  id: ComputerApp;
  /** Icon caption on the desktop. */
  label: string;
  /** One short line under it. */
  blurb: string;
  /** Title in the window's title bar. */
  title: string;
  /** What "Back" says while this app is open. */
  backLabel: string;
}

export const COMPUTER_APPS: readonly ComputerAppInfo[] = [
  {
    id: "garden",
    label: "Little Star Garden",
    blurb: "Help Corverde gather five stars",
    title: "Corverde's Little Star Garden",
    backLabel: "Back to the desktop",
  },
  {
    id: "videos",
    label: "Video Messages",
    blurb: "A few words, just for you",
    title: "Video Messages",
    backLabel: "Back to the desktop",
  },
];

export const isComputerApp = (value: unknown): value is ComputerApp =>
  COMPUTER_APPS.some((app) => app.id === value);

export const findComputerApp = (id: ComputerApp): ComputerAppInfo => COMPUTER_APPS.find((app) => app.id === id)!;

/** The computer's part of the navigation state. */
export interface ComputerNav {
  /** The camera has arrived and the screen is lit; false while flying in, and once leaving. */
  on: boolean;
  screen: ComputerScreen;
  /** The video open in the player (only on the `videos` screen). */
  video: string | null;
}

export const COMPUTER_AT_REST: ComputerNav = { on: false, screen: "desktop", video: null };
