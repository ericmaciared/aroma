"use client";
import Image from "next/image";
import { useState, type ComponentProps } from "react";
import { hasSizes } from "@/lib/image-loader";
import { rememberedBottle } from "./FieldMemory";
import styles from "./Bottle.module.css";

/*
 * A generic bottle in a 4:5 box, matching the bottle cut-outs: a cap, a short neck and a wide body,
 * standing in the middle of the frame with a little floor shadow.
 */
const CAP = { x: 41, y: 20, width: 18, height: 19, rx: 3 };
const NECK = { x: 45.5, y: 38, width: 9, height: 7 };
const BODY = { x: 28, y: 44, width: 44, height: 58, rx: 9 };

type SilhouetteProps = { variant: "ghost" | "empty"; initial?: string; onLine?: boolean; done?: boolean; className?: string };

/** A drawn bottle: `ghost` breathes while an image loads, `empty` stands in for a perfume with no image. */
export function BottleSilhouette({ variant, initial, onLine, done, className }: SilhouetteProps) {
  const cls = [styles.silhouette, styles[variant], onLine ? styles.onLine : "", className].filter(Boolean).join(" ");
  if (variant === "ghost")
    return (
      <svg className={cls} viewBox="0 0 100 125" preserveAspectRatio="xMidYMid meet" aria-hidden data-done={done || undefined}>
        <g fill="currentColor">
          <rect {...CAP} />
          <rect {...NECK} />
          <rect {...BODY} />
        </g>
      </svg>
    );
  return (
    <svg className={cls} viewBox="0 0 100 125" preserveAspectRatio="xMidYMid meet" aria-hidden>
      <ellipse className={styles.shadow} cx="50" cy="104" rx="26" ry="2.6" />
      <rect className={styles.glass} {...BODY} />
      <rect className={styles.glass} {...NECK} />
      <rect className={styles.cap} {...CAP} />
      <rect className={styles.label} x="38" y="64" width="24" height="18" rx="1.5" />
      {initial && <text className={styles.initial} x="50" y="76" textAnchor="middle">{initial}</text>}
    </svg>
  );
}

/** The small, already loaded bottle of a clicked card, shown while the perfume page's own image loads. */
export function CardBottle({ src, className }: { src: string; className?: string }) {
  // eslint-disable-next-line @next/next/no-img-element -- the browser already has this exact file
  return <img src={src} alt="" aria-hidden className={className} />;
}

/** A small bottle on its own, with no shape while it loads. Shows its full-size file when its ready-made size is missing. */
export function PlainBottle({ src, alt, ...props }: Omit<ComponentProps<typeof Image>, "src"> & { src: string }) {
  const [full, setFull] = useState(!hasSizes(src));
  return (
    <Image key={full ? "full" : "sized"} {...props} src={src} alt={alt} unoptimized={full}
      ref={(img) => { if (img?.complete && !img.naturalWidth) setFull(true); }} onError={() => setFull(true)} />
  );
}

type ImageProps = Omit<ComponentProps<typeof Image>, "src"> & { src: string | null; initial?: string; cardOf?: string };

/**
 * A bottle cut-out on its colour field. A breathing bottle shape holds the spot until the image
 * has loaded, then the image fades in over it. With no image, or one that fails, it shows the
 * empty bottle instead. Cached images (already complete on mount) show at once. With `cardOf`, a perfume's
 * slug, the bottle from the card that was clicked holds the spot instead of the shape. A bottle whose
 * ready-made size is missing shows its full-size file.
 */
export function BottleImage({ src, initial, cardOf, className, alt, unoptimized, ...props }: ImageProps) {
  const [state, setState] = useState<"loading" | "loaded" | "failed">(src ? "loading" : "failed");
  const [full, setFull] = useState(unoptimized || !src || !hasSizes(src));
  const failed = () => (full ? setState("failed") : setFull(true));
  const [card] = useState(() => (cardOf ? rememberedBottle(cardOf) : undefined));
  if (!src || state === "failed") return <BottleSilhouette variant="empty" initial={initial} />;
  return (
    <>
      {card ? state === "loading" && <CardBottle src={card} className={className} /> : <BottleSilhouette variant="ghost" done={state === "loaded"} />}
      <Image
        key={full ? "full" : "sized"}
        {...props}
        unoptimized={full}
        src={src}
        alt={alt}
        ref={(img) => { if (img?.complete) { if (img.naturalWidth) setState("loaded"); else failed(); } }}
        className={[className, card ? styles.swap : "fade-in"].filter(Boolean).join(" ")}
        data-loaded={state === "loaded" || undefined}
        onLoad={() => setState("loaded")}
        onError={failed}
      />
    </>
  );
}
