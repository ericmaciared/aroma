"use client";
import { useSearchParams } from "next/navigation";
import { useEffect, useState, type FormEvent, type MouseEvent, type ReactNode } from "react";
import styles from "./search.module.css";

/** A query string with its keys sorted and defaults dropped, so two URLs for the same search compare equal. */
function normal(params: URLSearchParams) {
  const kept = [...params].filter(([k, v]) => v.trim() !== "" && !(k === "sort" && v === "popular") && !(k === "page" && v === "1"));
  return kept.sort(([a], [b]) => a.localeCompare(b)).map(([k, v]) => `${k}=${v.trim()}`).join("&");
}

/**
 * Marks the search page busy from the moment someone changes the search (a chip, a filter, the box,
 * a page link) until the new results arrive. Without it, Next keeps the old results on screen while
 * the server answers, so a click looked like it did nothing.
 */
export function SearchBusy({ children }: { children: ReactNode }) {
  const current = normal(useSearchParams());
  // The search we were on when the change started: busy until the URL moves past it.
  const [from, setFrom] = useState<string | null>(null);
  const busy = from !== null && from === current;

  // A navigation that never lands (offline, an error page) shouldn't leave the page dimmed for good.
  useEffect(() => {
    if (!busy) return;
    const id = setTimeout(() => setFrom(null), 15000);
    return () => clearTimeout(id);
  }, [busy]);

  const start = (target: string) => { if (target !== current) setFrom(current); };

  const onClick = (e: MouseEvent) => {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const a = (e.target as Element).closest("a[href]");
    const url = a && new URL((a as HTMLAnchorElement).href);
    if (url && url.origin === location.origin && url.pathname === "/search") start(normal(url.searchParams));
  };

  const onSubmit = (e: FormEvent<HTMLDivElement>) => {
    const form = e.target as HTMLFormElement;
    const data = new FormData(form);
    start(normal(new URLSearchParams([...data].map(([k, v]) => [k, String(v)]))));
  };

  return (
    <div className={styles.busyArea} data-busy={busy || undefined} aria-busy={busy} onClickCapture={onClick} onSubmitCapture={onSubmit}>
      {children}
    </div>
  );
}
