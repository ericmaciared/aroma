// Reads one saved Parfumo perfume page. It makes no requests and never touches the season and
// occasion votes, which Parfumo asks automated tools not to load.
// Notes are found by their own markup: the first scraper looked for the "Perfumer" heading after
// them, and so lost the notes of most perfumes that credit nobody.
import { first, text } from "./html.mjs";

const TIERS = { t: "top", m: "heart", b: "base" };
const SIZES = { s: 1, m: 2, l: 3 };
const RATINGS = { scent: "scent", durability: "longevity", sillage: "sillage", bottle: "bottle", pricing: "value_for_money" };

export function parseParfumo(url, page) {
  const notes = { top: [], heart: [], base: [], unstructured: [] }, prominence = {};
  for (const [, tag, inner] of page.matchAll(/<span class="(clickable_note_img[^>]*)>([\s\S]*?)<\/span>\s*<\/span>/g)) {
    const name = text(inner), tier = TIERS[tag.match(/data-nt="(\w*)"/)?.[1]] ?? "unstructured";
    if (!name || notes[tier].includes(name)) continue;
    notes[tier].push(name);
    const size = Number(tag.match(/notefont(\d)/)?.[1] ?? 0);   // 0: the page shows no weight
    if (size) prominence[name] = Math.max(prominence[name] ?? 0, size);
  }
  const accords = [...page.matchAll(/s-circle_(\w+)[^>]*><\/div>\s*<div class="text-xs grey">([^<]+)<\/div>/g)].map((m) => ({ name: text(m[2]), strength: SIZES[m[1]] ?? null }));
  const people = page.match(/Perfumers?\s*<\/h2>\s*<div[^>]*>([\s\S]*?)<\/div>/)?.[1] ?? "";
  const ratings = Object.fromEntries(Object.entries(RATINGS).map(([type, label]) => {
    const m = page.match(new RegExp(`data-type="${type}"[\\s\\S]*?rating-score[^>]*>([\\d.]+)<[\\s\\S]*?rating-count[^>]*>([\\d,]+) Ratings`));
    return [label, m ? { score_out_of_10: Number(m[1]), votes: Number(m[2].replace(/,/g, "")) } : null];
  }));
  const year = page.match(/Release_Years\/(\d{4})" class="label_a"/)?.[1];
  return {
    source: "parfumo", source_url: url,
    name: first(/class="p_name_h1"[^>]*itemprop="name">([^<]+)/, page) ?? first(/itemprop="name">([^<]+)/, page),
    house: first(/class="p_brand_name[^"]*"><a [^>]*><span itemprop="name">([^<]+)/, page),
    year: year ? Number(year) : null,
    concentration: first(/<span class="p_con[^"]*">([^<]+)</, page),
    gender: { mars: "men", venus: "women", "venus-mars": "unisex" }[page.match(/p_gender_big[^"]*"><i class="fa fa-(venus-mars|mars|venus)/)?.[1]] ?? null,
    perfumers: [...people.matchAll(/<a [^>]*Perfumers\/[^>]*>([^<]+)<\/a>/g)].map((m) => text(m[1])),
    notes, note_prominence: prominence, accords: accords.map((a) => a.name), accord_strengths: accords, ratings,
  };
}
