"use client";
import dynamic from "next/dynamic";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { flushSync } from "react-dom";
import type { GlobeNote } from "@/lib/catalog";
import { FabFace, fabClass } from "./MapButton";
import type { GlobeControl, Peek } from "./NoteGlobe";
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
  const globe = useRef<GlobeControl | null>(null);
  const onReady = useCallback((c: GlobeControl) => { globe.current = c; }, []);
  /** Marks the note open on the globe in the list. */
  const mark = useCallback((slug: string | null) => {
    document.querySelectorAll("[data-notes-list] a[aria-current]").forEach((a) => a.removeAttribute("aria-current"));
    if (slug) document.querySelectorAll(`[data-notes-list] a[href="/note/${CSS.escape(slug)}"]`).forEach((a) => a.setAttribute("aria-current", "true"));
  }, []);
  const onClose = useCallback(() => mark(null), [mark]);
  // A marker pressed on the globe: mark its note in the list too, and bring it into view if it's off screen.
  const onNote = useCallback((note: string) => {
    const slug = origins[note]?.[0] === note ? note : Object.keys(origins).find((k) => origins[k][0] === note);
    mark(slug ?? null);
    const a = slug && document.querySelector<HTMLElement>(`[data-notes-list] a[href="/note/${CSS.escape(slug)}"]`);
    if (!a) return;
    const r = a.getBoundingClientRect();
    const nav = parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--layout-nav")) || 64;
    if (r.top < nav + 140 || r.bottom > innerHeight - 24) {
      const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
      scrollTo({ top: scrollY + r.top - innerHeight * 0.4, behavior: reduced ? "auto" : "smooth" });
    }
  }, [origins, mark]);

  useEffect(() => {
    const id = requestAnimationFrame(() => {
      if (new URLSearchParams(location.search).get("view") === "map") { setMounted(true); setMap(true); }
    });
    // Load the globe off screen once the list has settled, so the first Map press slides in a drawn globe.
    const idle = setTimeout(() => setMounted(true), 1500);
    return () => { cancelAnimationFrame(id); clearTimeout(idle); };
  }, []);

  const toggle = () => {
    const next = !map;
    // Keep the note at the top of the screen at the top: the list reflows from four columns to one and back.
    const nav = parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--layout-nav")) || 64;
    const links = [...document.querySelectorAll<HTMLElement>("[data-notes-list] li a")];
    const anchor = links.find((a) => a.getBoundingClientRect().top >= nav + 60 && (!map || a.getBoundingClientRect().left < innerWidth * 0.3));
    const offset = anchor?.getBoundingClientRect().top ?? 0;
    const listTop = document.querySelector("[data-notes-list]")?.getBoundingClientRect().top ?? 0;
    const apply = () => {
      flushSync(() => { setMounted(true); setMap(next); if (!next) setPeek(null); });
      // Above the list, nothing moves; inside it, the same note stays where it was.
      if (anchor && listTop < nav) scrollBy(0, anchor.getBoundingClientRect().top - offset);
    };
    // The list morphs between its layouts and the globe slides, as one view transition where there is one.
    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!reduced && document.startViewTransition) document.startViewTransition(apply);
    else apply();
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
    // A click opens the note on the globe instead of its page (a modified click still opens the page).
    const click = (e: MouseEvent) => {
      if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as Element | null)?.closest?.("[data-notes-list] a[href^='/note/']");
      if (!(a instanceof HTMLAnchorElement) || !globe.current) return;
      e.preventDefault();
      const slug = a.pathname.slice("/note/".length);
      const o = origins[slug];
      globe.current.pick({ slug, name: a.textContent ?? slug, note: o?.[0] ?? null, places: o?.[1] ?? [] });
      mark(slug);
    };
    document.addEventListener("pointerover", over);
    document.addEventListener("focusin", over);
    document.addEventListener("click", click, true);
    return () => {
      document.removeEventListener("pointerover", over); document.removeEventListener("focusin", over);
      document.removeEventListener("click", click, true); clearTimeout(reset);
    };
  }, [map, origins, mark]);

  return (
    <div className={styles.root} data-notes-view data-map={map || undefined} data-was-map={mounted || undefined}>
      {children}
      <aside className={styles.panel} data-notes-panel aria-label="Where notes come from" aria-hidden={!map} inert={!map}>
        {mounted && <NoteGlobe notes={notes} panel peek={peek} onReady={onReady} onClose={onClose} onNote={onNote} />}
      </aside>
      <button type="button" className={fabClass} data-notes-fab onClick={toggle} onPointerEnter={() => setMounted(true)} aria-pressed={map}>
        <FabFace to={map ? "list" : "map"} />
      </button>
    </div>
  );
}
