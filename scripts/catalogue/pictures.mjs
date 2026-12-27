// Adds the bottles in pictures.json to the catalogue file.
// Usage: bun scripts/catalogue/pictures.mjs <out-dir>/catalogue.json <export-dir>
// These were picked and cut out by hand from each brand's own site, then put through normalize-bottles.py, so their
// 720x900 versions must already be in <export-dir>/images/webp as <slug>.webp. Nothing is downloaded.
// `flags` say what could be better: "angled" isn't straight-on, "covered" has cloth, a bag or a tag over the bottle,
// and "source only ..." is a photo smaller than we ask for.
import fs from "node:fs";
import path from "node:path";

/** Gives each picked perfume its picture, unless it has one from elsewhere. Returns what couldn't be added, and why. */
export function addPictures(perfumes, picks, ready) {
  const bySlug = new Map(perfumes.map((p) => [p.slug, p])), skipped = [];
  let added = 0;
  for (const { slug, page, picture, flags } of picks) {
    const p = bySlug.get(slug), webp = `images/webp/${slug}.webp`;
    if (!p) skipped.push(`${slug}: not in the catalogue`);
    else if (p.image?.webp_720x900 && p.image.source_url !== picture) skipped.push(`${slug}: already has a picture`);
    else if (!ready(webp)) skipped.push(`${slug}: ${webp} is missing`);
    else {
      p.image = { origin: "brand_site", page_url: page, source_url: picture, webp_720x900: webp, flags };
      added++;
    }
  }
  return { added, skipped };
}

if (import.meta.main) {
  const [cataloguePath, exportDir] = process.argv.slice(2);
  if (!cataloguePath || !exportDir) throw new Error("usage: bun scripts/catalogue/pictures.mjs <catalogue.json> <export-dir>");
  const perfumes = JSON.parse(fs.readFileSync(cataloguePath, "utf8"));
  const picks = JSON.parse(fs.readFileSync(new URL("./pictures.json", import.meta.url), "utf8"));
  const { added, skipped } = addPictures(perfumes, picks, (webp) => fs.existsSync(path.join(exportDir, webp)));
  fs.writeFileSync(cataloguePath, JSON.stringify(perfumes, null, 1));
  for (const line of skipped) console.error(line);
  console.log(`${added} of ${picks.length} pictures added`);
}
