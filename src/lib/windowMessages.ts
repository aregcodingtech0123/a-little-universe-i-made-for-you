/**
 * Window note content is plain data. Presentation lives in `components/ui/window/` and
 * never names an individual message, so copy changes stay here only.
 */

export type WindowMessageId = "rainy-days" | "cant-sleep" | "quiet-moment" | "somewhere-beautiful";

export interface WindowMessage {
  id: WindowMessageId;
  title: string;
  subtitle?: string;
  paragraphs: readonly string[];
  symbol?: string;
}

const placeholder = (topic: string): string[] => [
  `This is placeholder text for “${topic}”. The final note will be written here.`,
  "Lorem ipsum dolor sit amet, consectetur adipiscing elit. Sed do eiusmod tempor incididunt ut labore et dolore magna aliqua.",
  "Ut enim ad minim veniam, quis nostrud exercitation ullamco laboris nisi ut aliquip ex ea commodo consequat.",
];

const message = (id: WindowMessageId, title: string, symbol: string, subtitle?: string): WindowMessage => ({
  id,
  title,
  subtitle: subtitle ?? "Placeholder subtitle",
  paragraphs: placeholder(title),
  symbol,
});

export const WINDOW_MESSAGES: readonly WindowMessage[] = [
  message("rainy-days", "Rainy Days", "☂", "Quiet thoughts about grey skies and ordinary beauty"),
  message("cant-sleep", "When You Can't Sleep", "☾", "A small comfort for late, wakeful hours"),
  message("quiet-moment", "A Quiet Moment", "❋", "A gentle reminder to pause and breathe"),
  message("somewhere-beautiful", "Somewhere Beautiful", "✧", "Places imagined, and ones still to find"),
];

export const findWindowMessage = (id: WindowMessageId): WindowMessage | undefined =>
  WINDOW_MESSAGES.find((m) => m.id === id);