"use client";
import Image from "next/image";
import { useState, type ComponentProps } from "react";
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

type ImageProps = Omit<ComponentProps<typeof Image>, "src"> & { src: string | null; initial?: string };

/**
 * A bottle cut-out on its colour field. A breathing bottle shape holds the spot until the image
 * has loaded, then the image fades in over it. With no image, or one that fails, it shows the
 * empty bottle instead. Cached images (already complete on mount) show at once.
 */
export function BottleImage({ src, initial, className, alt, ...props }: ImageProps) {
  const [state, setState] = useState<"loading" | "loaded" | "failed">(src ? "loading" : "failed");
  if (!src || state === "failed") return <BottleSilhouette variant="empty" initial={initial} />;
  return (
    <>
      <BottleSilhouette variant="ghost" done={state === "loaded"} />
      <Image
        {...props}
        src={src}
        alt={alt}
        ref={(img) => { if (img?.complete) setState(img.naturalWidth ? "loaded" : "failed"); }}
        className={[className, "fade-in"].filter(Boolean).join(" ")}
        data-loaded={state === "loaded" || undefined}
        onLoad={() => setState("loaded")}
        onError={() => setState("failed")}
      />
    </>
  );
}
