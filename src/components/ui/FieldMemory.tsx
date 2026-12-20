"use client";
import { useEffect } from "react";

/*
 * Remembers the colour field of the perfume card that was just clicked, so the perfume page's loading
 * state can wear the same colours. That keeps the card-to-page morph intact when the page is slow:
 * the card grows into a coloured placeholder instead of a grey box.
 */
const fields = new Map<string, string>();

/** The field background of a perfume card clicked in this tab, if any. */
export function rememberedField(slug: string) {
  return fields.get(slug);
}

/** Mount once (in the root layout): listens for clicks on perfume links. */
export function FieldMemory() {
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      const a = (e.target as Element | null)?.closest?.('a[href^="/perfume/"]');
      const layer = a?.querySelector<HTMLElement>("[data-field-layer]");
      if (!a || !layer) return;
      const slug = decodeURIComponent(new URL((a as HTMLAnchorElement).href).pathname.split("/")[2] ?? "");
      if (slug && layer.style.background) fields.set(slug, layer.style.background);
    };
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, []);
  return null;
}
