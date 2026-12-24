"use client";
import { usePathname } from "next/navigation";
import { ViewTransition } from "react";
import { BottleSilhouette, CardBottle, rememberedBottle, rememberedField } from "@/components/ui";
import fieldStyles from "@/components/ui/ScentField.module.css";
import styles from "./perfume.module.css";

/**
 * The perfume page's bottle field while the page loads. When you came from a card, it takes that
 * card's colours and its morph name, so the card grows straight into it; otherwise it's a plain ghost.
 */
export function SkeletonField() {
  const slug = decodeURIComponent(usePathname().split("/")[2] ?? "");
  const bg = rememberedField(slug);
  if (!bg) return <GhostField />;
  const bottle = rememberedBottle(slug);
  return (
    <ViewTransition name={`field-${slug}`} share="morph" default="none">
      <div className={`${fieldStyles.field} ${styles.field}`}>
        <div className={`${fieldStyles.layer} drift`} style={{ background: bg }} aria-hidden />
        {bottle ? <CardBottle src={bottle} className={styles.bottle} /> : <BottleSilhouette variant="ghost" />}
      </div>
    </ViewTransition>
  );
}

/** A grey field with a breathing bottle, for when the colours aren't known. */
export function GhostField() {
  return <div className={`${styles.field} ${styles.ghostField}`}><BottleSilhouette variant="ghost" onLine /></div>;
}
