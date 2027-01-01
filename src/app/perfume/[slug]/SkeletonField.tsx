"use client";
import { usePathname } from "next/navigation";
import { ViewTransition } from "react";
import { BottleSilhouette, CardBottle, rememberedBottle, rememberedField } from "@/components/ui";
import styles from "./perfume.module.css";

/**
 * The top of the perfume page while it loads. When you came from a card, it takes that card's colours, its bottle and their
 * morph names, so the card grows straight into it. Otherwise, or when `plain`, it's a grey ghost.
 */
export function SkeletonField({ plain }: { plain?: boolean }) {
  return plain ? <Ghost /> : <Remembered />;
}

function Remembered() {
  const slug = decodeURIComponent(usePathname().split("/")[2] ?? "");
  const field = rememberedField(slug);
  if (!field) return <Ghost />;
  return <Ghost slug={slug} field={field} bottle={rememberedBottle(slug)} />;
}

function Ghost({ slug, field, bottle }: { slug?: string; field?: string; bottle?: string }) {
  const line = (width: string, height: string | number) => <i className={`${styles.ghostLine} pulse`} style={{ width, height }} />;
  const back = <div className={`${styles.field} ${field ? "" : styles.ghostHero}`} style={field ? { background: field } : undefined} />;
  const stand = <div className={styles.stand}>{bottle ? <CardBottle src={bottle} className={styles.bottle} /> : <BottleSilhouette variant="ghost" />}</div>;
  return (
    <div className={styles.hero}>
      {slug ? <ViewTransition name={`field-${slug}`} share="morph-field" default="none">{back}</ViewTransition> : back}
      {line("180px", 14)}
      {line("min(70%, 560px)", "clamp(56px, 13vw, 180px)")}
      {line("280px", 30)}
      {slug ? <ViewTransition name={`bottle-${slug}`} share="morph-bottle" default="none">{stand}</ViewTransition> : stand}
      <div className={styles.actions}><i className={`${styles.ghostPill} pulse`} /><i className={`${styles.ghostPill} pulse`} /></div>
    </div>
  );
}
