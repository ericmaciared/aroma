import type { ReactNode } from "react";
import { mix } from "@/design/field";
import { accordColor } from "@/design/tokens";
import type { Accord } from "@/lib/catalog";
import { POPULARITY_LEVELS, type Estimates } from "@/lib/catalog/estimates";
import styles from "./estimated.module.css";

/**
 * Season, occasion, popularity and price, worked out by our own rules. Each has a shape that means what it says, in the perfume's own
 * colours: a petal per season, the sun or the moon, a crowd. The words carry the facts, so the shapes are hidden from screen readers.
 * Each is left out when we don't know enough.
 */
export function Estimated({ season, occasion, popularity, price, accords }: Estimates & { accords: Accord[] }) {
  if (!season && !occasion && !popularity && !price) return null;
  const colors = accords.slice(0, 3).map((a) => mix(accordColor(a.key), "#1d1c1a", 0.18));
  if (!colors.length) colors.push("var(--color-mute)");
  return (
    <section className={`${styles.estimates} rise`} aria-label="Our estimates">
      <dl className={styles.facts}>
        {season && <Fact label="Season" word={season.word} shape={<Petals on={season.on} colors={colors} />} />}
        {occasion && <Fact label="Occasion" word={occasion.word} shape={<Sky day={occasion.on[0]} evening={occasion.on[1]} colors={colors} />} />}
        {popularity && <Fact label="Popularity" word={popularity.word} shape={<Crowd level={popularity.level} color={colors[0]} />} />}
        {price && (
          <div className={styles.fact}>
            <dt className="label mute">Price</dt>
            <dd><span className={styles.shape}><span className={styles.price}>€{price}</span></span>For 100 ml</dd>
          </div>
        )}
      </dl>
      <p className="small mute">Our estimates{price && ". The price is for a new bottle"}.</p>
    </section>
  );
}

function Fact({ label, word, shape }: { label: string; word: string; shape: ReactNode }) {
  return (
    <div className={styles.fact}>
      <dt className="label mute">{label}</dt>
      <dd><svg className={styles.shape} viewBox="0 0 100 100" aria-hidden="true">{shape}</svg>{word}</dd>
    </div>
  );
}

/** A flower with a petal per season, clockwise from spring at the top right. */
function Petals({ on, colors }: { on: boolean[]; colors: string[] }) {
  return on.map((lit, i) => (
    <path key={i} d="M50 47C31 36 27 12 50-12 73 12 69 36 50 47Z" transform={`rotate(${i * 90 + 45} 50 50)`} className={lit ? undefined : styles.off} fill={lit ? colors[i % colors.length] : undefined} />
  ));
}

const MOON = "M46 10A40 40 0 1 0 82 66 33 33 0 0 1 46 10Z";
function Sky({ day, evening, colors }: { day: boolean; evening: boolean; colors: string[] }) {
  if (!evening) return <circle cx="40" cy="50" r="38" fill={colors[0]} />;
  if (!day) return <path d={MOON} fill={colors[0]} />;
  return <><circle cx="27" cy="50" r="25" fill={colors[0]} /><path d={MOON} transform="translate(58 17) scale(.64)" fill={colors[1] ?? colors[0]} /></>;
}

/** How widely worn it is: the crowd fills from the middle, one ring per level. */
const RINGS = [[12], [7, 11, 13, 17], [6, 8, 16, 18], [1, 2, 3, 5, 9, 10, 14, 15, 19, 21, 22, 23], [0, 4, 20, 24]];
function Crowd({ level, color }: { level: number; color: string }) {
  const lit = new Set(RINGS.slice(0, Math.min(level, POPULARITY_LEVELS)).flat());
  return Array.from({ length: 25 }, (_, i) => (
    <circle key={i} cx={7 + 21.5 * (i % 5)} cy={7 + 21.5 * Math.floor(i / 5)} r="6.5" className={lit.has(i) ? undefined : styles.off} fill={lit.has(i) ? color : undefined} />
  ));
}
