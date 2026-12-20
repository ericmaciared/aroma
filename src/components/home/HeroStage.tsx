"use client";
import Link from "next/link";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { BottleImage } from "@/components/ui";
import styles from "./HeroStage.module.css";

export type HeroSlide = { slug: string; name: string; house: string; year: number | null; image: string; field: string; accent: string };

const HOLD_MS = 6500;

/**
 * The home page's opening: one perfume at a time, large, on its own colour field.
 * Cycles through the slides (pauses on hover, focus, a hidden tab and reduced motion),
 * and the bottle leans gently away from the pointer.
 */
export function HeroStage({ slides, children }: { slides: HeroSlide[]; children: ReactNode }) {
  const [active, setActive] = useState(0);
  const [paused, setPaused] = useState(false);
  const stage = useRef<HTMLElement>(null);

  useEffect(() => {
    if (paused || slides.length < 2 || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const id = setInterval(() => { if (!document.hidden) setActive((i) => (i + 1) % slides.length); }, HOLD_MS);
    return () => clearInterval(id);
  }, [paused, slides.length]);

  useEffect(() => {
    const el = stage.current;
    if (!el || !matchMedia("(hover: hover) and (prefers-reduced-motion: no-preference)").matches) return;
    let frame = 0;
    const onMove = (e: PointerEvent) => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const r = el.getBoundingClientRect();
        el.style.setProperty("--mx", ((e.clientX - r.left) / r.width - 0.5).toFixed(3));
        el.style.setProperty("--my", ((e.clientY - r.top) / r.height - 0.5).toFixed(3));
      });
    };
    const onLeave = () => { el.style.setProperty("--mx", "0"); el.style.setProperty("--my", "0"); };
    el.addEventListener("pointermove", onMove);
    el.addEventListener("pointerleave", onLeave);
    return () => { cancelAnimationFrame(frame); el.removeEventListener("pointermove", onMove); el.removeEventListener("pointerleave", onLeave); };
  }, []);

  const current = slides[active];
  return (
    <section
      ref={stage}
      className={styles.stage}
      aria-roledescription="carousel"
      aria-label="Featured perfumes"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
    >
      <div className={`${styles.fields} drift`} aria-hidden>
        {slides.map((s, i) => <div key={s.slug} className={styles.layer} data-on={i === active || undefined} style={{ background: s.field }} />)}
      </div>

      <div className={styles.inner}>
        <div className={styles.copy}>{children}</div>

        <div className={styles.bottles}>
          {slides.map((s, i) => (
            <Link key={s.slug} href={`/perfume/${s.slug}`} prefetch className={styles.bottle} data-on={i === active || undefined}
              tabIndex={i === active ? 0 : -1} aria-hidden={i !== active} aria-label={`${s.name} by ${s.house}`}>
              <BottleImage src={s.image} initial={s.house.charAt(0)} alt="" width={720} height={900} priority={i === 0} sizes="(max-width: 800px) 80vw, 40vw" />
            </Link>
          ))}
        </div>
      </div>

      <div className={styles.caption}>
        <Link href={`/perfume/${current.slug}`} prefetch className={styles.now} aria-live="polite">
          <span className="label">{current.house}{current.year ? ` · ${current.year}` : ""}</span>
          <span className={styles.name}>{current.name}</span>
        </Link>
        <div className={styles.dots} role="tablist" aria-label="Choose a perfume">
          {slides.map((s, i) => (
            <button key={s.slug} type="button" role="tab" aria-selected={i === active} aria-label={s.name}
              className={styles.dot} style={{ ["--accent" as string]: s.accent }} onClick={() => setActive(i)}>
              <i data-run={(i === active && !paused) || undefined} style={{ animationDuration: `${HOLD_MS}ms` }} />
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}
