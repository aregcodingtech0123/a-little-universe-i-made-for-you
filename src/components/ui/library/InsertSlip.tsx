import type { RefObject } from "react";
import type { Insert } from "@/lib/library";
import readerStyles from "../desk/Reader.module.css";
import styles from "./Book.module.css";
import { Ornament } from "./Ornaments";

interface InsertSlipProps {
  insert: Insert | undefined;
  open: boolean;
  backRef: RefObject<HTMLButtonElement | null>;
  bookTitle: string;
  onBack: () => void;
}

/**
 * One insert, laid over the page it came from like the notebook's note slips (same
 * paper and motion). Driven entirely by the `Insert` it is given.
 */
export function InsertSlip({ insert, open, backRef, bookTitle, onBack }: InsertSlipProps) {
  return (
    <article
      className={`${readerStyles.paper} ${readerStyles.slip} ${styles.insertSlip}`}
      data-open={open}
      data-kind={insert?.kind}
      aria-hidden={!open}
      inert={!open}
      aria-labelledby="insert-title"
    >
      <button ref={backRef} type="button" className={readerStyles.slipBack} onClick={onBack}>
        <span aria-hidden>←</span> {bookTitle}
      </button>
      {insert && (
        <div className={readerStyles.slipBody} tabIndex={0} aria-label="Text">
          <Ornament
            id={insert.glyph ?? (insert.kind === "flower" ? "flower" : insert.kind === "letter" ? "letter" : "star")}
            className={styles.slipOrnament}
          />
          <h2 id="insert-title" className={readerStyles.slipTitle}>
            {insert.title}
          </h2>
          <hr className={readerStyles.slipRule} />
          {insert.paragraphs.map((text, i) => (
            <p key={i}>{text}</p>
          ))}
        </div>
      )}
    </article>
  );
}
