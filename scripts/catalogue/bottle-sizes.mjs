// The smaller sizes of each bottle, made once so the site never has to resize a picture.
// A bottle at <house>/<perfume>.webp in the "bottles" bucket gets one file per width in
// src/lib/catalog/bottle-sizes.json, at w<width>/<house>/<perfume>.webp. src/lib/image-loader.ts asks for them.
import sharp from "sharp";
import WIDTHS from "../../src/lib/catalog/bottle-sizes.json";

export { WIDTHS };
export const sizedKey = (key, width) => `w${width}/${key}`;

/** One bottle at one width, as WebP. */
export const resize = (body, width) => sharp(body).resize({ width, withoutEnlargement: true }).webp({ quality: 80 }).toBuffer();

/** Everything in a bucket folder: name to when it was last written. Folders have no id and are left out. */
async function list(bucket, folder, keep = (o) => o.id) {
  const found = new Map();
  for (let offset = 0; ; offset += 1000) {
    const { data, error } = await bucket.list(folder, { limit: 1000, offset });
    if (error) throw new Error(`list ${folder || "bucket"}: ${error.message}`);
    for (const o of data) if (keep(o)) found.set(o.name, o.updated_at);
    if (data.length < 1000) return found;
  }
}

/** The house folders in the bucket. */
export async function houseFolders(bucket) {
  const folders = [...(await list(bucket, "", (o) => !o.id)).keys()];
  return folders.filter((f) => !/^w\d+$/.test(f));
}

/**
 * Makes the sizes these houses' bottles lack, and again those older than their bottle.
 * `bodies` holds bottles already at hand, by key; the others are read from the bucket.
 * Only ever writes w<width>/ files: the bottles themselves are never touched.
 */
export async function syncSizes(bucket, houses, { bodies = new Map(), dryRun = false, log = () => {} } = {}) {
  const todo = [];
  for (const house of houses) {
    const [bottles, ...sizes] = await Promise.all([list(bucket, house), ...WIDTHS.map((w) => list(bucket, sizedKey(house, w)))]);
    for (const [name, written] of bottles) {
      if (!name.endsWith(".webp")) continue;
      const widths = WIDTHS.filter((_, i) => !sizes[i].has(name) || Date.parse(sizes[i].get(name)) < Date.parse(written));
      if (widths.length) todo.push({ key: `${house}/${name}`, widths });
    }
  }
  const files = todo.reduce((n, t) => n + t.widths.length, 0);
  log(`${todo.length} bottles need smaller sizes (${files} files)`);
  if (dryRun) return files;
  for (let i = 0; i < todo.length; i += 6) {
    await Promise.all(todo.slice(i, i + 6).map(async ({ key, widths }) => {
      let body = bodies.get(key);
      if (!body) {
        const { data, error } = await bucket.download(key);
        if (error) throw new Error(`read ${key}: ${error.message}`);
        body = Buffer.from(await data.arrayBuffer());
      }
      await Promise.all(widths.map(async (w) => {
        const { error } = await bucket.upload(sizedKey(key, w), await resize(body, w), { contentType: "image/webp", cacheControl: "86400", upsert: true });
        if (error) throw new Error(`upload ${sizedKey(key, w)}: ${error.message}`);
      }));
    }));
    const done = Math.min(i + 6, todo.length);
    if (done % 60 === 0 || done === todo.length) log(`  ${done} of ${todo.length} bottles done`);
  }
  return files;
}
