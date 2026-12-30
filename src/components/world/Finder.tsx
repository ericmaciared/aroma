"use client";
import Image from "next/image";
import { useEffect, useState, type CSSProperties } from "react";
import { PlainBottle } from "@/components/ui";
import { accordColor } from "@/design/tokens";
import type { GlobeNote } from "@/lib/catalog";
import styles from "./NoteGlobe.module.css";

/*
 * The globe's search: notes first (they fly the globe there), perfumes after, quieter, to trace where
 * their notes come from. Without onNote it finds perfumes only.
 */

type Found = { slug: string; name: string; house: string; concentration: string | null; image: string | null };
type Hit = { kind: "note"; index: number; note: GlobeNote } | { kind: "perfume"; perfume: Found };

/** Notes whose name matches, those starting with the words first. */
function matchNotes(notes: GlobeNote[], term: string) {
  const t = term.toLowerCase();
  return notes.map((note, index) => ({ note, index, at: note.name.toLowerCase().indexOf(t) }))
    .filter((n) => n.at >= 0).sort((a, b) => Number(a.at > 0) - Number(b.at > 0) || a.note.name.localeCompare(b.note.name)).slice(0, 6);
}

/** Find a note and fly to it; perfumes come second, quieter, to trace their notes back to their fields. */
export function Finder({ notes, onNote, onPerfume, busy = false, error = false, placeholder = "Find a note", className }: {
  notes: GlobeNote[]; onNote?: (i: number) => void; onPerfume: (slug: string) => void; busy?: boolean; error?: boolean; placeholder?: string; className?: string;
}) {
  const [q, setQ] = useState("");
  const [found, setFound] = useState<Found[]>([]);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const term = q.trim();
  useEffect(() => {
    if (term.length < 2) return;
    const ctl = new AbortController();
    const t = setTimeout(() => {
      fetch(`/notes/world/trace?q=${encodeURIComponent(term)}`, { signal: ctl.signal })
        .then((r) => r.json()).then((r: Found[]) => setFound(r)).catch(() => {});
    }, 220);
    return () => { clearTimeout(t); ctl.abort(); };
  }, [term]);
  const noteHits: Hit[] = term && onNote ? matchNotes(notes, term).map((n) => ({ kind: "note", index: n.index, note: n.note })) : [];
  const perfumeHits: Hit[] = term.length < 2 ? [] : found.slice(0, 3).map((perfume) => ({ kind: "perfume", perfume }));
  const hits = [...noteHits, ...perfumeHits];
  const at = Math.min(active, Math.max(0, hits.length - 1));
  const pick = (h: Hit) => {
    setOpen(false);
    if (h.kind === "note") { setQ(""); onNote?.(h.index); }
    else { setQ(h.perfume.name); onPerfume(h.perfume.slug); }
  };
  const row = (h: Hit, i: number) => (
    <li key={h.kind === "note" ? h.note.slug : h.perfume.slug} id={`find-${i}`} role="option" aria-selected={i === at}
      className={h.kind === "perfume" ? styles.perfumeHit : undefined}
      onMouseDown={(e) => { e.preventDefault(); pick(h); }} onMouseEnter={() => setActive(i)}>
      {h.kind === "note" ? (
        <>
          {h.note.art ? <Image src={h.note.art} alt="" width={28} height={28} unoptimized className={styles.hitArt} /> : <span className={`${styles.hitArt} ${styles.dot}`} style={{ ["--tint" as string]: accordColor(h.note.accord) } as CSSProperties} aria-hidden>{h.note.name.charAt(0)}</span>}
          <span><strong>{h.note.name}</strong><span className="mute small"> · {h.note.places.length} {h.note.places.length === 1 ? "place" : "places"}</span></span>
        </>
      ) : (
        <>
          {h.perfume.image ? <PlainBottle key={h.perfume.image} src={h.perfume.image} alt="" width={22} height={28} className={styles.hitBottle} /> : <span className={styles.noBottle} />}
          <span>{h.perfume.name}<span className="mute"> · {h.perfume.house}{h.perfume.concentration && `, ${h.perfume.concentration}`}</span></span>
        </>
      )}
    </li>
  );
  return (
    <div className={className ?? styles.trace}>
      <label className={styles.traceField}>
        <span className="sr-only">{placeholder}</span>
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
        <input
          type="search" value={q} placeholder={placeholder} autoComplete="off"
          role="combobox" aria-expanded={open && hits.length > 0} aria-controls="find-results" aria-activedescendant={open && hits.length ? `find-${at}` : undefined} aria-busy={busy}
          onChange={(e) => { setQ(e.target.value); setOpen(true); setActive(0); }}
          onFocus={() => setOpen(true)}
          onBlur={() => setTimeout(() => setOpen(false), 150)}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown") { e.preventDefault(); setActive(Math.min(hits.length - 1, at + 1)); }
            if (e.key === "ArrowUp") { e.preventDefault(); setActive(Math.max(0, at - 1)); }
            if (e.key === "Enter" && hits[at]) { e.preventDefault(); pick(hits[at]); }
            if (e.key === "Escape") setOpen(false);
          }}
        />
      </label>
      {error && <p className={styles.traceError}>That perfume couldn&apos;t be traced. Try another.</p>}
      {open && hits.length > 0 && (
        <ul id="find-results" role="listbox" className={styles.results}>
          {noteHits.map(row)}
          {perfumeHits.length > 0 && noteHits.length > 0 && <li role="presentation" className={styles.resultsLabel} data-first={noteHits.length === 0 || undefined}>Where a perfume&apos;s notes come from</li>}
          {perfumeHits.map((h, i) => row(h, noteHits.length + i))}
        </ul>
      )}
    </div>
  );
}

