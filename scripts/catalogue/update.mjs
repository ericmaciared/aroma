// What changed at a brand since its last run. Its memory is scripts/catalogue/brands/<brand>.json, saved in git: the
// profiles with the words that prove them, what was left out and why, and a mark of each page's text.
import crypto from "node:crypto";
import { decode } from "./html.mjs";
import { productOf, unexplained } from "./find.mjs";
import { pageSays } from "./profile.mjs";
import { slug } from "./slugs.mjs";
import { plain } from "./standardize.mjs";

/** A mark of how the page describes the product. Prices, stock and reviews aren't in it, so they never count as a change. */
export function markOf(html) {
  const words = [html.match(/<meta[^>]*name="description"[^>]*content="([^"]*)"/i)?.[1] ?? ""];
  for (const [, json] of html.matchAll(/<script[^>]*ld\+json[^>]*>([\s\S]*?)<\/script>/g)) {
    let data; try { data = JSON.parse(json); } catch { continue; }
    for (const d of [data].flat().flatMap((x) => x?.["@graph"] ?? x)) if (/Product/.test(d?.["@type"])) words.push(d.name ?? "", d.description ?? "");
  }
  const all = plain(decode(words.join(" ")));
  return all ? crypto.createHash("md5").update(all).digest("hex").slice(0, 12) : null;
}

/** The facts a profile takes from its own product page, as [what it is, the page's words]. */
const quotes = (p) => [["strength", p.concentration], ["year", p.year], ["gender", p.gender], ...(p.perfumers ?? []).map((f) => ["perfumer", f]), ...(p.notes ?? []).map((f) => [`note ${f.name}`, f])].filter(([, f]) => f?.said && f.url === p.sold.url);

/** One perfume we know against its page now. `html` is null when the page doesn't exist. `mark` is the page's mark last time. */
export function compare(p, html, mark) {
  if (html === null) return { state: "gone", why: "its page doesn't exist any more" };
  if (!pageSays(html, p.sold.said)) return { state: "gone", why: "its page doesn't name it any more" };
  const lost = quotes(p).filter(([, f]) => !pageSays(html, f.said)).map(([what, f]) => `${what} ("${f.said}")`);
  if (lost.length) return { state: "changed", why: `its page doesn't say this any more: ${lost.join(", ")}` };
  if (mark && markOf(html) !== mark) return { state: "changed", why: "its description was rewritten" };
  return { state: "same" };
}

/** Puts the lists together. `pages` maps a product address to its page now, null when it doesn't exist; one that couldn't be read isn't in it. */
export function whatChanged(memory, found, pages) {
  const out = { new: unexplained(found, memory.profiles, memory.left_out).map((s) => ({ scent: s.scent, url: s.urls[0], sure: s.sure || s.listed })), changed: [], gone: [], unread: [], same: 0 };
  for (const p of memory.profiles) {
    if (!pages.has(p.sold.url)) { out.unread.push({ name: p.name, url: p.sold.url }); continue; }
    const { state, why } = compare(p, pages.get(p.sold.url), memory.marks?.[p.sold.url]);
    if (state === "same") { out.same++; continue; }
    // The same name under another address has moved, not gone.
    const at = state === "gone" ? out.new.findIndex((n) => n.scent === slug(p.name)) : -1;
    if (at >= 0) { const [to] = out.new.splice(at, 1); out.changed.push({ name: p.name, url: to.url, why: "its page moved to a new address", moved: true }); } else out[state].push({ name: p.name, url: p.sold.url, why });
  }
  // A new shop system changes every address at once. That isn't a brand dropping its perfumes.
  out.suspicious = out.gone.length > 3 && out.gone.length > memory.profiles.length / 3;
  return out;
}

/** The perfumes an update has to look at: everything the last run didn't have, and those that changed. */
export const toReview = (list, memory, changes) => {
  const had = new Set(memory.profiles.map((p) => productOf(p.sold.url))), changed = new Set(changes.changed.map((c) => plain(c.name)));
  return list.filter((p) => !had.has(productOf(p.sold.url)) || changed.has(plain(p.name)));
};
