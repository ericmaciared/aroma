"use client";
import dynamic from "next/dynamic";
import { useEffect, useState, type ReactNode } from "react";
import type { GlobeNote } from "@/lib/catalog";
import { FabFace, fabClass } from "./MapButton";
import type { Peek } from "./NoteGlobe";
import styles from "./NotesView.module.css";

// The globe loads the first time the map opens, not with the list.
const NoteGlobe = dynamic(() => import("./NoteGlobe").then((m) => m.NoteGlobe), { ssr: false });

/** Where a catalogue note grows: the mapped note and the place names it is pinned to. */
export type Origins = Record<string, [note: string, places: string[]]>;

/*
 * /notes with its map. The list is the page; the Map button slides the globe in from the right over
 * 70% of the screen and the list folds into one column on the left. While it's open, pointing at a note
 * in the list lights up where it grows. ?view=map opens it, so it survives a reload or a shared link.
 */
export function NotesView({ notes, origins, children }: { notes: GlobeNote[]; origins: Origins; children: ReactNode }) {
  const [map, setMap] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [peek, setPeek] = useState<Peek>(null);

  useEffect(() => {
    const id = requestAnimationFrame(() => {
      if (new URLSearchParams(location.search).get("view") === "map") { setMounted(true); setMap(true); }
    });
    return () => cancelAnimationFrame(id);
  }, []);

  const toggle = () => {
    const next = !map;
    setMounted(true);
    setMap(next);
    if (!next) setPeek(null);
    const q = new URLSearchParams(location.search);
    if (next) q.set("view", "map"); else q.delete("view");
    const s = q.toString();
    history.replaceState(history.state, "", s ? `?${s}` : location.pathname);
  };

  // Follow the list while the map is open.
  useEffect(() => {
    if (!map) return;
    let current = "", reset = 0;
    const over = (e: Event) => {
      const a = (e.target as Element | null)?.closest?.("[data-notes-list] a[href^='/note/']");
      if (a instanceof HTMLAnchorElement) {
        clearTimeout(reset);
        const slug = a.pathname.slice("/note/".length);
        if (slug === current) return;
        current = slug;
        const o = origins[slug];
        setPeek(o ? { note: o[0], places: o[1] } : { note: "", places: [] });
      } else if (current) {
        clearTimeout(reset);
        reset = window.setTimeout(() => { current = ""; setPeek(null); }, 600);
      }
    };
    document.addEventListener("pointerover", over);
    document.addEventListener("focusin", over);
    return () => { document.removeEventListener("pointerover", over); document.removeEventListener("focusin", over); clearTimeout(reset); };
  }, [map, origins]);

  return (
    <div className={styles.root} data-map={map || undefined} data-was-map={mounted || undefined}>
      {children}
      <aside className={styles.panel} aria-label="Where notes come from" aria-hidden={!map} inert={!map}>
        {mounted && <NoteGlobe notes={notes} panel peek={peek} />}
      </aside>
      <button type="button" className={fabClass} onClick={toggle} aria-pressed={map}>
        <FabFace to={map ? "list" : "map"} />
      </button>
    </div>
  );
}
