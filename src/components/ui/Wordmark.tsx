import styles from "./Wordmark.module.css";

type Props = { dot?: string; size?: number; mark?: boolean; className?: string };

/** "aroma." with the dot in the house Pollen, or in a perfume's accent colour. `mark` gives the short "a." */
export function Wordmark({ dot, size, mark, className }: Props) {
  return (
    <span className={[styles.word, className].filter(Boolean).join(" ")} style={size ? { fontSize: size } : undefined}>
      {mark ? "a" : "aroma"}
      <span className={styles.dot} style={dot ? { color: dot } : undefined} aria-hidden>.</span>
    </span>
  );
}
