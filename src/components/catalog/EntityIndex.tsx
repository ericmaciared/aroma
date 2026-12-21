import type { ReactNode } from "react";
import Link from "next/link";
import { Chip } from "@/components/ui";
import { PageTransition, Words } from "@/components/motion";
import { entityHref, getIndex, noteArt, type EntityKind, type EntitySummary } from "@/lib/catalog";
import styles from "./EntityIndex.module.css";

const COPY: Record<EntityKind, { label: string; title: string; emphasis: string; lead: (n: number) => string }> = {
  house: { label: "Houses", title: "Every", emphasis: "house.", lead: (n) => `${n} perfume houses, from the oldest names in Paris to the newest niche labels.` },
  note: { label: "Notes", title: "Every", emphasis: "note.", lead: (n) => `${n.toLocaleString("en")} notes, from bergamot to vetiver, each with the perfumes that use it.` },
  perfumer: { label: "Perfumers", title: "The", emphasis: "noses.", lead: (n) => `${n} perfumers and the perfumes they composed.` },
};

/** /houses, /notes and /perfumers: everything of one kind, A to Z, each linking to its page. */
/** `aside`, when given, stays beside the list as it scrolls: the globe on /notes. */
export async function EntityIndex({ kind, aside }: { kind: EntityKind; aside?: ReactNode }) {
  const all = await getIndex(kind);
  const copy = COPY[kind];
  return (
    <PageTransition>
      <main className="band">
        <div className="wrap">
          <header className={styles.head}>
            <p className="label mute">{copy.label}</p>
            <Words as="h1" text={copy.title} emphasis={copy.emphasis} />
            <p className="mute">{copy.lead(all.length)}</p>
          </header>
          {kind === "house" ? <Houses list={all} /> : kind === "note" ? <Notes list={all} aside={aside} /> : <Letters kind={kind} list={all} />}
        </div>
      </main>
    </PageTransition>
  );
}

function Houses({ list }: { list: EntitySummary[] }) {
  return (
    <ul className={styles.houses}>
      {list.map((h) => (
        <li key={h.slug} className="rise">
          <Link href={entityHref("house", h.slug)}><span>{h.name}</span><span className="label mute">{h.count}</span></Link>
        </li>
      ))}
    </ul>
  );
}

/** The most used notes as chips with their paintings, then every note A to Z. */
function Notes({ list, aside }: { list: EntitySummary[]; aside?: ReactNode }) {
  const top = [...list].sort((a, b) => b.count - a.count).slice(0, 30);
  const body = (
    <div data-notes-list>
      <section className={styles.top}>
        <h2 className={styles.h}>Most used</h2>
        <div className={styles.chips}>
          {top.map((n) => <Chip key={n.slug} accord={n.family ?? undefined} art={noteArt(n.slug)} href={entityHref("note", n.slug)}>{n.name}</Chip>)}
        </div>
      </section>
      <Letters kind="note" list={list} />
    </div>
  );
  return aside ? <div className={styles.split}>{body}{aside}</div> : body;
}

/** Names grouped under their first letter, in columns. */
function Letters({ kind, list }: { kind: EntityKind; list: EntitySummary[] }) {
  const groups = new Map<string, EntitySummary[]>();
  for (const x of list) {
    const first = x.name.normalize("NFD").charAt(0).toUpperCase();
    const letter = /[A-Z]/.test(first) ? first : "#";
    groups.set(letter, [...(groups.get(letter) ?? []), x]);
  }
  const letters = [...groups.keys()].sort((a, b) => (a === "#" ? 1 : b === "#" ? -1 : a.localeCompare(b)));
  return (
    <>
      <nav className={styles.jump} aria-label="Jump to letter">
        {letters.map((l) => <a key={l} href={`#letter-${l}`}>{l}</a>)}
      </nav>
      <div className={styles.letters}>
        {letters.map((l) => (
          <section key={l} id={`letter-${l}`} className={styles.letter}>
            <h2 className={styles.big}>{l}</h2>
            <ul>
              {groups.get(l)!.map((x) => (
                <li key={x.slug}><Link href={entityHref(kind, x.slug)}>{x.name}</Link> <span className="small mute">{x.count}</span></li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </>
  );
}
