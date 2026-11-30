import { LETTER } from "@/lib/deskItems";
import styles from "./Reader.module.css";

export function LetterPage() {
  return (
    <article className={`${styles.paper} ${styles.letter}`} tabIndex={0} aria-label="Letter text">
      <h2 className={styles.heading}>{LETTER.heading}</h2>
      {LETTER.paragraphs.map((text, i) => (
        <p key={i}>{text}</p>
      ))}
    </article>
  );
}
