import tokens from "./tokens.json";

export { tokens };
export type AccordKey = keyof typeof tokens.accord;
export const ACCORDS = Object.keys(tokens.accord) as AccordKey[];
export const accordColor = (k: AccordKey) => tokens.accord[k].color;
export const accordLabel = (k: AccordKey) => tokens.accord[k].label;

/** Motion values for JS-driven animation (Web Animations API). CSS uses the custom properties. */
export const motion = Object.fromEntries(
  Object.entries(tokens.motion).map(([k, v]) => [k, { duration: parseFloat(v.duration) * (v.duration.endsWith("ms") ? 1 : 1000), easing: v.easing }]),
) as Record<keyof typeof tokens.motion, { duration: number; easing: string }>;
