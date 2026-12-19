"use client";
import type { ReactNode } from "react";
import { accordColor, type AccordKey } from "@/design/tokens";
import styles from "./Chip.module.css";

type Props = { accord?: AccordKey; children: ReactNode; pressed?: boolean; onToggle?: () => void };

/** A note or accord, tinted with its family colour. Pass onToggle to make it a filter toggle. */
export function Chip({ accord, children, pressed, onToggle }: Props) {
  const style = accord ? { background: accordColor(accord) } : undefined;
  if (onToggle)
    return (
      <button type="button" className={`${styles.chip} ${styles.toggle}`} style={style} aria-pressed={!!pressed} onClick={onToggle}>
        {children}
      </button>
    );
  return <span className={`${styles.chip} ${accord ? "" : styles.plain}`} style={style}>{children}</span>;
}
