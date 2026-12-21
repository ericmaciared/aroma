"use client";
import Link from "next/link";
import { useState, type CSSProperties } from "react";
import { ACCORDS, accordColor, accordLabel } from "@/design/tokens";
import type { EntitySummary } from "@/lib/catalog";
import styles from "./EntityIndex.module.css";

type Group = { id: string; label: string; color?: string; items: EntitySummary[] };
type By = "letter" | "accord";

const firstLetter = (name: string) => {
  const c = name.normalize("NFD").charAt(0).toUpperCase();
  return /[A-Z]/.test(c) ? c : "#";
};

function byLetter(list: EntitySummary[]): Group[] {
  const groups = new Map<string, EntitySummary[]>();
  for (const x of list) groups.set(firstLetter(x.name), [...(groups.get(firstLetter(x.name)) ?? []), x]);
  return [...groups.keys()]
    .sort((a, b) => (a === "#" ? 1 : b === "#" ? -1 : a.localeCompare(b)))
    .map((l) => ({ id: l, label: l, items: groups.get(l)! }));
}

/** Accords in the design system's order, each with its notes A to Z; notes with no family last. */
function byAccord(list: EntitySummary[]): Group[] {
  const groups: Group[] = ACCORDS.map((k) => ({ id: k, label: accordLabel(k), color: accordColor(k), items: list.filter((x) => x.family === k) }));
  groups.push({ id: "other", label: "Other", items: list.filter((x) => !x.family) });
  return groups.filter((g) => g.items.length > 0);
}

/** Every note, A to Z or grouped by accord, with a switch between the two. */
export function NoteList({ list }: { list: EntitySummary[] }) {
  const [by, setBy] = useState<By>("letter");
  const [q, setQ] = useState("");
  const fold = (t: string) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  const shown = q.trim() ? list.filter((x) => fold(x.name).includes(fold(q.trim()))) : list;
  const groups = by === "letter" ? byLetter(shown) : byAccord(shown);
  return (
    <>
      <div className={styles.jump} data-jump>
        <label className={styles.find}>
          <span className="sr-only">Find a note</span>
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
          <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Find a note" />
        </label>
        <div className={styles.switch} role="group" aria-label="Order notes">
          <button type="button" aria-pressed={by === "letter"} onClick={() => setBy("letter")}>A–Z</button>
          <button type="button" aria-pressed={by === "accord"} onClick={() => setBy("accord")}>By accord</button>
        </div>
        <nav aria-label={by === "letter" ? "Jump to letter" : "Jump to accord"} className={styles.jumpLinks}>
          {groups.map((g) => (
            <a key={g.id} href={`#${by}-${g.id}`} title={g.label}>
              {g.color && <span data-dot style={{ background: g.color }} aria-hidden />}
              <span data-label>{g.label}</span>
            </a>
          ))}
        </nav>
      </div>
      {groups.length === 0 && <p className="mute">No note matches “{q}”.</p>}
      <div key={by} className={by === "letter" ? styles.letters : styles.accords} data-cols>
        {groups.map((g, i) => (
          <section key={g.id} id={`${by}-${g.id}`} className={styles.letter} data-rise style={{ "--i": i } as CSSProperties}>
            {by === "letter"
              ? <h2 className={styles.big}>{g.label}</h2>
              : <h2 className={styles.accordHead}><span style={{ background: g.color ?? "var(--color-line)" }} aria-hidden />{g.label} <span className="small mute">{g.items.length}</span></h2>}
            <ul>
              {g.items.map((x) => (
                <li key={x.slug}><Link href={`/note/${x.slug}`}>{x.name}</Link> <span className="small mute">{x.count}</span></li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </>
  );
}
