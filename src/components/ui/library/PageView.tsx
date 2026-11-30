import type { Book, BookPage, InsertId } from "@/lib/library";
import { findInsert } from "@/lib/library";
import styles from "./Book.module.css";
import { InsertTrigger } from "./InsertTrigger";
import { Ornament } from "./Ornaments";
import { Polaroid } from "./Polaroid";

export interface PageViewProps {
  /** Missing for the blank paper after the last page. */
  page: BookPage | undefined;
  book: Book;
  /** 1-based, for the folio in the corner. */
  number: number;
  onOpenInsert: (id: InsertId) => void;
  registerInsert: (id: InsertId, el: HTMLButtonElement | null) => void;
}

const TILTS = [-2.6, 2.2, -1.4];

/** One printed page. Layout follows `page.kind`; every word comes from the book's data. */
export function PageView({ page, book, number, onOpenInsert, registerInsert }: PageViewProps) {
  if (!page) {
    return (
      <div className={styles.content}>
        <div className={styles.blank}>
          <Ornament id="sparkle" className={styles.mark} />
        </div>
      </div>
    );
  }

  const insert = "insert" in page && page.insert ? findInsert(book, page.insert) : undefined;

  return (
    <div className={styles.content} data-kind={page.kind}>
      <span className={styles.folio} aria-hidden>
        {number}
      </span>

      {page.kind === "observation" && (
        <div className={styles.observation}>
          {page.ornament && <Ornament id={page.ornament} className={styles.mark} />}
          {page.heading && <h3 className={styles.eyebrow}>{page.heading}</h3>}
          <hr className={styles.rule} />
          <p className={styles.obsText}>{page.text}</p>
        </div>
      )}

      {page.kind === "memories" && (
        <div className={styles.memories}>
          <div className={styles.polaroids} data-count={page.polaroids.length}>
            {page.polaroids.map((p, i) => (
              <Polaroid key={i} data={p} tilt={TILTS[i % TILTS.length]} />
            ))}
          </div>
          {page.note && <p className={styles.pageNote}>{page.note}</p>}
        </div>
      )}

      {page.kind === "place" && (
        <div className={styles.place}>
          <div className={styles.placeArt}>
            {page.image ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={page.image} alt="" draggable={false} />
            ) : (
              <span className={styles.artPlaceholder}>
                <Ornament id="compass" className={styles.artIcon} />
                Illustration placeholder
              </span>
            )}
            {page.stamp && <span className={styles.stamp}>{page.stamp}</span>}
          </div>
          <h3 className={styles.placeTitle}>{page.title}</h3>
          <p className={styles.placeDesc}>{page.description}</p>
          <div className={styles.why}>
            <span className={styles.whyLabel}>
              <svg viewBox="0 0 24 24" className={styles.pin} aria-hidden focusable="false">
                <path d="M12 21s-6-5.4-6-10a6 6 0 0 1 12 0c0 4.6-6 10-6 10z" />
                <circle cx="12" cy="11" r="2.2" />
              </svg>
              Why this place?
            </span>
            <p>{page.why}</p>
          </div>
        </div>
      )}

      {page.kind === "activity" && (
        <div className={styles.activity}>
          <span className={styles.badge}>
            <Ornament id={page.ornament} className={styles.badgeIcon} />
          </span>
          <h3 className={styles.activityTitle}>{page.title}</h3>
          <p className={styles.activityText}>{page.text}</p>
        </div>
      )}

      {(page.kind === "passage" || page.kind === "finale") && (
        <div className={styles.passage}>
          {page.kind === "passage" && page.ornament && <Ornament id={page.ornament} className={styles.mark} />}
          <p className={styles.passageText}>{page.text}</p>
        </div>
      )}

      {insert && <InsertTrigger insert={insert} onOpen={onOpenInsert} register={registerInsert} />}
    </div>
  );
}
