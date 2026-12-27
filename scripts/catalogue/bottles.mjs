// Downloads the bottle pictures of perfumes added from a brand's own site and puts them through normalize-bottles.py.
// Usage: bun scripts/catalogue/bottles.mjs <out-dir>/catalogue.json <export-dir>
// Saves originals in <export-dir>/images/png and the site's 720x900 versions in images/webp, and records them in the
// catalogue file. Pictures already downloaded are kept, so a stopped run carries on. Needs Python with numpy and Pillow.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { mayRead, SOURCES } from "./sources.mjs";
import { sourceOf, USER_AGENT } from "./fetch.mjs";

const [cataloguePath, exportDir] = process.argv.slice(2);
if (!cataloguePath || !exportDir) throw new Error("usage: bun scripts/catalogue/bottles.mjs <catalogue.json> <export-dir>");
const perfumes = JSON.parse(fs.readFileSync(cataloguePath, "utf8"));
const wanted = perfumes.filter((p) => p.source === "official" && p.image_url);
const png = path.join(exportDir, "images/png"), webp = path.join(exportDir, "images/webp");
for (const dir of [png, webp]) fs.mkdirSync(dir, { recursive: true });

const fresh = fs.mkdtempSync(path.join(os.tmpdir(), "bottles-"));
for (const p of wanted) {
  const { host } = new URL(p.image_url), source = sourceOf(host);
  if (!source || source !== SOURCES[p.house] || !mayRead(source)) throw new Error(`${p.name}: ${host} is not an address of ${p.house}`);
  const file = path.join(png, `${p.slug}.png`);
  if (!fs.existsSync(file)) {
    const res = await fetch(p.image_url, { headers: { "User-Agent": USER_AGENT }, signal: AbortSignal.timeout(40000) });
    if ([401, 403, 429].includes(res.status)) throw new Error(`${host} refused (${res.status}); stopping`);
    if (!res.ok || !/^image\/png/.test(res.headers.get("content-type") ?? "")) { console.error(`${p.name}: no PNG (${res.status})`); continue; }
    fs.writeFileSync(file, Buffer.from(await res.arrayBuffer()));
    await new Promise((r) => setTimeout(r, 3000));
  }
  if (!fs.existsSync(path.join(webp, `${p.slug}.webp`))) fs.copyFileSync(file, path.join(fresh, `${p.slug}.png`));
}
if (fs.readdirSync(fresh).length) execFileSync("python3", [new URL("../normalize-bottles.py", import.meta.url).pathname, fresh, webp], { stdio: ["ignore", "ignore", "inherit"] });
fs.rmSync(fresh, { recursive: true });

let done = 0;
for (const p of wanted) {
  if (!fs.existsSync(path.join(webp, `${p.slug}.webp`))) continue;
  p.image = { origin: "brand_site", page_url: p.source_url, source_url: p.image_url, png_master: `images/png/${p.slug}.png`, webp_720x900: `images/webp/${p.slug}.webp`, flags: [] };
  done++;
}
fs.writeFileSync(cataloguePath, JSON.stringify(perfumes, null, 1));
console.log(`${done} of ${wanted.length} bottles ready`);
