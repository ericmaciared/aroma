// The page Eric looks at before a brand goes on the site. One file, opened from disk, with pictures beside it.
import { strengthWord } from "./estimate.mjs";
import { PYRAMID } from "./notes.mjs";
import { slug as slugOf } from "./slugs.mjs";
import { ingredientName } from "../../src/lib/catalog/ingredients.ts";

const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const words = (s) => esc(s).replace(/_/g, " ");
/** A note as the site shows it. The exact name, when it says more, is what hovering shows first. */
const plain = (name) => ingredientName(slugOf(name), name);
const exact = (n) => (plain(n.name) === n.name ? "" : `${esc(n.name)}. `);
/** Two names for one ingredient in a tier are one note on the site: this keeps the one that says more. */
const asShown = (notes) => [...Map.groupBy(notes, (n) => plain(n.name)).values()].map((same) => same.find(exact) ?? same[0]);
const fact = (f) => (f?.by_hand ? `<span title="The file says: ${esc(f.said)}">${esc(f.value)}</span>` : f ? `<a href="${esc(f.url)}">${esc(f.value)}</a>` : `<i>not stated</i>`);

function card({ p, slug, blocks, look, onSite, est, news }) {
  return `<article class="${blocks.length ? "held" : "ready"}">
<img src="images/webp/${esc(slug)}.webp" alt="" loading="lazy">
<div><h2>${esc(p.name)}</h2><p class="state">${blocks.length ? "Held back" : "Ready"}${onSite ? ", already on the site" : ""} · <code>${esc(slug)}</code></p>
${news ? `<p class="news"><b>${news.added.length ? "New for the site:" : "Nothing new for the site."}</b> ${esc(news.added.join("; "))}${news.differs.length ? `<br><b>Differs, for you to decide:</b> ${esc(news.differs.join("; "))}` : ""}</p>` : ""}
<dl>
${PYRAMID.map((t) => `<dt>${t}</dt><dd>${asShown((p.notes ?? []).filter((n) => n.tier === t)).map((n) => (n.by_hand ? `<span title="${exact(n)}The file says: ${esc(n.said)}">${esc(plain(n.name))}</span>` : `<a href="${esc(n.url)}" title="${exact(n)}The page says: ${esc(n.said)}">${esc(plain(n.name))}</a>`)).join(", ") || "<i>none</i>"}</dd>`).join("\n")}
<dt>pyramid</dt><dd>${p.pyramid === "stated" ? "given by the source" : "<b>our estimate</b>"}</dd>
<dt>accords</dt><dd>${est.accords.map((a) => `<span class="bar"><i style="width:${a.strength}%"></i></span>${words(a.family)} <small>${strengthWord(a.strength)}, ${a.strength} (${esc([...new Set(a.because?.map(plain))].join(", "))})</small>`).join("<br>")}</dd>
<dt>strength</dt><dd>${fact(p.concentration)}</dd><dt>year</dt><dd>${fact(p.year)}</dd><dt>for</dt><dd>${fact(p.gender)}</dd>
<dt>perfumer</dt><dd>${(p.perfumers ?? []).map(fact).join(", ") || "<i>not stated</i>"}</dd>
</dl>
<p class="guess"><b>Our estimates, by fixed rules.</b> Leans ${words(est.gender_lean)}. Best in ${words(est.seasons.join(" and "))}. <span title="${esc(est.popularity.why.join(", "))}">Among all perfumes: ${words(est.popularity.level)}${est.popularity.score == null ? "" : `, ${est.popularity.score} of 100`}</span>.</p>
<p class="guess">Rating and sillage: empty until people vote.</p>
${blocks.length ? `<ul class="blocks">${blocks.map((b) => `<li>${esc(b)}</li>`).join("")}</ul>` : ""}${look.length ? `<ul>${look.map((b) => `<li>${esc(b)}</li>`).join("")}</ul>` : ""}
</div></article>`;
}

export const reviewPage = (brand, all, { missing = [], leftOut = {}, changes = null } = {}) => `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width">
<title>${esc(brand)}: check before it goes live</title>
<style>
body{color-scheme:light;font:15px/1.5 system-ui,sans-serif;margin:2rem auto;max-width:70rem;padding:0 1rem;color:#222;background:#f6f4f0}
main{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(32rem,100%),1fr));gap:1rem}
article{display:grid;grid-template-columns:10rem 1fr;gap:1rem;background:#fff;border-radius:10px;padding:1rem;border-top:4px solid #3a7d44}
article.held{border-color:#b3471d}img{width:100%;background:#f0ece4;border-radius:6px}h2{margin:0;font-size:1.2rem}
dl{display:grid;grid-template-columns:5rem 1fr;gap:.1rem .5rem;margin:.5rem 0}dt{color:#666}dd{margin:0}a{color:inherit}
code,small,.guess,.state{font-size:.85em;color:#555}.guess{margin:.3rem 0}ul{margin:.5rem 0;padding-left:1.1rem;font-size:.85em}.blocks{color:#b3471d}.news{margin:.3rem 0;padding:.4rem .6rem;background:#eef4ea;border-radius:6px;font-size:.85em}
.bar{display:inline-block;width:4rem;height:.5rem;background:#eee6da;border-radius:4px;margin-right:.4rem;overflow:hidden}.bar i{display:block;height:100%;background:#8a6d4b}
@media(max-width:30rem){article{grid-template-columns:1fr}img{max-width:10rem}}
</style>
<h1>${esc(brand)}</h1><p>${all.filter((r) => !r.blocks.length).length} ready, ${all.filter((r) => r.blocks.length).length} held back. Every fact links to the page it came from; hold the pointer on a note to see that page's own words.</p>
${changes ? `<p><b>Since the last run:</b> ${changes.new.length} new, ${changes.changed.length} changed, ${changes.gone.length} gone, ${changes.same} the same.</p>${[["Changed", changes.changed], ["Gone, for you to decide", changes.gone]].map(([title, list]) => (list.length ? `<p><b>${title}:</b></p><ul>${list.map((c) => `<li><a href="${esc(c.url)}">${esc(c.name)}</a>: ${esc(c.why)}</li>`).join("")}</ul>` : "")).join("")}` : ""}${missing.length ? `<p><b>Found, but without a profile yet:</b> ${esc(missing.join(", "))}</p>` : ""}${Object.keys(leftOut).length ? `<p><b>Left out:</b> ${esc(Object.entries(leftOut).map(([k, why]) => `${k} (${why})`).join(", "))}</p>` : ""}
<main>${[...all].sort((a, b) => a.blocks.length - b.blocks.length).map(card).join("\n")}</main></html>
`;
