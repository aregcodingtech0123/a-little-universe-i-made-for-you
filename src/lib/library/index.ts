import { littleMoments } from "./books/littleMoments";
import { littleThings } from "./books/littleThings";
import { placesWeCouldVisit } from "./books/placesWeCouldVisit";
import { someday } from "./books/someday";
import { thingsThatMakeMeSmile } from "./books/thingsThatMakeMeSmile";
import type { Book, BookId, Insert, InsertId } from "./types";

export type { Book, BookId, BookPage, Insert, InsertId, OrnamentId, Polaroid, ThemeId } from "./types";

/** The shelf, left to right. Reorder, add or remove books here. */
export const LIBRARY: readonly Book[] = [littleThings, littleMoments, placesWeCouldVisit, someday, thingsThatMakeMeSmile];

export const findBook = (id: BookId): Book | undefined => LIBRARY.find((b) => b.id === id);

export const findInsert = (book: Book | undefined, id: InsertId): Insert | undefined =>
  book?.inserts?.find((i) => i.id === id);
