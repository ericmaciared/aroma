"use client";
import { useEffect } from "react";
import { countUsage, type UsageEvent } from "@/lib/usage";

/** Counts one event when the page shows. Draws nothing. */
export function CountUsage({ event, subject }: { event: UsageEvent; subject: string }) {
  useEffect(() => { countUsage(event, subject); }, [event, subject]);
  return null;
}
