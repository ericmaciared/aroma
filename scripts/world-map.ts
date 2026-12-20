// Writes public/world.svg, the plain land under note origin maps (used as a CSS mask, so it takes the theme colour). Run after changing src/lib/geo/world.ts.
import { writeFileSync } from "node:fs";
import type { Feature } from "geojson";
import { countries, MAP_H, MAP_W, mapPath } from "../src/lib/geo/world";

const paths = countries.map((f) => `<path d="${mapPath(f as Feature)}"/>`).join("");
const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${MAP_W} ${MAP_H}"><g fill="#000">${paths}</g></svg>\n`;
writeFileSync(new URL("../public/world.svg", import.meta.url), svg);
console.log(`public/world.svg: ${(svg.length / 1024).toFixed(0)} KB`);
