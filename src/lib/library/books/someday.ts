import type { Book } from "../types";

/** Easy, pressure-free possibilities. Edit, add or remove freely: none of them is a promise. */
export const someday: Book = {
  id: "someday",
  title: "Someday",
  subtitle: "Little things that could be fun, whenever",
  theme: "cream",
  pages: [
    {
      kind: "activity",
      title: "Coffee on a rainy day",
      text: "Somewhere warm, with rain on the window and nowhere else to be for a while.",
      ornament: "umbrella",
    },
    {
      kind: "activity",
      title: "Watching a sunset",
      text: "Finding a good spot, and staying until the sky has finished changing colour.",
      ornament: "sun",
    },
    {
      kind: "activity",
      title: "Exploring an unfamiliar city",
      text: "Wandering without much of a plan, and seeing what turns up around the corner.",
      ornament: "city",
    },
    {
      kind: "activity",
      title: "Playing a board game",
      text: "One that takes too long to explain, played for the fun of it rather than the winning.",
      ornament: "dice",
    },
    {
      kind: "activity",
      title: "Visiting a little bookstore",
      text: "Browsing slowly, and picking something just because the cover looked right.",
      ornament: "book",
    },
    {
      kind: "activity",
      title: "A spontaneous walk",
      text: "No destination: just stepping outside and seeing where the evening goes.",
      ornament: "footsteps",
    },
  ],
};
