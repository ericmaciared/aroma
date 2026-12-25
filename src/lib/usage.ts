/** What is counted, per day, without anything about who did it. See docs/direction.md. */
export const USAGE_EVENTS = ["view", "save", "search", "search_empty"] as const;
export type UsageEvent = (typeof USAGE_EVENTS)[number];

/** Search words as they are counted, or null for ones not to keep: empty, or perhaps an email address or phone number. */
export function searchSubject(q: string) {
  const words = q.normalize("NFKC").toLowerCase().replace(/\s+/g, " ").trim().slice(0, 60).trim();
  return !words || words.includes("@") || words.replace(/\D/g, "").length > 5 ? null : words;
}

/** Counts an event from the browser. Never waits, and a failure changes nothing for the visitor. */
export function countUsage(event: UsageEvent, subject: string) {
  void fetch("/api/usage", {
    method: "POST", keepalive: true, credentials: "omit",
    headers: { "content-type": "application/json" }, body: JSON.stringify({ event, subject }),
  }).catch(() => {});
}
