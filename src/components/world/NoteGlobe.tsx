"use client";
import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { PlainBottle } from "@/components/ui";
import { accordColor, accordLabel } from "@/design/tokens";
import type { GlobeNote, Journey } from "@/lib/catalog";
import { GlobeEngine, type Marker } from "./engine";
import { Finder } from "./Finder";
import { readColors } from "./theme";
import styles from "./NoteGlobe.module.css";

/*
 * /notes/world: the globe, and the controls around it. The URL keeps what is shown (?note=, ?month=,
 * ?perfume=), so any view can be shared. The canvas is drawn by GlobeEngine; everything you can read
 * or tab to is here, in the DOM.
 */

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

/** A note to light up from outside: the mapped note and the places it's pinned to (all of them when empty). */
export type Peek = { note: string; places: string[] } | null;

/**
 * `panel`: inside the notes list's map panel rather than its own page, so it fills its box, drops its
 * title and leaves the URL alone. `peek` lights a note's places, from the list beside it.
 */
/** A catalogue note picked from outside: the mapped note and places it grows in, or null when we don't know. */
export type Pick = { slug: string; name: string; note: string | null; places: string[] };
/** What the list beside the globe can do to it. */
export type GlobeControl = { pick: (p: Pick) => void };

export function NoteGlobe({ notes, panel = false, peek = null, onReady, onClose, onNote }: {
  notes: GlobeNote[]; panel?: boolean; peek?: Peek;
  /** Hands over the controls once the globe is up. */
  onReady?: (c: GlobeControl) => void;
  /** The card was closed. */
  onClose?: () => void;
  /** A note was opened on the globe itself (a marker, or a leg of a journey): its slug. */
  onNote?: (slug: string) => void;
}) {
  const markers = useMemo<Marker[]>(() => notes.flatMap((n, ni) => n.places.map((p, pi) => ({
    note: ni, place: pi, at: p.at, label: n.name, sublabel: p.name === p.country ? p.country : `${p.name}, ${p.country}`,
    color: accordColor(n.accord), art: n.art, initial: n.name.charAt(0),
    // Year-round crops aren't a harvest of any one month.
    harvest: new Set(p.harvest && p.harvest.length < 12 ? p.harvest : []),
  }))), [notes]);
  const bySlug = useMemo(() => new Map(notes.map((n, i) => [n.slug, i])), [notes]);
  const markerOf = useCallback((note: number, place: number) => markers.findIndex((m) => m.note === note && m.place === place), [markers]);

  const stage = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const engine = useRef<GlobeEngine | null>(null);
  const [month, setMonth] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [calendar, setCalendar] = useState(false);
  const [focus, setFocus] = useState<number | null>(null);
  const [selected, setSelected] = useState<number | null>(null);
  const [journey, setJourney] = useState<Journey | null>(null);
  const [tracing, setTracing] = useState<string | null>(null);
  const [traceError, setTraceError] = useState(false);
  /** A note picked from the list that we have no origin for: its card says so. */
  const [orphan, setOrphan] = useState<{ slug: string; name: string } | null>(null);

  // ---------- the engine ----------
  useEffect(() => {
    const c = canvas.current!, s = stage.current!;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const g = new GlobeEngine(c, markers, {
      select: (i) => selectRef.current(i),
      hover: () => {},
    }, reduced);
    engine.current = g;
    const theme = () => g.setColors(readColors(s));
    theme();
    const scheme = matchMedia("(prefers-color-scheme: dark)");
    scheme.addEventListener("change", theme);
    const themeAttr = new MutationObserver(theme);
    themeAttr.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    const ro = new ResizeObserver(([e]) => g.resize(e.contentRect.width, e.contentRect.height));
    ro.observe(c);
    const io = new IntersectionObserver(([e]) => g.setVisible(e.isIntersecting));
    io.observe(c);
    return () => { g.destroy(); ro.disconnect(); io.disconnect(); themeAttr.disconnect(); scheme.removeEventListener("change", theme); engine.current = null; };
  }, [markers]);

  useEffect(() => { engine.current?.setMonth(month); }, [month]);
  useEffect(() => { engine.current?.setFocus(focus); }, [focus]);
  useEffect(() => { engine.current?.setSelected(selected); }, [selected]);
  useEffect(() => {
    const g = engine.current;
    if (!g) return;
    if (!journey) { g.setJourney(null); return; }
    const idx = journey.legs.map((l) => {
      const n = bySlug.get(l.note);
      return n === undefined ? -1 : markerOf(n, notes[n].places.findIndex((p) => p.name === l.place.name));
    }).filter((i) => i >= 0);
    g.setJourney({
      arcs: journey.legs.map((l) => ({ from: l.place.at, color: accordColor(l.accord), label: l.name })),
      home: journey.home.at, city: journey.home.city, markers: idx,
    });
  }, [journey, bySlug, markerOf, notes]);

  // Play through the year, a month at a time.
  useEffect(() => {
    if (!playing) return;
    const t = setInterval(() => setMonth((m) => (m % 12) + 1), 1700);
    return () => clearInterval(t);
  }, [playing]);

  // ---------- the URL ----------
  const loaded = useRef(false);
  useEffect(() => {
    if (panel) return;
    // Read once, on arrival, a frame in, once the canvas has a size.
    const id = requestAnimationFrame(() => {
      const q = new URLSearchParams(location.search);
      const m = Number(q.get("month"));
      if (m >= 1 && m <= 12) { setMonth(m); setCalendar(true); }
      const n = bySlug.get(q.get("note") ?? "");
      if (n !== undefined) {
        const i = markerOf(n, 0);
        setFocus(n);
        setSelected(i);
        engine.current?.flyTo(markers[i].at, 1.9);
      }
      const p = q.get("perfume");
      if (p) trace(p);
      loaded.current = true;
    });
    return () => cancelAnimationFrame(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    if (!loaded.current || panel) return;
    const q = new URLSearchParams();
    if (journey) q.set("perfume", journey.perfume.slug);
    else if (focus !== null) q.set("note", notes[focus].slug);
    if (month && !journey) q.set("month", String(month));
    const s = q.toString();
    history.replaceState(history.state, "", s ? `?${s}` : location.pathname);
  }, [journey, focus, month, notes, panel]);

  // ---------- from the list ----------
  useEffect(() => {
    const g = engine.current;
    if (!g) return;
    // Nothing pointed at, or a card open (the globe holds still on it rather than chasing the pointer):
    // back to the card's state, dimmed for a note we have no origin for.
    if (!peek || focus !== null || orphan || journey) { g.setHighlight(null, !!orphan); return; }
    const n = bySlug.get(peek.note);
    if (n === undefined) { g.setHighlight(null, true); return; }
    const idx = notes[n].places.map((p, pi) => (!peek.places.length || peek.places.includes(p.name) ? markerOf(n, pi) : -1)).filter((i) => i >= 0);
    const at = idx.map((i) => markers[i].at);
    const lon = at.reduce((s, p) => s + p[0], 0) / at.length, lat = at.reduce((s, p) => s + p[1], 0) / at.length;
    const far = Math.max(...at.map((p) => Math.hypot(p[0] - lon, p[1] - lat)));
    g.setHighlight(idx);
    g.flyTo([lon, lat], far > 60 ? 0.9 : far > 25 ? 1.2 : 1.6);
  }, [peek, bySlug, markerOf, markers, notes, orphan, focus, journey]);

  // ---------- actions ----------
  async function trace(slug: string) {
    setTracing(slug);
    setTraceError(false);
    try {
      const res = await fetch(`/notes/world/trace?perfume=${encodeURIComponent(slug)}`);
      if (!res.ok) throw new Error(String(res.status));
      const j = (await res.json()) as Journey;
      setJourney(j);
      setFocus(null); setSelected(null); setPlaying(false); setMonth(0);
    } catch {
      setTraceError(true);
    } finally {
      setTracing(null);
    }
  }
  const showNote = (n: number, place = 0) => {
    setJourney(null);
    setOrphan(null);
    setFocus(n);
    setPlaying(false);
    const i = markerOf(n, place);
    setSelected(i);
    engine.current?.flyTo(markers[i].at, 2.1);
  };
  const close = () => {
    setFocus(null); setSelected(null); setJourney(null); setOrphan(null);
    engine.current?.release();
    if (orphan) engine.current?.setHighlight(null);
    onClose?.();
  };
  // From the list: open a note's card, at the place its name gives; or say we don't know where it grows.
  const pick = (p: Pick) => {
    const n = p.note === null ? undefined : bySlug.get(p.note);
    if (n === undefined) {
      setFocus(null); setSelected(null); setJourney(null); setPlaying(false);
      setOrphan({ slug: p.slug, name: p.name });
      engine.current?.release();
      engine.current?.setHighlight(null, true);
      return;
    }
    showNote(n, Math.max(0, notes[n].places.findIndex((pl) => p.places.includes(pl.name))));
  };
  // A marker pressed on the globe opens its note, whatever card was open before: a note, a journey, or a note we had no place for.
  const select = (i: number | null) => {
    if (i === null) { setSelected(null); return; }
    if (orphan) engine.current?.setHighlight(null);
    setJourney(null); setOrphan(null); setPlaying(false);
    setFocus(markers[i].note); setSelected(i);
    onNote?.(notes[markers[i].note].slug);
  };
  const selectRef = useRef(select);
  useEffect(() => { selectRef.current = select; });
  const pickRef = useRef(pick);
  useEffect(() => { pickRef.current = pick; });
  useEffect(() => { onReady?.({ pick: (p) => pickRef.current(p) }); }, [onReady]);
  const pickMonth = (m: number) => {
    setPlaying(false); setMonth(m); setJourney(null); setFocus(null); setSelected(null);
  };

  // The shortest seasons first: what makes this month this month.
  const harvesting = month ? markers.filter((m) => m.harvest.has(month)).sort((a, b) => a.harvest.size - b.harvest.size) : [];
  const note = focus !== null ? notes[focus] : null;
  const place = selected !== null && note ? markers[selected]?.place ?? 0 : 0;
  const open = !!note || !!journey || !!orphan;
  // Slide the globe left while the card covers the right, on screens wide enough to have room.
  useEffect(() => {
    const g = engine.current, c = canvas.current;
    if (!g || !c) return;
    // Beside the card on wide screens, above the sheet on phones.
    const fit = () => !open ? g.setShift(0, 0) : c.clientWidth > 720 ? g.setShift(-Math.min(220, c.clientWidth * 0.14), 0) : g.setShift(0, -c.clientHeight * (panel && innerWidth > 720 ? 0.2 : 0.27));
    fit();
    addEventListener("resize", fit);
    return () => removeEventListener("resize", fit);
  }, [open, panel]);

  return (
    <div className={styles.page} data-panel={panel || undefined}>
      <div ref={stage} className={styles.stage} data-open={open || undefined}>
        <canvas
          ref={canvas}
          className={styles.canvas}
          role="img"
          aria-label={`A globe of the ${markers.length} places where ${notes.length} perfume notes are grown. Search for a note to fly to it.`}
          tabIndex={0}
          onKeyDown={(e) => {
            const g = engine.current;
            if (!g) return;
            const keys: Record<string, () => void> = {
              ArrowLeft: () => g.nudge(-20, 0), ArrowRight: () => g.nudge(20, 0), ArrowUp: () => g.nudge(0, 15), ArrowDown: () => g.nudge(0, -15),
              "+": () => g.zoomBy(1.4), "=": () => g.zoomBy(1.4), "-": () => g.zoomBy(1 / 1.4), Escape: close,
            };
            if (keys[e.key]) { e.preventDefault(); keys[e.key](); }
          }}
        />

        {!panel && <header className={styles.head}>
          <p className="label mute"><Link href="/notes">Notes</Link> · Globe</p>
          <h1 className={styles.title}>Where perfume <em>grows.</em></h1>
          <p className={`${styles.lead} mute`}>{notes.length} notes from {markers.length} places. Spin the globe, hover a place, or find a note.</p>
        </header>}

        <Finder notes={notes} onNote={(i) => showNote(i)} onPerfume={trace} busy={tracing !== null} error={traceError} />

        <div className={styles.zoom}>
          <button type="button" aria-label="Zoom in" onClick={() => engine.current?.zoomBy(1.5)}>+</button>
          <button type="button" aria-label="Zoom out" onClick={() => engine.current?.zoomBy(1 / 1.5)}>−</button>
        </div>

        <div className={styles.harvest} data-expanded={calendar || undefined}>
          {calendar ? (
            <>
              {month > 0 && (
                <p className={styles.harvestNow} aria-live="polite">
                  <strong>{MONTHS[month - 1]}</strong> <span className="mute">· {harvesting.length} {harvesting.length === 1 ? "harvest" : "harvests"}{harvesting.length > 0 && `: ${sample(harvesting)}`}</span>
                </p>
              )}
              <div className={styles.months} role="group" aria-label="Harvest month">
                <button type="button" className={styles.play} aria-label={playing ? "Pause the year" : "Play through the year"} aria-pressed={playing}
                  onClick={() => { setJourney(null); setFocus(null); setSelected(null); if (!month) setMonth(1); setPlaying(!playing); }}>
                  {playing ? <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden><rect x="2" y="1" width="3" height="10" rx="1" fill="currentColor" /><rect x="7" y="1" width="3" height="10" rx="1" fill="currentColor" /></svg>
                    : <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden><path d="M3 1.5v9l7.5-4.5z" fill="currentColor" /></svg>}
                </button>
                {MONTHS.map((name, i) => (
                  <button key={name} type="button" aria-pressed={month === i + 1} aria-label={name} onClick={() => pickMonth(i + 1)}>{name.charAt(0)}</button>
                ))}
                <button type="button" aria-label="Close the harvest calendar" onClick={() => { setCalendar(false); pickMonth(0); }}>×</button>
              </div>
            </>
          ) : (
            <button type="button" className={styles.calendarButton} onClick={() => setCalendar(true)}>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M3 10h18M8 3v4M16 3v4" /></svg>
              Harvest calendar
            </button>
          )}
        </div>

        {open && (
          <aside className={styles.card} aria-label={journey ? `Journey of ${journey.perfume.name}` : orphan ? orphan.name : note!.name}>
            <button type="button" className={styles.close} aria-label="Close" onClick={close}>×</button>
            <div key={journey?.perfume.slug ?? orphan?.slug ?? note?.slug} className={styles.cardSwap}>
            {journey ? <JourneyCard journey={journey} onNote={(slug, placeName) => {
              const n = bySlug.get(slug);
              if (n === undefined) return;
              const i = markerOf(n, Math.max(0, notes[n].places.findIndex((p) => p.name === placeName)));
              engine.current?.flyTo(markers[i].at, 2.2);
            }} /> : orphan ? (
              <div className={styles.cardBody} style={{ ["--tint" as string]: "var(--color-line)" } as CSSProperties}>
                <div className={styles.cardHead}>
                  <span className={`${styles.cardArt} ${styles.dot}`} aria-hidden>{orphan.name.charAt(0)}</span>
                  <h2 className={styles.cardTitle}>{orphan.name}</h2>
                </div>
                <p className={styles.cardText}><strong>Origin</strong> <span className="mute">No info.</span></p>
                <Link href={`/note/${orphan.slug}`} className={styles.more}>Perfumes with {orphan.name.toLowerCase()} →</Link>
              </div>
            ) : <NoteCard note={note!} place={place} onPlace={(pi) => showNote(focus!, pi)} />}
            </div>
          </aside>
        )}
      </div>

    </div>
  );
}

/** "rose in Grasse, jasmine in Tamil Nadu and 12 more" */
function sample(ms: Marker[]) {
  const names = ms.slice(0, 3).map((m) => `${m.label.toLowerCase()} in ${m.sublabel.split(",")[0]}`);
  return ms.length > 3 ? `${names.join(", ")} and ${ms.length - 3} more` : names.join(", ");
}

/** Twelve cells, the harvest months filled. */
function Months({ harvest }: { harvest?: number[] }) {
  if (!harvest?.length) return null;
  const set = new Set(harvest);
  const label = harvest.length === 12 ? "All year" : `Picked in ${harvest.map((m) => MONTHS[m - 1]).join(", ")}`;
  return (
    <span className={styles.months12} role="img" aria-label={label} title={label}>
      {MONTHS.map((m, i) => <span key={m} data-on={set.has(i + 1) || undefined}>{m.charAt(0)}</span>)}
    </span>
  );
}

function NoteCard({ note, place, onPlace }: { note: GlobeNote; place: number; onPlace: (i: number) => void }) {
  return (
    <div className={styles.cardBody} style={{ ["--tint" as string]: accordColor(note.accord) } as CSSProperties}>
      <div className={styles.cardHead}>
        {note.artLarge ? <Image src={note.artLarge} alt="" width={120} height={120} unoptimized className={styles.cardArt} /> : <span className={`${styles.cardArt} ${styles.dot}`} aria-hidden>{note.name.charAt(0)}</span>}
        <div>
          <p className="label mute">{accordLabel(note.accord)} · {note.places.length} {note.places.length === 1 ? "place" : "places"}</p>
          <h2 className={styles.cardTitle}>{note.name}</h2>
        </div>
      </div>
      {note.origin && <p className={styles.cardText}>{note.origin}</p>}
      <ol className={styles.places}>
        {note.places.map((p, i) => (
          <li key={p.name}>
            <button type="button" aria-current={i === place || undefined} onClick={() => onPlace(i)}>
              <span>{p.name}{p.name !== p.country && <span className="mute">, {p.country}</span>}</span>
              <Months harvest={p.harvest} />
            </button>
          </li>
        ))}
      </ol>
      {note.extraction && <p className={`${styles.cardText} mute small`}>{note.extraction}</p>}
      {note.used && <Link href={`/note/${note.slug}`} className={styles.more}>Perfumes with {note.name.toLowerCase()} →</Link>}
    </div>
  );
}

function JourneyCard({ journey: j, onNote }: { journey: Journey; onNote: (slug: string, place: string) => void }) {
  const km = j.legs.reduce((s, l) => s + l.km, 0);
  const countries = new Set(j.legs.map((l) => l.place.country)).size;
  return (
    <div className={styles.cardBody}>
      <div className={styles.cardHead}>
        {j.perfume.image && <PlainBottle key={j.perfume.image} src={j.perfume.image} alt="" width={72} height={96} className={styles.bottle} />}
        <div>
          <p className="label mute">{j.perfume.house}</p>
          <h2 className={styles.cardTitle}>{j.perfume.name}</h2>
        </div>
      </div>
      {j.legs.length ? (
        <p className={styles.stat}>
          <span><strong>{j.legs.length}</strong> {j.legs.length === 1 ? "note" : "notes"}</span>
          <span><strong>{countries}</strong> {countries === 1 ? "country" : "countries"}</span>
          <span><strong>{km.toLocaleString("en")}</strong> km to {j.home.city}</span>
        </p>
      ) : <p className={styles.cardText}>None of its notes have a place on the map yet.</p>}
      <ol className={styles.legs}>
        {j.legs.map((l) => (
          <li key={l.note + l.place.name} style={{ ["--tint" as string]: accordColor(l.accord) } as CSSProperties}>
            <button type="button" onClick={() => onNote(l.note, l.place.name)}>
              {l.art ? <Image src={l.art} alt="" width={32} height={32} unoptimized /> : <span className={styles.dot} aria-hidden>{l.name.charAt(0)}</span>}
              <span className={styles.legName}>{l.name}<span className="mute"> · {l.place.name === l.place.country ? l.place.country : `${l.place.name}, ${l.place.country}`}</span></span>
              <span className="mute small">{l.km.toLocaleString("en")} km</span>
            </button>
          </li>
        ))}
      </ol>
      {j.lab.length > 0 && <p className="mute small">No origin info: {j.lab.join(", ").toLowerCase()}.</p>}
      <div className={styles.cardActions}>
        <Link href={`/perfume/${j.perfume.slug}`} className={styles.more}>About this perfume →</Link>
        <Share />
      </div>
    </div>
  );
}

function Share() {
  const [done, setDone] = useState(false);
  return (
    <button type="button" className={styles.share} onClick={async () => {
      const url = location.href;
      if (navigator.share) { try { await navigator.share({ url }); return; } catch { /* closed */ } }
      await navigator.clipboard?.writeText(url);
      setDone(true);
      setTimeout(() => setDone(false), 1800);
    }}>{done ? "Link copied" : "Share"}</button>
  );
}

