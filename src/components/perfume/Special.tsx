import Link from "next/link";
import { BottleImage } from "@/components/ui";
import { getCards, type NoteRef } from "@/lib/catalog";
import type { Special as Spec } from "@/lib/catalog/cards";
import { noteArt } from "@/lib/catalog/note-art";
import styles from "./Special.module.css";

const Head = ({ title, intro }: { title: string; intro?: string }) => <header className={styles.head}><h2>{title}</h2>{intro && <p className="mute">{intro}</p>}</header>;

/** The one section that belongs to this perfume alone. */
export async function Special({ special: s, notes }: { special: Spec; notes: NoteRef[] }) {
  switch (s.type) {
    case "line":
      return <section className={`band ${styles.line}`} data-dark={s.dark || undefined} style={{ background: `linear-gradient(123deg, ${s.colors.join(", ")})` }}><p className="rise">{s.text}</p></section>;
    case "sides":
      return <section className={styles.sides}>{s.items.map((x) => <div key={x.title} className="band" style={{ background: x.color }}><h2>{x.title}</h2><p>{x.text}</p></div>)}</section>;
    case "voices":
      return (
        <section className={`band ${styles.paper}`}>
          <div className="wrap rise">
            <Head {...s} />
            <ul className={styles.voices}>{s.items.map((x) => <li key={x.said}><span>{x.said}</span><span className="mute">{x.by}</span></li>)}</ul>
          </div>
        </section>
      );
    case "tiles":
      return (
        <section className="band">
          <div className="wrap rise">
            <Head {...s} />
            <ul className={styles.tiles}>{s.items.map((x) => <li key={x.where} style={{ background: x.color }}><b>{x.where}</b><span>{x.line}</span></li>)}</ul>
          </div>
        </section>
      );
    case "levels":
      return (
        <section className={`band ${styles.paper}`}>
          <div className="wrap rise">
            <Head title={s.title} />
            <ul className={styles.levels}>
              {s.items.map((x) => (
                <li key={x.name}>
                  <span className={styles.column} aria-hidden="true"><i style={{ height: `${x.level}%`, background: `linear-gradient(180deg, color-mix(in srgb, ${x.color} 45%, #ffffff), ${x.color})` }} /></span>
                  <h3>{x.name}</h3>
                  <p className="mute">{x.text}</p>
                </li>
              ))}
            </ul>
          </div>
        </section>
      );
    case "notes":
      return (
        <section className={`band ${styles.paper}`}>
          <div className="wrap rise">
            <Head {...s} />
            <ul className={styles.notes}>
              {/* eslint-disable-next-line @next/next/no-img-element -- a ready-made 512 px painting */}
              {notes.map((n) => <li key={n.slug}>{noteArt(n.slug, 512) && <img src={noteArt(n.slug, 512)!} alt="" width={220} height={220} loading="lazy" />}<span>{n.name}</span></li>)}
            </ul>
          </div>
        </section>
      );
    case "pair": {
      const perfumes = await getCards(s.items.map((x) => x.slug));
      return (
        <section className="band">
          <div className="wrap rise">
            <Head {...s} />
            <ul className={styles.pair}>
              {s.items.map((x) => {
                const p = perfumes.find((c) => c.slug === x.slug);
                return p && (
                  <li key={x.slug}>
                    <Link href={`/perfume/${p.slug}`} className={styles.bottle} aria-label={`${p.name} by ${p.house.name}`}><BottleImage src={p.image} initial={p.house.name.charAt(0)} alt="" width={360} height={450} sizes="220px" /></Link>
                    <p>{x.line}</p>
                  </li>
                );
              })}
            </ul>
          </div>
        </section>
      );
    }
  }
}
