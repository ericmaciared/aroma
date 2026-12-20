import { geoDistance, geoGraticule10, geoInterpolate, geoOrthographic, geoPath, geoRotation, type GeoProjection } from "d3-geo";
import { feature, mesh } from "topojson-client";
import type { GeometryCollection, Topology } from "topojson-specification";
import type { Feature, MultiLineString } from "geojson";
import world from "world-atlas/countries-110m.json";

/*
 * The notes globe, drawn on a canvas: an orthographic Earth you can spin, zoom and tap, with a painted
 * marker for each place a note grows, and a perfume's journey as arcs lifted off the surface. The React
 * side (NoteGlobe) owns the controls and tells this what to show; this owns every frame.
 */

export type Marker = {
  /** Index of the note in the notes list, and of the place in that note's places. */
  note: number;
  place: number;
  at: [number, number];
  label: string;
  sublabel: string;
  color: string;
  art: string | null;
  initial: string;
  harvest: Set<number>;
};

export type JourneyArc = { from: [number, number]; color: string; label: string };
export type Colors = { ink: string; stone: string; paper: string; mute: string; line: string; font: string };

type Drawn = { i: number; x: number; y: number; r: number };

const topo = world as unknown as Topology<{ countries: GeometryCollection; land: GeometryCollection }>;
const LAND = feature(topo, topo.objects.land) as unknown as Feature;
const BORDERS = mesh(topo, topo.objects.countries, (a, b) => a !== b) as MultiLineString;
const GRATICULE = geoGraticule10();
const SPHERE = { type: "Sphere" } as const;

const RAD = Math.PI / 180;
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
const wrap = (d: number) => ((((d + 180) % 360) + 360) % 360) - 180;
const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
const easeOutBack = (t: number) => 1 + 2.2 * (t - 1) ** 3 + 1.2 * (t - 1) ** 2;
export const MIN_ZOOM = 1, MAX_ZOOM = 7;
const SPIN = 3; // degrees a second while idle
const IDLE_MS = 7000;

export class GlobeEngine {
  private ctx: CanvasRenderingContext2D;
  private proj: GeoProjection = geoOrthographic().clipAngle(90).precision(0.4);
  private w = 0; private h = 0; private dpr = 1;
  /** d3 rotation: [-longitude, -latitude] of the centre. */
  private rot: [number, number] = [-20, -18];
  private zoom = 1;
  private fly: { from: [number, number]; to: [number, number]; z0: number; z1: number; t0: number; ms: number } | null = null;
  private vel: [number, number] = [0, 0];
  private lastInput = -Infinity;
  private drag: { x: number; y: number; t: number; moved: number } | null = null;
  private pointers = new Map<number, { x: number; y: number }>();
  private pinch: { d: number; z: number } | null = null;
  private sprites: (HTMLCanvasElement | null)[] = [];
  private drawn: Drawn[] = [];
  private hover = -1;
  private raf = 0;
  private visible = true;
  private born = 0;
  private order: number[] = [];
  /** Moves the globe sideways, eased, to make room for the card. */
  private shift: [number, number] = [0, 0]; private shiftNow: [number, number] = [0, 0];

  // What to show, set from React.
  private month = 0;
  private focus: number | null = null;
  private selected: number | null = null;
  private journey: { arcs: JourneyArc[]; home: [number, number]; city: string; t0: number } | null = null;
  private colors: Colors = { ink: "#1d1c1a", stone: "#f3f2ee", paper: "#fff", mute: "#6c6a64", line: "#dcd9d0", font: "system-ui" };

  constructor(
    private canvas: HTMLCanvasElement,
    private markers: Marker[],
    private on: { select: (i: number | null) => void; hover: (i: number | null) => void },
    private reduced: boolean,
  ) {
    this.ctx = canvas.getContext("2d")!;
    this.loadSprites();
    // Markers bloom in from the side facing the viewer outwards.
    const centre: [number, number] = [-this.rot[0], -this.rot[1]];
    this.order = markers.map(() => 0);
    markers.map((m, i) => [i, geoDistance(m.at, centre)] as const).sort((a, b) => a[1] - b[1]).forEach(([i], rank) => (this.order[i] = rank));
    this.born = performance.now();
    canvas.addEventListener("pointerdown", this.down);
    canvas.addEventListener("pointermove", this.move);
    canvas.addEventListener("pointerup", this.up);
    canvas.addEventListener("pointercancel", this.up);
    canvas.addEventListener("pointerleave", this.leave);
    canvas.addEventListener("wheel", this.wheel, { passive: false });
    canvas.addEventListener("dblclick", this.dbl);
    this.raf = requestAnimationFrame(this.frame);
  }

  destroy() {
    cancelAnimationFrame(this.raf);
    this.canvas.removeEventListener("pointerdown", this.down);
    this.canvas.removeEventListener("pointermove", this.move);
    this.canvas.removeEventListener("pointerup", this.up);
    this.canvas.removeEventListener("pointercancel", this.up);
    this.canvas.removeEventListener("pointerleave", this.leave);
    this.canvas.removeEventListener("wheel", this.wheel);
    this.canvas.removeEventListener("dblclick", this.dbl);
  }

  // ---------- from React ----------

  resize(w: number, h: number) {
    this.dpr = Math.min(2, window.devicePixelRatio || 1);
    this.w = w; this.h = h;
    this.canvas.width = Math.round(w * this.dpr);
    this.canvas.height = Math.round(h * this.dpr);
  }
  setColors(c: Colors) { this.colors = c; }
  setVisible(v: boolean) {
    if (v === this.visible) return;
    this.visible = v;
    if (v) this.raf = requestAnimationFrame(this.frame);
  }
  setMonth(m: number) { this.month = m; }
  setShift(x: number, y: number) { this.shift = [x, y]; if (this.reduced) this.shiftNow = [x, y]; }
  setFocus(note: number | null) { this.focus = note; }
  setSelected(i: number | null) { this.selected = i; }
  /** Shows a perfume's journey: arcs from its notes' places to its house, with those markers lit. */
  setJourney(j: { arcs: JourneyArc[]; home: [number, number]; city: string; markers: number[] } | null) {
    this.journey = j && { ...j, t0: performance.now() + (this.reduced ? -1e6 : 700) };
    this.journeyMarkers = new Set(j?.markers ?? []);
    if (!j) return;
    // Turn to face the whole trip, zoomed so it fills the globe.
    const pts = [j.home, ...j.arcs.map((a) => a.from)];
    const c = centroid(pts);
    const spread = Math.max(...pts.map((p) => geoDistance(p, c)));
    this.flyTo(c, clamp(0.95 / Math.sin(clamp(spread + 0.25, 0.3, Math.PI / 2)), MIN_ZOOM, 3));
  }
  /** Turns the globe to centre a [longitude, latitude], and zooms to `zoom` (or keeps the zoom). */
  flyTo(at: [number, number], zoom = this.zoom) {
    this.touch();
    const to: [number, number] = [-at[0], clamp(-at[1], -70, 70)];
    const from: [number, number] = [this.rot[0], this.rot[1]];
    to[0] = from[0] + wrap(to[0] - from[0]);
    const angle = Math.hypot(to[0] - from[0], to[1] - from[1]);
    this.fly = { from, to, z0: this.zoom, z1: clamp(zoom, MIN_ZOOM, MAX_ZOOM), t0: performance.now(), ms: this.reduced ? 0 : clamp(500 + angle * 9, 700, 1900) };
  }
  zoomBy(f: number) {
    this.touch();
    const c: [number, number] = [-this.rot[0], -this.rot[1]];
    this.flyTo(c, this.zoom * f);
  }
  /** Rotates by keyboard: degrees east and north. */
  nudge(dx: number, dy: number) {
    this.touch();
    this.flyTo([-this.rot[0] + dx / this.zoom, -this.rot[1] + dy / this.zoom]);
  }
  /** Lets the globe drift again, as if untouched for a while. */
  release() { this.lastInput = -Infinity; }

  // ---------- input ----------

  private touch() { this.lastInput = performance.now(); this.vel = [0, 0]; }
  private radius() { return Math.min(this.w, this.h) * 0.42 * this.zoom; }
  private local(e: PointerEvent | MouseEvent) {
    const r = this.canvas.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  }

  private down = (e: PointerEvent) => {
    this.canvas.setPointerCapture(e.pointerId);
    const p = this.local(e);
    this.pointers.set(e.pointerId, p);
    this.touch();
    this.fly = null;
    if (this.pointers.size === 2) {
      const [a, b] = [...this.pointers.values()];
      this.pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), z: this.zoom };
      this.drag = null;
    } else {
      this.drag = { ...p, t: performance.now(), moved: 0 };
    }
  };

  private move = (e: PointerEvent) => {
    const p = this.local(e);
    if (this.pointers.has(e.pointerId)) this.pointers.set(e.pointerId, p);
    if (this.pinch && this.pointers.size === 2) {
      const [a, b] = [...this.pointers.values()];
      this.zoom = clamp(this.pinch.z * (Math.hypot(a.x - b.x, a.y - b.y) / this.pinch.d), MIN_ZOOM, MAX_ZOOM);
      this.touch();
      return;
    }
    if (this.drag) {
      const dx = p.x - this.drag.x, dy = p.y - this.drag.y, now = performance.now();
      const k = 1 / this.radius() / RAD; // pixels to degrees at the centre
      this.rot = [this.rot[0] + dx * k, clamp(this.rot[1] - dy * k, -75, 75)];
      const dt = Math.max(1, now - this.drag.t);
      this.vel = [(dx * k) / dt, (-dy * k) / dt];
      this.drag = { x: p.x, y: p.y, t: now, moved: this.drag.moved + Math.abs(dx) + Math.abs(dy) };
      this.lastInput = now;
      this.canvas.style.cursor = "grabbing";
      return;
    }
    const hit = e.pointerType === "mouse" ? this.hit(p.x, p.y) : -1;
    if (hit !== this.hover) {
      this.hover = hit;
      this.canvas.style.cursor = hit >= 0 ? "pointer" : "grab";
      this.on.hover(hit >= 0 ? hit : null);
    }
  };

  private up = (e: PointerEvent) => {
    this.pointers.delete(e.pointerId);
    if (this.pinch) { if (this.pointers.size < 2) this.pinch = null; this.drag = null; return; }
    const d = this.drag;
    this.drag = null;
    this.canvas.style.cursor = this.hover >= 0 ? "pointer" : "grab";
    if (!d) return;
    if (performance.now() - d.t > 80) this.vel = [0, 0]; // held still before letting go: no throw
    if (d.moved < 6) {
      const p = this.local(e);
      const hit = this.hit(p.x, p.y);
      this.vel = [0, 0];
      this.on.select(hit >= 0 ? hit : null);
    }
  };

  private leave = () => {
    if (this.hover >= 0) { this.hover = -1; this.on.hover(null); }
  };

  private wheel = (e: WheelEvent) => {
    // A plain wheel scrolls the page; pinching a trackpad (or holding Ctrl or Cmd) zooms the globe.
    if (!e.ctrlKey && !e.metaKey) return;
    e.preventDefault();
    this.touch();
    this.fly = null;
    this.zoom = clamp(this.zoom * Math.exp(-e.deltaY * 0.01), MIN_ZOOM, MAX_ZOOM);
  };

  private dbl = (e: MouseEvent) => {
    const p = this.local(e);
    const at = this.proj.invert?.([p.x, p.y]);
    if (at && Number.isFinite(at[0])) this.flyTo(at as [number, number], this.zoom * 1.8);
  };

  private hit(x: number, y: number) {
    for (let k = this.drawn.length - 1; k >= 0; k--) {
      const d = this.drawn[k];
      if ((d.x - x) ** 2 + (d.y - y) ** 2 <= (Math.max(d.r, 10) + 2) ** 2) return d.i;
    }
    return -1;
  }

  // ---------- frames ----------

  private frame = (now: number) => {
    if (!this.visible) return;
    this.step(now);
    this.draw(now);
    this.raf = requestAnimationFrame(this.frame);
  };

  private last = 0;
  private step(now: number) {
    const dt = Math.min(64, now - (this.last || now));
    this.last = now;
    const ease = Math.min(1, dt / 140);
    this.shiftNow = [this.shiftNow[0] + (this.shift[0] - this.shiftNow[0]) * ease, this.shiftNow[1] + (this.shift[1] - this.shiftNow[1]) * ease];
    if (this.fly) {
      const f = this.fly;
      const t = f.ms ? clamp((now - f.t0) / f.ms, 0, 1) : 1;
      const e = easeInOut(t);
      this.rot = [f.from[0] + (f.to[0] - f.from[0]) * e, f.from[1] + (f.to[1] - f.from[1]) * e];
      // Zoom out a little mid-flight on long trips, like a camera pulling back.
      const lift = Math.sin(Math.PI * e) * clamp(Math.hypot(f.to[0] - f.from[0], f.to[1] - f.from[1]) / 240, 0, 0.35);
      this.zoom = (f.z0 + (f.z1 - f.z0) * e) * (1 - lift);
      if (t >= 1) { this.fly = null; this.lastInput = now; }
      return;
    }
    if (!this.drag && !this.pinch && (this.vel[0] || this.vel[1])) {
      this.rot = [this.rot[0] + this.vel[0] * dt, clamp(this.rot[1] + this.vel[1] * dt, -75, 75)];
      const decay = Math.pow(0.0025, dt / 1000);
      this.vel = [this.vel[0] * decay, this.vel[1] * decay];
      if (Math.hypot(...this.vel) < 0.0005) this.vel = [0, 0];
      return;
    }
    const idle = now - this.lastInput > IDLE_MS && this.selected === null && !this.journey && !this.drag && !this.pinch;
    if (idle && !this.reduced) this.rot = [this.rot[0] + (SPIN * dt) / 1000, this.rot[1] + (-18 - this.rot[1]) * 0.002 * (dt / 16)];
  }

  /** A marker's place relative to the viewer: [x, y, z] on the unit sphere, z towards the viewer. */
  private toView(at: [number, number]): [number, number, number] {
    const [l, p] = geoRotation([this.rot[0], this.rot[1]])(at);
    const cl = Math.cos(p * RAD);
    return [cl * Math.sin(l * RAD), -Math.sin(p * RAD), cl * Math.cos(l * RAD)];
  }

  private draw(now: number) {
    const { ctx, w, h, dpr, colors: C } = this;
    if (!w || !h) return;
    const R = this.radius(), cx = w / 2 + this.shiftNow[0], cy = h / 2 + this.shiftNow[1];
    this.proj.translate([cx, cy]).scale(R).rotate([this.rot[0], this.rot[1], 0]);
    const path = geoPath(this.proj, ctx);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);

    // A soft halo of air around the planet.
    const halo = ctx.createRadialGradient(cx, cy, R * 0.98, cx, cy, R * 1.18);
    halo.addColorStop(0, withAlpha(C.ink, 0.10));
    halo.addColorStop(1, withAlpha(C.ink, 0));
    ctx.fillStyle = halo;
    ctx.beginPath(); ctx.arc(cx, cy, R * 1.18, 0, Math.PI * 2); ctx.fill();

    // The sea: paper, lit from the upper left.
    const sea = ctx.createRadialGradient(cx - R * 0.35, cy - R * 0.4, R * 0.05, cx, cy, R);
    sea.addColorStop(0, C.paper);
    sea.addColorStop(1, mix(C.paper, C.ink, 0.07));
    ctx.fillStyle = sea;
    ctx.beginPath(); path(SPHERE); ctx.fill();

    ctx.beginPath(); path(GRATICULE);
    ctx.strokeStyle = withAlpha(C.ink, 0.06); ctx.lineWidth = 0.6; ctx.stroke();

    ctx.beginPath(); path(LAND);
    ctx.fillStyle = mix(C.paper, C.ink, 0.16); ctx.fill();
    ctx.beginPath(); path(BORDERS);
    ctx.strokeStyle = withAlpha(C.paper, 0.7); ctx.lineWidth = 0.5; ctx.stroke();

    // Shade the limb so the disc reads as a ball.
    const shade = ctx.createRadialGradient(cx - R * 0.3, cy - R * 0.35, R * 0.4, cx, cy, R);
    shade.addColorStop(0, withAlpha(C.ink, 0));
    shade.addColorStop(1, withAlpha(C.ink, 0.13));
    ctx.fillStyle = shade;
    ctx.beginPath(); path(SPHERE); ctx.fill();
    ctx.beginPath(); path(SPHERE);
    ctx.strokeStyle = withAlpha(C.ink, 0.18); ctx.lineWidth = 1; ctx.stroke();

    this.drawMarkers(now, R, cx, cy);
    if (this.journey) this.drawJourney(now, R, cx, cy);
    this.drawLabels(R);
  }

  /** Which markers stand out right now: the focused note's, the journey's, or those picked this month. */
  private lit(i: number) {
    const m = this.markers[i];
    if (this.journey) return this.journeyMarkers.has(i);
    if (this.focus !== null) return m.note === this.focus;
    if (this.month) return m.harvest.has(this.month);
    return true;
  }
  private journeyMarkers = new Set<number>();

  private drawMarkers(now: number, R: number, cx: number, cy: number) {
    const { ctx, colors: C } = this;
    // Sized to the globe, so phones get small paintings and zooming in grows them.
    const base = clamp(R * 0.034, 7.5, 32);
    type P = { i: number; ax: number; ay: number; x: number; y: number; r: number; z: number; lit: boolean; grow: number };
    const list: P[] = [];
    for (let i = 0; i < this.markers.length; i++) {
      const [x, y, z] = this.toView(this.markers[i].at);
      if (z < 0.04) continue;
      const age = this.reduced ? 1 : clamp((now - this.born - 500 - this.order[i] * 14) / 650, 0, 1);
      if (age <= 0) continue;
      const lit = this.lit(i);
      const depth = 0.55 + 0.45 * z;
      const sel = i === this.selected ? 1.4 : i === this.hover ? 1.22 : 1;
      const r = (lit ? base * depth * sel : 3.2) * easeOutBack(age);
      list.push({ i, ax: cx + x * R, ay: cy + y * R, x: cx + x * R, y: cy + y * R, r, z, lit, grow: age });
    }
    // Spread overlapping markers into a little bouquet around their places.
    const big = list.filter((p) => p.lit);
    for (let it = 0; it < 4; it++) {
      for (let a = 0; a < big.length; a++) for (let b = a + 1; b < big.length; b++) {
        const A = big[a], B = big[b];
        let dx = B.x - A.x, dy = B.y - A.y;
        const min = (A.r + B.r) * 0.92;
        let d = Math.hypot(dx, dy);
        if (d >= min) continue;
        if (d < 0.01) { const t = (A.i * 2.39996) % (Math.PI * 2); dx = Math.cos(t); dy = Math.sin(t); d = 1; }
        const push = (min - d) / 2;
        A.x -= (dx / d) * push; A.y -= (dy / d) * push;
        B.x += (dx / d) * push; B.y += (dy / d) * push;
      }
    }
    // Dim ones first, then the lit ones back to front, the selected one last.
    list.sort((a, b) => Number(a.lit) - Number(b.lit) || Number(a.i === this.selected) - Number(b.i === this.selected) || a.z - b.z);
    this.drawn = [];
    const pulse = 0.5 + 0.5 * Math.sin(now / 420);
    for (const p of list) {
      const m = this.markers[p.i];
      if (!p.lit) {
        ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fillStyle = withAlpha(C.ink, 0.28 * p.z); ctx.fill();
        continue;
      }
      // Stem back to the true place when the bouquet moved it.
      if (Math.hypot(p.x - p.ax, p.y - p.ay) > 3) {
        ctx.beginPath(); ctx.moveTo(p.ax, p.ay); ctx.lineTo(p.x, p.y);
        ctx.strokeStyle = withAlpha(C.ink, 0.35); ctx.lineWidth = 1; ctx.stroke();
        ctx.beginPath(); ctx.arc(p.ax, p.ay, 1.8, 0, Math.PI * 2); ctx.fillStyle = C.ink; ctx.fill();
      }
      if (this.month && !this.journey && this.focus === null) {
        ctx.beginPath(); ctx.arc(p.x, p.y, p.r * (1.35 + 0.25 * pulse), 0, Math.PI * 2);
        ctx.fillStyle = withAlpha(m.color, 0.35 + 0.2 * (1 - pulse)); ctx.fill();
      }
      ctx.beginPath(); ctx.arc(p.x, p.y + p.r * 0.18, p.r * 1.02, 0, Math.PI * 2);
      ctx.fillStyle = withAlpha("#000000", 0.16); ctx.fill();
      const s = this.sprites[m.note];
      ctx.globalAlpha = clamp(p.grow * 1.4, 0, 1) * (0.55 + 0.45 * clamp(p.z * 3, 0, 1));
      if (s) ctx.drawImage(s, p.x - p.r, p.y - p.r, p.r * 2, p.r * 2);
      else { ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fillStyle = m.color; ctx.fill(); }
      ctx.globalAlpha = 1;
      if (p.i === this.selected) {
        ctx.beginPath(); ctx.arc(p.x, p.y, p.r + 3, 0, Math.PI * 2);
        ctx.strokeStyle = C.ink; ctx.lineWidth = 2; ctx.stroke();
      }
      this.drawn.push({ i: p.i, x: p.x, y: p.y, r: p.r });
    }
  }

  private drawJourney(now: number, R: number, cx: number, cy: number) {
    const { ctx, colors: C } = this;
    const j = this.journey!;
    const STEP = 170, RUN = 1500;
    j.arcs.forEach((a, k) => {
      const t = clamp((now - j.t0 - k * STEP) / RUN, 0, 1);
      if (t <= 0) return;
      const interp = geoInterpolate(a.from, j.home);
      const dist = geoDistance(a.from, j.home);
      const H = 0.03 + 0.2 * (dist / Math.PI);
      const N = 72, upto = Math.max(1, Math.round(easeInOut(t) * N));
      ctx.beginPath();
      let pen = false, hx = 0, hy = 0;
      for (let n = 0; n <= upto; n++) {
        const u = n / N;
        const [x, y, z] = this.toView(interp(u) as [number, number]);
        const lift = 1 + H * Math.sin(Math.PI * u);
        const px = cx + x * R * lift, py = cy + y * R * lift;
        const hidden = z < 0 && Math.hypot(x * lift, y * lift) < 1;
        if (hidden) { pen = false; continue; }
        if (pen) ctx.lineTo(px, py); else ctx.moveTo(px, py);
        pen = true; hx = px; hy = py;
      }
      ctx.strokeStyle = withAlpha(C.paper, 0.9); ctx.lineWidth = 4.5; ctx.lineCap = "round"; ctx.stroke();
      ctx.strokeStyle = mix(a.color, C.ink, 0.25); ctx.lineWidth = 2; ctx.stroke();
      if (t < 1 && pen) {
        ctx.beginPath(); ctx.arc(hx, hy, 4, 0, Math.PI * 2); ctx.fillStyle = mix(a.color, C.ink, 0.25); ctx.fill();
      }
    });
    // Home: where every arc lands.
    const [x, y, z] = this.toView(j.home);
    if (z > 0) {
      const px = cx + x * R, py = cy + y * R;
      const arrived = clamp((now - j.t0 - j.arcs.length * STEP - RUN + 300) / 500, 0, 1);
      ctx.beginPath(); ctx.arc(px, py, 7 + 6 * easeOutBack(arrived), 0, Math.PI * 2);
      ctx.fillStyle = withAlpha(C.ink, 0.12); ctx.fill();
      ctx.beginPath(); ctx.arc(px, py, 6, 0, Math.PI * 2);
      ctx.fillStyle = C.ink; ctx.fill();
      ctx.strokeStyle = C.paper; ctx.lineWidth = 2; ctx.stroke();
      this.pill(j.city, "", px, py - 16, true);
    }
  }

  private drawLabels(R: number) {
    const show = this.hover >= 0 ? this.hover : this.selected;
    if (show === null || show < 0) return;
    const d = this.drawn.find((x) => x.i === show);
    if (!d) return;
    const m = this.markers[show];
    this.pill(m.label, m.sublabel, d.x, d.y - d.r - 8, false);
    void R;
  }

  /** A label in a rounded pill, centred above (x, y). */
  private pill(title: string, sub: string, x: number, y: number, strong: boolean) {
    const { ctx, colors: C } = this;
    ctx.font = `600 13px ${C.font}`;
    const tw = ctx.measureText(title).width;
    ctx.font = `400 12px ${C.font}`;
    const sw = sub ? ctx.measureText(sub).width + 6 : 0;
    const W = tw + sw + 20, H = 26;
    let left = x - W / 2;
    left = clamp(left, 6, this.w - W - 6);
    const top = Math.max(6, y - H);
    ctx.beginPath(); roundRect(ctx, left, top, W, H, H / 2);
    ctx.fillStyle = strong ? C.ink : C.paper; ctx.fill();
    if (!strong) { ctx.strokeStyle = C.line; ctx.lineWidth = 1; ctx.stroke(); }
    ctx.textBaseline = "middle";
    ctx.font = `600 13px ${C.font}`;
    ctx.fillStyle = strong ? C.paper : C.ink;
    ctx.fillText(title, left + 10, top + H / 2 + 0.5);
    if (sub) {
      ctx.font = `400 12px ${C.font}`;
      ctx.fillStyle = strong ? C.paper : C.mute;
      ctx.fillText(sub, left + 10 + tw + 6, top + H / 2 + 0.5);
    }
  }

  /** Each note's painting, cut into a circle with a paper rim, ready to stamp. */
  private loadSprites() {
    const notes = new Map<number, Marker>();
    for (const m of this.markers) if (!notes.has(m.note)) notes.set(m.note, m);
    const SIZE = 96;
    for (const [note, m] of notes) {
      const c = document.createElement("canvas");
      c.width = c.height = SIZE;
      const g = c.getContext("2d")!;
      const paint = (img?: HTMLImageElement) => {
        g.clearRect(0, 0, SIZE, SIZE);
        g.beginPath(); g.arc(SIZE / 2, SIZE / 2, SIZE / 2, 0, Math.PI * 2);
        g.fillStyle = "#fffdf8"; g.fill();
        g.save();
        g.beginPath(); g.arc(SIZE / 2, SIZE / 2, SIZE / 2 - 6, 0, Math.PI * 2); g.clip();
        g.fillStyle = m.color; g.fillRect(0, 0, SIZE, SIZE);
        if (img) g.drawImage(img, -4, -4, SIZE + 8, SIZE + 8);
        else {
          g.fillStyle = "#1d1c1a"; g.font = `500 44px ${this.colors.font}`;
          g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(m.initial, SIZE / 2, SIZE / 2 + 2);
        }
        g.restore();
        this.sprites[note] = c;
      };
      paint();
      if (m.art) {
        const img = new Image();
        img.decoding = "async";
        img.onload = () => paint(img);
        img.src = m.art;
      }
    }
  }
}

function centroid(pts: [number, number][]): [number, number] {
  let x = 0, y = 0, z = 0;
  for (const [l, p] of pts) {
    x += Math.cos(p * RAD) * Math.cos(l * RAD); y += Math.cos(p * RAD) * Math.sin(l * RAD); z += Math.sin(p * RAD);
  }
  return [Math.atan2(y, x) / RAD, Math.atan2(z, Math.hypot(x, y)) / RAD];
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}

/** Colours arrive as rgb() from the theme probe, or as hex from the tokens. */
function rgb(c: string): [number, number, number] {
  if (c.startsWith("#")) {
    const n = c.length === 4 ? c.slice(1).split("").map((d) => d + d).join("") : c.slice(1, 7);
    return [parseInt(n.slice(0, 2), 16), parseInt(n.slice(2, 4), 16), parseInt(n.slice(4, 6), 16)];
  }
  const m = c.match(/[\d.]+/g) ?? ["0", "0", "0"];
  return [Number(m[0]), Number(m[1]), Number(m[2])];
}
const withAlpha = (c: string, a: number) => { const [r, g, b] = rgb(c); return `rgba(${r},${g},${b},${a})`; };
const mix = (a: string, b: string, t: number) => {
  const A = rgb(a), B = rgb(b);
  return `rgb(${A.map((v, i) => Math.round(v + (B[i] - v) * t)).join(",")})`;
};
