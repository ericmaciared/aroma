import { SEASONS } from "@/lib/catalog/wear.mjs";
import type { Estimates } from "@/lib/catalog/estimates";
import styles from "./estimated.module.css";

/** What we'd say for each popularity, rarest first. */
const WORN = [
  <><em>Few people</em> wear it</>,
  <>It’s <em>uncommon</em></>,
  <>It’s <em>well known</em></>,
  <><em>Many people</em> wear it</>,
  <>You’ll smell it <em>everywhere</em></>,
];

/**
 * Season, occasion, popularity and price, worked out by our own rules. Other sites count votes; this is our opinion, so it's said as one.
 * Below it, the seasons of a year and the light of a day, in colour where the perfume belongs. Each part is left out when we don't know enough.
 */
export function Estimated({ season, occasion, popularity, price }: Estimates) {
  if (!season && !occasion && !popularity && !price) return null;
  const when = season && (season.on.every(Boolean) ? <em>all year</em> : <>in <em>{season.word.toLowerCase()}</em></>);
  const what = occasion && (occasion.on.every(Boolean) ? <>by <em>day or evening</em></> : <>for <em>{occasion.word.toLowerCase()}</em></>);
  const cost = price && <>100&nbsp;ml costs about <em>€{price}</em></>;
  const worn = popularity && WORN[popularity.level - 1];
  return (
    <section className={`${styles.estimates} rise`} aria-label="Our estimates">
      <p className={styles.sentence}>
        {(when || what) && <>We’d wear it {when}{when && what && ", "}{what}. </>}
        {worn}{worn && cost && ", and "}{cost}{(worn || cost) && "."}
      </p>
      {(season || occasion) && (
        <div className={styles.bands} aria-hidden="true">
          {season && <Band className={styles.year} names={SEASONS} on={season.on} />}
          {occasion && <Band className={styles.day} names={["day", "evening"]} on={occasion.on} />}
        </div>
      )}
      <p className="small mute">Our own estimate, not a vote.</p>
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
