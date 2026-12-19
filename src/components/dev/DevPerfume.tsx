import type { Perfume } from "@/lib/catalog";
import { devOverlayOn } from "@/lib/dev";
import { ReportForm } from "./ReportForm";
import styles from "./Dev.module.css";

/** Under a perfume page while dev overlays are on: the record as the page received it. */
export async function DevPerfume({ perfume: p }: { perfume: Perfume }) {
  if (!(await devOverlayOn())) return null;
  const ref = process.env.NEXT_PUBLIC_SUPABASE_URL?.match(/^https:\/\/([a-z0-9]+)\.supabase\.co/)?.[1];
  const notes = Object.values(p.notes).reduce((n, list) => n + list.length, 0);
  const facts: [string, string][] = [
    ["slug", p.slug],
    ["house", p.house.slug],
    ["image", p.image ?? "none"],
    ["field seed", p.slug],
    ["accords", p.accords.map((a) => `${a.key} ${a.strength}`).join(", ") || "none"],
    ["notes", `${notes} (top ${p.notes.top.length}, heart ${p.notes.heart.length}, base ${p.notes.base.length}, general ${p.notes.general.length})`],
    ["rating", p.rating === null ? "none" : `${p.rating} from ${p.votes} votes`],
    ["longevity / sillage", `${p.longevity ?? "–"} / ${p.sillage ?? "–"}`],
  ];
  return (
    <section className="wrap band">
      <details className={styles.panel} open>
        <summary className="label">Dev · perfume data</summary>
        <dl className={styles.facts}>
          {facts.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}
        </dl>
        <div className={styles.panelActions}>
          <span className="small">Bottle image: <ReportForm subject="bottle" slug={p.slug} imageUrl={p.image} broken={!p.image} /></span>
          {ref && <a className="small" href={`https://supabase.com/dashboard/project/${ref}/editor`} target="_blank" rel="noreferrer">Open the tables in Supabase ↗</a>}
        </div>
        <details>
          <summary className="small mute">Raw record</summary>
          <pre className={styles.raw}>{JSON.stringify(p, null, 2)}</pre>
        </details>
      </details>
    </section>
  );
}
