"use client";
import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { accordColor, accordLabel } from "@/design/tokens";
import type { GlobeNote, Journey } from "@/lib/catalog";
import { GlobeEngine, type Colors, type Marker } from "./engine";
import styles from "./NoteGlobe.module.css";

/*
 * /notes/world: the globe, and the controls around it. The URL keeps what is shown (?note=, ?month=,
 * ?perfume=), so any view can be shared. The canvas is drawn by GlobeEngine; everything you can read
 * or tab to is here, in the DOM.
 */

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
type Found = { slug: string; name: string; house: string; image: string | null };

export function NoteGlobe({ notes }: { notes: GlobeNote[] }) {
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

  // ---------- the engine ----------
  useEffect(() => {
    const c = canvas.current!, s = stage.current!;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const g = new GlobeEngine(c, markers, {
      select: (i) => {
        setSelected(i);
        if (i !== null) { setFocus(markers[i].note); setPlaying(false); }
      },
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
    if (!loaded.current) return;
    const q = new URLSearchParams();
    if (journey) q.set("perfume", journey.perfume.slug);
    else if (focus !== null) q.set("note", notes[focus].slug);
    if (month && !journey) q.set("month", String(month));
    const s = q.toString();
    history.replaceState(history.state, "", s ? `?${s}` : location.pathname);
  }, [journey, focus, month, notes]);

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
    setFocus(n);
    setPlaying(false);
    const i = markerOf(n, place);
    setSelected(i);
    engine.current?.flyTo(markers[i].at, 2.1);
  };
  const close = () => {
    setFocus(null); setSelected(null); setJourney(null);
    engine.current?.release();
  };
  const pickMonth = (m: number) => {
    setPlaying(false); setMonth(m); setJourney(null); setFocus(null); setSelected(null);
  };

  // The shortest seasons first: what makes this month this month.
  const harvesting = month ? markers.filter((m) => m.harvest.has(month)).sort((a, b) => a.harvest.size - b.harvest.size) : [];
  const note = focus !== null ? notes[focus] : null;
  const place = selected !== null && note ? markers[selected]?.place ?? 0 : 0;
  const open = !!note || !!journey;
  // Slide the globe left while the card covers the right, on screens wide enough to have room.
  useEffect(() => {
    const g = engine.current, c = canvas.current;
    if (!g || !c) return;
    // Beside the card on wide screens, above the sheet on phones.
    const fit = () => !open ? g.setShift(0, 0) : c.clientWidth > 720 ? g.setShift(-Math.min(220, c.clientWidth * 0.14), 0) : g.setShift(0, -c.clientHeight * 0.27);
    fit();
    addEventListener("resize", fit);
    return () => removeEventListener("resize", fit);
  }, [open]);

  return (
    <div className={styles.page}>
      <div ref={stage} className={styles.stage} data-open={open || undefined}>
        <canvas
          ref={canvas}
          className={styles.canvas}
          role="img"
          aria-label={`A globe of the ${markers.length} places where ${notes.length} perfume notes are grown. Every place is listed below the globe.`}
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

        <header className={styles.head}>
          <p className="label mute"><Link href="/notes">Notes</Link> · World</p>
          <h1 className={styles.title}>Where perfume <em>grows.</em></h1>
          <p className={`${styles.lead} mute`}>{notes.length} notes from {markers.length} places. Spin the globe, hover a place, or trace a perfume back to its fields.</p>
        </header>

        <Trace onPick={trace} busy={tracing !== null} error={traceError} />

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
          <aside className={styles.card} aria-label={journey ? `Journey of ${journey.perfume.name}` : note!.name}>
            <button type="button" className={styles.close} aria-label="Close" onClick={close}>×</button>
            {journey ? <JourneyCard journey={journey} onNote={(slug, placeName) => {
              const n = bySlug.get(slug);
              if (n === undefined) return;
              const i = markerOf(n, Math.max(0, notes[n].places.findIndex((p) => p.name === placeName)));
              engine.current?.flyTo(markers[i].at, 2.2);
            }} /> : <NoteCard note={note!} place={place} onPlace={(pi) => showNote(focus!, pi)} />}
          </aside>
        )}
      </div>

      <section className={`band ${styles.index}`} aria-labelledby="every-place">
        <div className="wrap">
          <h2 id="every-place">Every place</h2>
          <p className="mute">Each note, where it is grown or gathered, and the months it is picked.</p>
          <ul className={styles.list}>
            {notes.map((n, ni) => (
              <li key={n.slug} style={{ ["--tint" as string]: accordColor(n.accord) } as CSSProperties}>
                <a href={`?note=${n.slug}`} className={styles.listNote} onClick={(e) => { e.preventDefault(); showNote(ni); stage.current?.scrollIntoView({ behavior: "smooth" }); }}>
                  {n.art ? <Image src={n.art} alt="" width={40} height={40} /> : <span className={styles.dot} aria-hidden>{n.name.charAt(0)}</span>}
                  <span>{n.name}</span>
                </a>
                <ul>
                  {n.places.map((p) => (
                    <li key={p.name}><span>{p.name}{p.name !== p.country && <span className="mute">, {p.country}</span>}</span><Months harvest={p.harvest} small /></li>
                  ))}
                </ul>
              </li>
            ))}
          </ul>
        </div>
      </section>
    </div>
  );
}

/** "rose in Grasse, jasmine in Tamil Nadu and 12 more" */
function sample(ms: Marker[]) {
  const names = ms.slice(0, 3).map((m) => `${m.label.toLowerCase()} in ${m.sublabel.split(",")[0]}`);
  return ms.length > 3 ? `${names.join(", ")} and ${ms.length - 3} more` : names.join(", ");
}

/** Twelve cells, the harvest months filled. */
function Months({ harvest, small }: { harvest?: number[]; small?: boolean }) {
  if (!harvest?.length) return null;
  const set = new Set(harvest);
  const label = harvest.length === 12 ? "All year" : `Picked in ${harvest.map((m) => MONTHS[m - 1]).join(", ")}`;
  return (
    <span className={small ? `${styles.months12} ${styles.small}` : styles.months12} role="img" aria-label={label} title={label}>
      {MONTHS.map((m, i) => <span key={m} data-on={set.has(i + 1) || undefined}>{small ? "" : m.charAt(0)}</span>)}
    </span>
  );
}

function NoteCard({ note, place, onPlace }: { note: GlobeNote; place: number; onPlace: (i: number) => void }) {
  return (
    <div className={styles.cardBody} style={{ ["--tint" as string]: accordColor(note.accord) } as CSSProperties}>
      <div className={styles.cardHead}>
        {note.artLarge ? <Image src={note.artLarge} alt="" width={120} height={120} className={styles.cardArt} /> : <span className={`${styles.cardArt} ${styles.dot}`} aria-hidden>{note.name.charAt(0)}</span>}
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
      <Link href={`/note/${note.slug}`} className={styles.more}>Perfumes with {note.name.toLowerCase()} →</Link>
    </div>
  );
}

function JourneyCard({ journey: j, onNote }: { journey: Journey; onNote: (slug: string, place: string) => void }) {
  const km = j.legs.reduce((s, l) => s + l.km, 0);
  const countries = new Set(j.legs.map((l) => l.place.country)).size;
  return (
    <div className={styles.cardBody}>
      <div className={styles.cardHead}>
        {j.perfume.image && <Image src={j.perfume.image} alt="" width={72} height={96} className={styles.bottle} />}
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
              {l.art ? <Image src={l.art} alt="" width={32} height={32} /> : <span className={styles.dot} aria-hidden>{l.name.charAt(0)}</span>}
              <span className={styles.legName}>{l.name}<span className="mute"> · {l.place.name === l.place.country ? l.place.country : `${l.place.name}, ${l.place.country}`}</span></span>
              <span className="mute small">{l.km.toLocaleString("en")} km</span>
            </button>
          </li>
        ))}
      </ol>
      {j.lab.length > 0 && <p className="mute small">Also made in the lab: {j.lab.join(", ").toLowerCase()}.</p>}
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

/** Find a perfume by name and trace it. */
function Trace({ onPick, busy, error }: { onPick: (slug: string) => void; busy: boolean; error: boolean }) {
  const [q, setQ] = useState("");
  const [found, setFound] = useState<Found[]>([]);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  useEffect(() => {
    const term = q.trim();
    if (term.length < 2) return;
    const ctl = new AbortController();
    const t = setTimeout(() => {
      fetch(`/notes/world/trace?q=${encodeURIComponent(term)}`, { signal: ctl.signal })
        .then((r) => r.json()).then((r: Found[]) => { setFound(r); setActive(0); }).catch(() => {});
    }, 180);
    return () => { clearTimeout(t); ctl.abort(); };
  }, [q]);
  const shown = q.trim().length < 2 ? [] : found;
  const pick = (f: Found) => { setOpen(false); setQ(f.name); onPick(f.slug); };
  return (
    <div className={styles.trace}>
      <label className={styles.traceField}>
        <span className="sr-only">Trace a perfume</span>
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
        <input
          type="search" value={q} placeholder="Trace a perfume" autoComplete="off"
          role="combobox" aria-expanded={open && shown.length > 0} aria-controls="trace-results" aria-busy={busy}
          onChange={(e) => { setQ(e.target.value); setOpen(true); }}
          onFocus={() => setOpen(true)}
          onBlur={() => setTimeout(() => setOpen(false), 150)}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown") { e.preventDefault(); setActive((a) => Math.min(shown.length - 1, a + 1)); }
            if (e.key === "ArrowUp") { e.preventDefault(); setActive((a) => Math.max(0, a - 1)); }
            if (e.key === "Enter" && shown[active]) { e.preventDefault(); pick(shown[active]); }
            if (e.key === "Escape") setOpen(false);
          }}
        />
      </label>
      {error && <p className={styles.traceError}>That perfume couldn&apos;t be traced. Try another.</p>}
      {open && shown.length > 0 && (
        <ul id="trace-results" role="listbox" className={styles.results}>
          {shown.map((f, i) => (
            <li key={f.slug} role="option" aria-selected={i === active} onMouseDown={(e) => { e.preventDefault(); pick(f); }} onMouseEnter={() => setActive(i)}>
              {f.image ? <Image src={f.image} alt="" width={28} height={36} /> : <span className={styles.noBottle} />}
              <span><strong>{f.name}</strong><span className="mute small"> · {f.house}</span></span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** The theme's colours as the canvas needs them: resolved rgb(), whatever light-dark() picks. */
function readColors(el: HTMLElement): Colors {
  const probe = document.createElement("span");
  el.appendChild(probe);
  const read = (v: string) => { probe.style.color = `var(${v})`; return getComputedStyle(probe).color; };
  const c = { ink: read("--color-ink"), stone: read("--color-stone"), paper: read("--color-paper"), mute: read("--color-mute"), line: read("--color-line"), font: getComputedStyle(document.body).fontFamily };
  probe.remove();
  return c;
}
