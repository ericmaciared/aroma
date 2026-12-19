"use client";
import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import { accordColor, accordLabel, type AccordKey } from "@/design/tokens";
import { WHEEL } from "@/lib/catalog/map";
import styles from "./AccordMenu.module.css";

const COLS = 2;

/**
 * A button that opens a panel of accord swatches, in wheel order. Accords already in
 * the blend are shown but can't be picked. Arrow keys move, Enter or Space picks,
 * Escape closes and returns focus to the button.
 */
export function AccordMenu({ value, taken, label, placeholder, onPick }: {
  value: AccordKey | null;
  taken: Set<AccordKey>;
  /** What the button is for, for screen readers: "Accord 2". */
  label: string;
  placeholder?: string;
  onPick: (k: AccordKey) => void;
}) {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const id = useId();
  const free = (k: AccordKey) => k === value || !taken.has(k);

  const show = () => {
    setActive(Math.max(0, value ? WHEEL.indexOf(value) : WHEEL.findIndex(free)));
    setOpen(true);
  };
  const close = (refocus = true) => { setOpen(false); if (refocus) button.current?.focus(); };
  const pick = (k: AccordKey) => { if (!free(k)) return; onPick(k); close(); };

  useEffect(() => {
    if (!open) return;
    list.current?.focus();
    const away = (e: PointerEvent) => { if (!root.current?.contains(e.target as Node)) close(false); };
    document.addEventListener("pointerdown", away);
    return () => document.removeEventListener("pointerdown", away);
  }, [open]);

  const onKey = (e: KeyboardEvent) => {
    const step: Record<string, number> = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: COLS, ArrowUp: -COLS };
    if (step[e.key] !== undefined) {
      e.preventDefault();
      // Skip accords already in the blend.
      setActive((i) => {
        let n = i;
        for (let t = 0; t < WHEEL.length; t++) {
          n = (n + step[e.key] + WHEEL.length) % WHEEL.length;
          if (free(WHEEL[n])) return n;
        }
        return i;
      });
    } else if (e.key === "Home" || e.key === "End") {
      e.preventDefault();
      const order = e.key === "Home" ? WHEEL : [...WHEEL].reverse();
      setActive(WHEEL.indexOf(order.find(free) ?? WHEEL[0]));
    } else if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      pick(WHEEL[active]);
    } else if (e.key === "Escape" || e.key === "Tab") {
      if (e.key === "Escape") e.preventDefault();
      close(e.key === "Escape");
    }
  };

  return (
    <div ref={root} className={styles.menu}>
      <button
        ref={button}
        type="button"
        className={styles.trigger}
        style={{ ["--c" as string]: value ? accordColor(value) : "transparent" }}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        aria-label={`${label}: ${value ? accordLabel(value) : placeholder ?? "none"}`}
        onClick={() => (open ? close() : show())}
        onKeyDown={(e) => { if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); show(); } }}
      >
        <span className={styles.swatch} data-empty={!value || undefined} aria-hidden />
        <span>{value ? accordLabel(value) : placeholder}</span>
        <svg className={styles.chevron} width="10" height="6" viewBox="0 0 10 6" aria-hidden><path d="M1 1l4 4 4-4" fill="none" stroke="currentColor" strokeWidth="1.5" /></svg>
      </button>

      {open && (
        <div
          ref={list}
          id={id}
          className={styles.panel}
          role="listbox"
          aria-label={label}
          tabIndex={-1}
          aria-activedescendant={`${id}-${WHEEL[active]}`}
          onKeyDown={onKey}
        >
          {WHEEL.map((k, i) => (
            <div
              key={k}
              id={`${id}-${k}`}
              role="option"
              aria-selected={k === value}
              aria-disabled={!free(k) || undefined}
              className={styles.option}
              data-active={i === active || undefined}
              style={{ ["--c" as string]: accordColor(k), ["--i" as string]: i }}
              onPointerEnter={() => setActive(i)}
              onClick={() => pick(k)}
            >
              <span>{accordLabel(k)}</span>
              {k === value && <svg width="12" height="10" viewBox="0 0 12 10" aria-hidden><path d="M1 5l3.5 3.5L11 1" fill="none" stroke="currentColor" strokeWidth="1.6" /></svg>}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
