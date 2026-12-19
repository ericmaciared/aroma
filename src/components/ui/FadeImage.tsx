"use client";
import Image from "next/image";
import { useState, type ComponentProps } from "react";

/** next/image that fades in once loaded. Cached images (already complete on mount) show at once. */
export function FadeImage({ className, alt, ...props }: ComponentProps<typeof Image>) {
  const [loaded, setLoaded] = useState(false);
  return (
    <Image
      {...props}
      alt={alt}
      ref={(img) => { if (img?.complete && img.naturalWidth) setLoaded(true); }}
      className={[className, "fade-in"].filter(Boolean).join(" ")}
      data-loaded={loaded || undefined}
      onLoad={() => setLoaded(true)}
    />
  );
}
