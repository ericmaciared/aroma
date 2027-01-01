"use client";
import { useId, useState, type SyntheticEvent } from "react";
import styles from "./Wear.module.css";

/** The card's width, as in the stylesheet. */
const WIDTH = 360;

/** Which way a perfume leans, in words. Pointing at them, focusing or tapping shows it on a scale from feminine to masculine, and why. It ends the sentence. */
export function Lean({ at, words, why }: { at: number; words: string; why: string }) {
  const id = useId();
  const [shift, setShift] = useState(0);
  /** Centred on the words, and moved sideways when that would leave the screen. */
  const place = (e: SyntheticEvent<HTMLElement>) => {
    const box = e.currentTarget.getBoundingClientRect(), screen = document.documentElement.clientWidth;
    const width = Math.min(WIDTH, screen - 32), left = box.left + box.width / 2 - width / 2;
    setShift(Math.min(Math.max(left, 16), screen - 16 - width) - left);
  };
  return (
    <span className={styles.lean} onPointerEnter={place} onFocus={place}>
      <button type="button" aria-describedby={id}><em>{words}</em></button>.
      <span role="tooltip" id={id} className={styles.pop} style={{ ["--shift" as string]: `${shift}px` }}>
        <span className={styles.scale} aria-hidden="true"><i style={{ left: `${at * 100}%` }} /><span>Feminine</span><span>Masculine</span></span>
        <span className={styles.why}>{why}</span>
      </span>
    </span>
  );
}
