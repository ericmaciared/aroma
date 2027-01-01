import type { ReactNode } from "react";
import { leanWords, type Card, type Season } from "@/lib/catalog/cards";
import { Lean } from "./Lean";
import styles from "./Wear.module.css";

const SEASONS: Season[] = ["spring", "summer", "autumn", "winter"];
const TIME = { day: <>for <em>work and daytime</em></>, both: <>by <em>day or evening</em></>, evening: <>for <em>evenings out</em></> };
const COMMON = { "few people": <><em>Few people</em> wear it</>, uncommon: <>It’s <em>uncommon</em></>, "well known": <>It’s <em>well known</em></> };
const LOUD = { quiet: <em>quiet</em>, moderate: <em>not too loud</em>, loud: <em>loud</em> };

/** "in autumn and winter", "from spring to autumn" or "all year". */
function when(seasons: Season[]): ReactNode {
  if (seasons.length === SEASONS.length) return <em>all year</em>;
  if (seasons.length > 2) return <>from <em>{seasons[0]} to {seasons[seasons.length - 1]}</em></>;
  return <>in <em>{seasons.join(" and ")}</em></>;
}

const euros = (n: number) => `€${n.toLocaleString("en")}`;

/**
 * When we'd wear it, which way it leans, how loud it is, how long it lasts, how common it is and what it costs: said as our opinion, in a few
 * sentences. Below them, the seasons of a year and the light of a day, in colour where the perfume belongs.
 */
export function Wear({ wear: w, price }: Pick<Card, "wear" | "price">) {
  const old = price.year < 2026;
  const lasts = w.lasts && <>{w.lasts.startsWith("over") || w.lasts.startsWith("under") ? "" : "about "}<em>{w.lasts}</em></>;
  const per100 = Math.round((price.eur / price.ml) * 100);
  return (
    <section className="band" aria-label="When to wear it and what it costs">
      <div className={`wrap ${styles.wear} rise`}>
        <p className={styles.sentence}>
          We’d wear it {when(w.seasons)}, {TIME[w.time]}. It leans <Lean at={w.lean} words={leanWords(w.lean)} why={w.leanWhy} />{" "}
          {w.loudness && <>It’s {LOUD[w.loudness]}{lasts ? <>, and lasts {lasts}</> : null}. </>}
          {!w.loudness && lasts && <>It lasts {lasts}. </>}
          {COMMON[w.common]}, and {old ? <>{price.ml}&nbsp;ml cost <em>{euros(price.eur)}</em> in {price.year}</> : <>{price.ml}&nbsp;ml costs about <em>{euros(price.eur)}</em></>}.
        </p>
        <div className={styles.bands} aria-hidden="true">
          <Band className={styles.year} names={SEASONS} on={SEASONS.map((s) => w.seasons.includes(s))} />
          <Band className={styles.day} names={["day", "evening"]} on={[w.time !== "evening", w.time !== "day"]} />
        </div>
        <p className={`${styles.note} small mute`}>
          {w.note && <>{w.note} </>}Price from {price.from}, {price.year}{price.ml !== 100 && <>. That’s {euros(per100)} for 100&nbsp;ml</>}.
        </p>
      </div>
    </section>
  );
}

function Band({ className, names, on }: { className: string; names: string[]; on: boolean[] }) {
  return (
    <div className={`${styles.band} ${className}`}>
      <i style={{ maskImage: shown(on) }} />
      {names.map((name, i) => <span key={name} data-on={on[i] || undefined}>{name}</span>)}
    </div>
  );
}

/** Where the colour shows. It starts a little before a part that suits, so the part's name stands on full colour, and ends inside it. */
const FADE = 0.2;
function shown(on: boolean[]) {
  const at = (x: number) => `${+((x / on.length) * 100).toFixed(1)}%`;
  const stops = on.flatMap((lit, i) => {
    const turns = i < on.length - 1 && on[i + 1] !== lit, color = lit ? "#000" : "transparent";
    return [`${color} ${at(i)}`, `${color} ${at(i + 1 - (turns ? FADE : 0))}`];
  });
  return `linear-gradient(90deg, ${stops.join(", ")})`;
}
