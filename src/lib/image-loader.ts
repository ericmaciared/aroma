"use client";
import widths from "./catalog/bottle-sizes.json";

/*
 * Tells every next/image where its sizes are, so Vercel never resizes a picture (its free plan has a monthly limit,
 * and pictures over it fail). Bottles have ready-made sizes in the "bottles" bucket at w<width>/<house>/<perfume>.webp,
 * made by scripts/catalogue/bottle-sizes.mjs. Anything else is served as it is.
 */
const BUCKET = "/storage/v1/object/public/bottles/";

/** Whether a picture is in the bucket, so has ready-made sizes. */
export const hasSizes = (src: string) => src.includes(BUCKET);

export default function imageLoader({ src, width }: { src: string; width: number }) {
  if (!hasSizes(src)) return src;
  const size = widths.find((w) => w >= width) ?? widths[widths.length - 1];
  return src.replace(BUCKET, `${BUCKET}w${size}/`);
}
