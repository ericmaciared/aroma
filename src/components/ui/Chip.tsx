"use client";
import Image from "next/image";
import Link from "next/link";
import { useId, useState, type ReactNode, type SyntheticEvent } from "react";
import { accordColor, type AccordKey } from "@/design/tokens";
import styles from "./Chip.module.css";

type Props = { accord?: AccordKey; children: ReactNode; pressed?: boolean; onToggle?: () => void; href?: string; art?: string | null; detail?: ReactNode };

/** The widest a chip's detail gets, as in the stylesheet. */
const TIP_WIDTH = 260;

/**
 * A note or accord, tinted with its family colour. Pass onToggle to make it a filter toggle, or href to make it a link (pressed marks the current one).
 * Pass art (a note illustration URL) to lead with the note's gouache painting.
 * Pass detail with href for more information on hover or keyboard focus; a dotted line under the name says there is some.
 */
export function Chip({ accord, children: name, pressed, onToggle, href, art, detail }: Props) {
  const tip = useId();
  const [fromEnd, setFromEnd] = useState(false);
  /** Near the right edge the detail opens to the left instead. */
  const place = (e: SyntheticEvent<HTMLElement>) => setFromEnd(e.currentTarget.getBoundingClientRect().left + TIP_WIDTH > document.documentElement.clientWidth);
  const children = detail ? <span className={styles.more}>{name}</span> : name;
  const style = accord ? { background: accordColor(accord) } : undefined;
  const content = art ? <><ChipArt src={art} />{children}</> : children;
  const withArt = art ? styles.withArt : "";
  if (href) {
    const link = (
      <Link href={href} className={`${styles.chip} ${styles.toggle} ${styles.link} ${accord ? "" : styles.plain} ${withArt}`} style={style} aria-current={pressed ? "page" : undefined} aria-describedby={detail ? tip : undefined}>
        {content}
      </Link>
    );
    return detail ? <span className={styles.withTip} data-from-end={fromEnd || undefined} onPointerEnter={place} onFocus={place}>{link}<span role="tooltip" id={tip} className={styles.tip}>{detail}</span></span> : link;
  }
  if (onToggle)
    return (
      <button type="button" className={`${styles.chip} ${styles.toggle} ${withArt}`} style={style} aria-pressed={!!pressed} onClick={onToggle}>
        {content}
      </button>
    );
  return <span className={`${styles.chip} ${accord ? "" : styles.plain} ${withArt}`} style={style}>{content}</span>;
}

/** A note's painting. A soft tinted dot holds its place until it loads, then the painting fades in. */
function ChipArt({ src }: { src: string }) {
  const [loaded, setLoaded] = useState(false);
  return (
    <span className={styles.artSlot} data-loaded={loaded || undefined}>
      <Image src={src} alt="" width={40} height={40} unoptimized className={`${styles.art} fade-in`} data-loaded={loaded || undefined}
        ref={(img) => { if (img?.complete && img.naturalWidth) setLoaded(true); }} onLoad={() => setLoaded(true)} />
    </span>
  );
}
