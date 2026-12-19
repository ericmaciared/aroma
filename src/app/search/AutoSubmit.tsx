"use client";
import { useEffect, useRef } from "react";

/**
 * Submits the surrounding form when one of its selects changes, so filters apply at once,
 * and leaves empty or default fields out of the URL (/search?q=rose, not ?q=rose&house=&sort=popular).
 */
export function AutoSubmit() {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const form = ref.current?.closest("form");
    if (!form) return;
    const onChange = (e: Event) => { if (e.target instanceof HTMLSelectElement) form.requestSubmit(); };
    // Runs before React's delegated submit handler, which reads the form data.
    const onSubmit = () => {
      const skip = [...form.elements].filter((el): el is HTMLInputElement | HTMLSelectElement =>
        (el instanceof HTMLInputElement || el instanceof HTMLSelectElement) && !!el.name &&
        (el.value.trim() === "" || (el.name === "sort" && el.value === "popular")));
      skip.forEach((el) => (el.disabled = true));
      setTimeout(() => skip.forEach((el) => (el.disabled = false)));
    };
    form.addEventListener("change", onChange);
    form.addEventListener("submit", onSubmit);
    return () => { form.removeEventListener("change", onChange); form.removeEventListener("submit", onSubmit); };
  }, []);
  return <span ref={ref} hidden />;
}
