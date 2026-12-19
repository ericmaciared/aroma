"use client";
import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { accordColor, type AccordKey } from "@/design/tokens";
import styles from "./Chip.module.css";

type Props = { accord?: AccordKey; children: ReactNode; pressed?: boolean; onToggle?: () => void; href?: string; art?: string | null };

/**
 * A note or accord, tinted with its family colour. Pass onToggle to make it a filter toggle, or href to make it a link (pressed marks the current one).
 * Pass art (a note illustration URL) to lead with the note's gouache painting.
 */
export function Chip({ accord, children, pressed, onToggle, href, art }: Props) {
  const style = accord ? { background: accordColor(accord) } : undefined;
  const content = art ? <><Image src={art} alt="" width={40} height={40} className={styles.art} />{children}</> : children;
  const withArt = art ? styles.withArt : "";
  if (href)
    return (
      <Link href={href} className={`${styles.chip} ${styles.toggle} ${styles.link} ${accord ? "" : styles.plain} ${withArt}`} style={style} aria-current={pressed ? "page" : undefined}>
        {content}
      </Link>
    );
  if (onToggle)
    return (
      <button type="button" className={`${styles.chip} ${styles.toggle} ${withArt}`} style={style} aria-pressed={!!pressed} onClick={onToggle}>
        {content}
      </button>
    );
  return <span className={`${styles.chip} ${accord ? "" : styles.plain} ${withArt}`} style={style}>{content}</span>;
}
