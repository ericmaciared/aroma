"use client";
import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { accordLabel, type AccordKey } from "@/design/tokens";
import { useShelf, useShelfPerfumes, withStatus } from "@/lib/shelf/store";
import type { NoteRef } from "@/lib/catalog/types";
import styles from "./NextToYours.module.css";

/** Notes that share a painting count as the same note: atlas cedar and Virginia cedar are both cedar. */
const noteKey = (n: NoteRef) => n.art ?? n.slug;
const NUMBER = ["no", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"];

function useOwned(except?: string) {
  const { items } = useShelf();
  return useShelfPerfumes(withStatus(items, "have").filter((s) => s !== except));
}

/** How a perfume sits beside the bottles someone already has, so they don't buy the same thing twice. Hidden while the shelf is empty. */
export function NextToYours({ slug, accord, notes }: { slug: string; accord: AccordKey | null; notes: NoteRef[] }) {
  const { items } = useShelf();
  const { perfumes, loaded } = useOwned(slug);
  if (!loaded || !perfumes.length) return null;

  const close = perfumes.map((p) => {
    const seen = new Set<string>();
    const theirs = new Set(p.notes.map(noteKey));
    const shared = notes.filter((n) => theirs.has(noteKey(n)) && !seen.has(noteKey(n)) && seen.add(noteKey(n)));
    return { p, shared };
  }).filter((x) => x.shared.length).sort((a, b) => b.shared.length - a.shared.length).slice(0, 3);

  const have = items[slug]?.status === "have";
  const same = perfumes.filter((p) => p.accords[0]?.key === accord).length;
  const kind = accord && accordLabel(accord).toLowerCase();
  if (!close.length && !kind) return null;
  const count = NUMBER[same + 1] ?? String(same + 1);
  return (
    <section className={styles.kin}>
      <div>
        <h2 className={styles.title}>Next to <em>yours</em></h2>
        {kind && <p className="mute">{same
          ? `${have ? "One of" : "It would be one of"} ${count} mainly ${kind} bottles on your shelf.`
          : `${have ? "Your only" : "It would be your first"} mainly ${kind} bottle.`}</p>}
      </div>
      {close.length > 0 && (
        <ul className={styles.list}>
          {close.map(({ p, shared }) => (
            <li key={p.slug}>
              <Link href={`/perfume/${p.slug}`}>
                <span className={styles.art}>{p.image && <Image src={p.image} alt="" width={720} height={900} sizes="120px" />}</span>
                <span>{p.name}</span>
                <span className="mute">shares {shared.slice(0, 2).map((n) => n.name).join(" and ")}{shared.length > 2 && `, and ${shared.length - 2} more`}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

/** Outlines a note that is already in one of someone's other bottles. */
export function OwnedNote({ perfume, note, children }: { perfume: string; note: NoteRef; children: ReactNode }) {
  const { perfumes } = useOwned(perfume);
  const owned = perfumes.some((p) => p.notes.some((n) => noteKey(n) === noteKey(note)));
  return <span className={styles.note} data-owned={owned || undefined} title={owned ? "Already on your shelf" : undefined}>{children}</span>;
}
