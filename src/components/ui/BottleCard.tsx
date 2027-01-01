import Link from "next/link";
import { ViewTransition } from "react";
import type { FieldInput } from "@/design/field";
import { BottleImage, BottleSilhouette } from "./Bottle";
import { ScentField } from "./ScentField";
import styles from "./BottleCard.module.css";

type Props = FieldInput & { href: string; name: string; house: string; image: string | null; priority?: boolean; feature?: boolean; meta?: string; reveal?: number };

/** A perfume in a grid: its bottle standing on its colour field. Its field and its bottle each move to their place on the perfume page (shared view transitions). */
/** `feature` makes it the large lead card of an editorial grid (spans two columns and rows). */
export function BottleCard({ href, name, house, image, priority, feature, meta, reveal, ...field }: Props) {
  return (
    <Link href={href} prefetch className={`${styles.card} ${feature ? styles.feature : ""} ${reveal !== undefined ? "rise" : ""}`} style={reveal !== undefined ? { ["--i" as string]: reveal } : undefined}>
      <ViewTransition name={`field-${field.seed}`} share="morph-field" default="none">
        <ScentField {...field} className={styles.field}>
          <ViewTransition name={`bottle-${field.seed}`} share="morph-bottle" default="none"><div className={styles.stand}><BottleImage key={image ?? "none"} className={styles.bottle} src={image} initial={house.charAt(0)} alt="" width={720} height={900} sizes={feature ? "(max-width: 700px) 100vw, 50vw" : "(max-width: 700px) 50vw, 25vw"} priority={priority} /></div></ViewTransition>
        </ScentField>
      </ViewTransition>
      <span className={styles.meta}>
        <span className={`${styles.house} label`}>{house}{meta ? <span className={styles.extra}> · {meta}</span> : null}</span>
        <span className={styles.name}>{name}</span>
      </span>
    </Link>
  );
}

/** A card-shaped placeholder while a grid loads. */
export function BottleCardSkeleton() {
  return (
    <div className={styles.card} aria-hidden>
      <div className={`${styles.field} ${styles.ghost}`}><BottleSilhouette variant="ghost" onLine /></div>
      <span className={styles.meta}>
        <i className={`${styles.line} pulse`} style={{ width: "30%" }} />
        <i className={`${styles.line} ${styles.lineBig} pulse`} style={{ width: "70%" }} />
      </span>
    </div>
  );
}
