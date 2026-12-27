"use client";
import Link from "next/link";
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type MouseEvent, type PointerEvent } from "react";
import { scentField } from "@/design/field";
import { BottleImage, BottleSilhouette } from "@/components/ui";
import type { Similar, Suggestion } from "@/lib/catalog";
import { Comparison } from "./Comparison";
import { calm, countUp, spark } from "./motion";
import styles from "./SimilarMap.module.css";

/** Above this width the first perfume stands beside the branches; below it, it's a bar above them. Same as in the CSS. */
const WIDE = "(min-width: 1101px)";
type Peek = { branch: number; pick: Suggestion; tap: boolean };

/**
 * One perfume with branches to similar ones, each labelled with how its perfumes differ. Lines grow to each branch as
 * it scrolls into view. Pointing at a perfume, or focusing it, compares the two; on a touch screen the first tap
 * does, with a button to open it.
 */
export function SimilarMap({ similar: { perfume, branches } }: { similar: Similar }) {
  const map = useRef<HTMLDivElement>(null);
  const hub = useRef<HTMLDivElement>(null);
  const lines = useRef<SVGSVGElement>(null);
  const card = useRef<HTMLDivElement>(null);
  const [peek, setPeek] = useState<Peek | null>(null);
  const [open, setOpen] = useState(false);
  const wasOpen = useRef(false);
  const leaf = useRef<HTMLElement | null>(null);
  const touch = useRef(false);
  const leaving = useRef<ReturnType<typeof setTimeout>>(undefined);

  /** Compares a suggestion with the first perfume. The pointer has to wait until its bottle has arrived; a tap doesn't. */
  const show = useCallback((el: HTMLElement, branch: number, pick: Suggestion, tap: boolean) => {
    if (!tap && !el.closest("[data-branch][data-ready]")) return;
    clearTimeout(leaving.current);
    leaf.current = el;
    setPeek({ branch, pick, tap });
    setOpen(true);
    const line = lines.current?.children[branch];
    if (line) spark(line as SVGGElement);
  }, []);
  const hide = useCallback(() => { clearTimeout(leaving.current); setOpen(false); }, []);
  /** A short wait, so moving to the next bottle carries the comparison along instead of closing it. */
  const leave = () => { clearTimeout(leaving.current); leaving.current = setTimeout(hide, 90); };

  // Lines follow the first perfume, which stays in place while the branches scroll.
  useEffect(() => {
    const draw = () => {
      if (!map.current || !hub.current || !lines.current) return;
      const o = map.current.getBoundingClientRect();
      const h = hub.current.getBoundingClientRect();
      const bottle = hub.current.firstElementChild!.getBoundingClientRect();
      const wide = matchMedia(WIDE).matches;
      map.current.querySelectorAll("[data-branch] h2").forEach((title, i) => {
        const g = lines.current!.children[i] as SVGGElement;
        const t = title.getBoundingClientRect();
        const [x2, y2] = [t.left - 10 - o.left, t.top + (wide ? t.height / 2 : 17) - o.top];
        let d = "";
        if (wide) {
          const [x1, y1] = [bottle.right + 4 - o.left, bottle.top + bottle.height * 0.55 - o.top];
          const bend = (x2 - x1) * 0.55;
          d = `M${x1} ${y1}C${x1 + bend} ${y1} ${x2 - bend} ${y2} ${x2} ${y2}`;
        } else {
          const [x1, y1] = [bottle.left + 8 - o.left, h.bottom - o.top];
          if (y2 > y1 + 6) d = `M${x1} ${y1}V${Math.max(y1, y2 - 18)}Q${x1} ${y2} ${x2} ${y2}`;
        }
        g.children[0].setAttribute("d", d);
        g.children[1].setAttribute("cx", String(x2));
        g.children[1].setAttribute("cy", String(y2));
        g.style.visibility = d ? "" : "hidden";
      });
    };
    draw();
    const sized = new ResizeObserver(draw);
    sized.observe(map.current!);
    sized.observe(hub.current!);
    addEventListener("scroll", draw, { passive: true });
    return () => { sized.disconnect(); removeEventListener("scroll", draw); };
  }, []);

  // Each branch grows when it comes into view: the line, then its label, then the bottles one by one.
  useEffect(() => {
    const timers: ReturnType<typeof setTimeout>[] = [];
    let first = true;
    const settle = (el: HTMLElement) => {
      el.dataset.ready = "";
      // The pointer may already be resting on a bottle: treat it as if it had just arrived.
      const at = matchMedia("(hover: hover)").matches && el.querySelector<HTMLElement>("a:hover, a:focus-visible");
      if (at) at.dispatchEvent(new CustomEvent("arrive"));
    };
    const grow = new IntersectionObserver((seen) => {
      seen.filter((e) => e.isIntersecting).forEach((e, k) => {
        const el = e.target as HTMLElement;
        grow.unobserve(el);
        const line = lines.current?.children[Number(el.dataset.branch)] as SVGGElement | undefined;
        const wait = (first ? 250 : 0) + k * 170;
        for (const x of [el, line]) { x?.style.setProperty("--wait", `${wait}ms`); x?.setAttribute("data-in", ""); }
        countUp(el, wait + 550);
        timers.push(setTimeout(() => settle(el), calm() ? 0 : wait + 1250));
      });
      first = false;
    }, { rootMargin: "0px 0px -12% 0px" });
    map.current!.querySelectorAll<HTMLElement>("[data-branch]").forEach((el) => ("in" in el.dataset ? settle(el) : grow.observe(el)));
    return () => { grow.disconnect(); timers.forEach(clearTimeout); clearTimeout(leaving.current); };
  }, []);

  // Place the comparison above its perfume, or below when there's no room, and inside the window.
  useLayoutEffect(() => {
    const el = card.current;
    if (!open || !el || !peek) { wasOpen.current = false; return; }
    el.toggleAttribute("data-glide", wasOpen.current);
    wasOpen.current = true;
    if (!peek.tap && leaf.current) {
      const at = leaf.current.getBoundingClientRect();
      const o = map.current!.getBoundingClientRect();
      const [w, h] = [el.offsetWidth, el.offsetHeight];
      const below = at.top - h < 76;
      el.style.left = `${Math.max(12, Math.min(document.documentElement.clientWidth - w - 12, at.left + at.width / 2 - w / 2)) - o.left}px`;
      el.style.top = `${(below ? at.bottom + 8 : at.top - h - 8) - o.top}px`;
      el.style.setProperty("--grow-from", below ? "top" : "bottom");
    }
    countUp(el);
  }, [peek, open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") hide(); };
    addEventListener("keydown", onKey);
    return () => removeEventListener("keydown", onKey);
  }, [open, hide]);

  const onLeaf = (branch: number, pick: Suggestion) => ({
    ref: (el: HTMLAnchorElement | null) => {
      if (!el) return;
      const arrive = () => show(el, branch, pick, false);
      el.addEventListener("arrive", arrive);
      return () => el.removeEventListener("arrive", arrive);
    },
    onPointerDown: (e: PointerEvent) => { touch.current = e.pointerType !== "mouse"; },
    onPointerEnter: (e: PointerEvent<HTMLElement>) => { if (e.pointerType === "mouse") show(e.currentTarget, branch, pick, false); },
    onPointerLeave: (e: PointerEvent) => { if (e.pointerType === "mouse") leave(); },
    onFocus: (e: { currentTarget: HTMLElement }) => { if (!touch.current && e.currentTarget.matches(":focus-visible")) show(e.currentTarget, branch, pick, false); },
    onBlur: () => { if (!peek?.tap) hide(); },
    onClick: (e: MouseEvent<HTMLElement>) => {
      const compared = open && peek?.pick === pick;
      const tapped = touch.current;
      touch.current = false;
      if (tapped && !compared && !e.metaKey && !e.ctrlKey) { e.preventDefault(); show(e.currentTarget, branch, pick, true); }
      else hide();
    },
  });

  return (
    <div ref={map} className={styles.map} data-peeking={open || undefined}
      onClick={(e) => { if (open && !(e.target as Element).closest("a, [data-comparison]")) hide(); }}>
      <svg ref={lines} className={styles.lines} aria-hidden>
        {branches.map((b, i) => <g key={b.title} data-on={(open && peek?.branch === i) || undefined}><path pathLength="1" /><circle r="4" /></g>)}
      </svg>

      <div className={styles.first}>
        <div ref={hub} className={styles.hub}>
          <Bottle p={{ ...perfume, house: perfume.house.name }} priority />
          <div>
            <p>If you like</p>
            <h1>{perfume.name}</h1>
            <p>{perfume.house.name}</p>
          </div>
        </div>
      </div>

      <div className={styles.branches}>
        {branches.map((b, i) => (
          <section key={b.title} className={styles.branch} data-branch={i}>
            <div className={styles.label}>
              <h2><span>{b.title}</span></h2>
              <p>{b.line}</p>
            </div>
            <ul className={styles.picks}>
              {b.picks.map((p, j) => (
                <li key={p.slug} style={{ "--j": j } as CSSProperties}>
                  <Link href={`/perfume/${p.slug}`} className={styles.pick} data-hot={(open && peek?.pick === p) || undefined} {...onLeaf(i, p)}>
                    <Bottle p={p} />
                    <b>{p.name}</b>
                    <small>{p.house}</small>
                    <span className={styles.alike}><span data-count={p.alike}>{p.alike}</span>% alike</span>
                    <span className="sr-only">{p.words}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>

      {peek && (
        <div ref={card} className={styles.card} data-comparison data-open={open || undefined} data-tap={peek.tap || undefined} aria-hidden={!peek.tap || !open} inert={!open}>
          <Comparison key={peek.pick.slug} from={perfume.name} to={peek.pick} open={peek.tap ? hide : undefined} />
        </div>
      )}
    </div>
  );
}

type Bottled = Pick<Suggestion, "slug" | "name" | "house" | "image" | "accords">;

/** A bottle with no card behind it. Its hidden colour field lets the perfume page load in the right colours. */
function Bottle({ p, priority }: { p: Bottled; priority?: boolean }) {
  return (
    <span className={styles.bottle}>
      <span hidden data-field-layer style={{ background: scentField({ accords: p.accords, seed: p.slug }) }} />
      <BottleImage src={p.image} initial={p.house.charAt(0)} alt="" width={720} height={900} sizes={priority ? "(max-width: 1100px) 64px, 330px" : "(max-width: 1100px) 30vw, 180px"} priority={priority} />
    </span>
  );
}

/** The map's shape while a perfume's suggestions are worked out for the first time. */
export function SimilarSkeleton() {
  return (
    <div className={styles.map} role="status" aria-label="Finding similar perfumes">
      <div className={styles.first}><div className={styles.hub}><span className={styles.bottle}><BottleSilhouette variant="ghost" onLine /></span><p>Finding perfumes close to it</p></div></div>
    </div>
  );
}
