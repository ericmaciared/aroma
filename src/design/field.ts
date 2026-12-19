import { accordColor, type AccordKey } from "./tokens";

/** What a perfume needs to get its colour field. */
export type FieldInput = {
  /** Top accords, strongest first. Only the first three are used. */
  accords: { key: AccordKey; strength: number }[];
  /** Family of the top notes: lightens the upper edge. Defaults to the strongest accord. */
  top?: AccordKey;
  /** Family of the base notes: deepens the lower edge. Defaults to the third accord. */
  base?: AccordKey;
  /** Stable id (perfume slug or id). Seeds the angle and glow so a perfume always looks the same. */
  seed: string;
};

const hex = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
export function mix(a: string, b: string, k: number) {
  const x = hex(a), y = hex(b);
  return "#" + x.map((v, i) => Math.round(v + (y[i] - v) * k).toString(16).padStart(2, "0")).join("");
}

function hash(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}
function random(seed: string) {
  let s = hash(seed) % 233280;
  return () => (s = (s * 9301 + 49297) % 233280) / 233280;
}

/**
 * The Aroma colour field: strongest accord is the base, the second blends in from a corner,
 * the third is a soft glow. Top notes lighten the upper edge, base notes deepen the lower edge.
 * Returns a CSS `background` value. Deterministic for a given input.
 */
export function scentField({ accords, top, base, seed }: FieldInput) {
  const keys = accords.slice(0, 3).map((a) => a.key);
  while (keys.length < 3) keys.push(keys[keys.length - 1] ?? "musky");
  const [a, b, c] = keys.map(accordColor);
  const t = accordColor(top ?? keys[0]);
  const d = accordColor(base ?? keys[2]);
  const r = random(seed);
  const angle = 120 + Math.round(r() * 60);
  const gx = 20 + Math.round(r() * 60);
  const gy = 25 + Math.round(r() * 40);
  return [
    `radial-gradient(circle at ${gx}% ${gy}%, ${mix(c, "#ffffff", 0.25)} 0, transparent 42%)`,
    `radial-gradient(circle at ${100 - gx}% 85%, ${mix(b, d, 0.3)} 0, transparent 60%)`,
    `linear-gradient(${angle}deg, ${mix(t, "#ffffff", 0.55)} 0%, ${a} 45%, ${mix(a, d, 0.55)} 100%)`,
  ].join(", ");
}

/** A darker tone of the strongest accord: the wordmark dot and accents on a perfume's page. */
export const fieldAccent = (input: FieldInput) => mix(accordColor(input.accords[0]?.key ?? "musky"), "#1d1c1a", 0.45);
