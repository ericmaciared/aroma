"use client";
import Link from "next/link";
import type { ReactNode } from "react";
import { accordColor, type AccordKey } from "@/design/tokens";
import styles from "./Chip.module.css";

type Props = { accord?: AccordKey; children: ReactNode; pressed?: boolean; onToggle?: () => void; href?: string };

/** A note or accord, tinted with its family colour. Pass onToggle to make it a filter toggle, or href to make it a link (pressed marks the current one). */
export function Chip({ accord, children, pressed, onToggle, href }: Props) {
  const style = accord ? { background: accordColor(accord) } : undefined;
  if (href)
    return (
      <Link href={href} className={`${styles.chip} ${styles.toggle} ${styles.link} ${accord ? "" : styles.plain}`} style={style} aria-current={pressed ? "page" : undefined}>
        {children}
      </Link>
    );
  if (onToggle)
    return (
      <button type="button" className={`${styles.chip} ${styles.toggle}`} style={style} aria-pressed={!!pressed} onClick={onToggle}>
        {children}
      </button>
    );
  return <span className={`${styles.chip} ${accord ? "" : styles.plain}`} style={style}>{children}</span>;
}
