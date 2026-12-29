// The page Eric looks at before a brand goes on the site. One file, opened from disk, with pictures beside it.
import { PYRAMID } from "./notes.mjs";

const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const words = (s) => esc(s).replace(/_/g, " ");
const fact = (f) => (f ? `<a href="${esc(f.url)}">${esc(f.value)}</a>` : `<i>not stated</i>`);

function card({ p, slug, blocks, look, onSite, fame }) {
  const e = p.estimates ?? {};
  return `<article class="${blocks.length ? "held" : "ready"}">
<img src="images/webp/${esc(slug)}.webp" alt="" loading="lazy">
<div><h2>${esc(p.name)}</h2><p class="state">${blocks.length ? "Held back" : "Ready"}${onSite ? ", already on the site" : ""} · <code>${esc(slug)}</code></p>
<dl>
${PYRAMID.map((t) => `<dt>${t}</dt><dd>${(p.notes ?? []).filter((n) => n.tier === t).map((n) => `<a href="${esc(n.url)}" title="The page says: ${esc(n.said)}">${esc(n.name)}</a>`).join(", ") || "<i>none</i>"}</dd>`).join("\n")}
<dt>pyramid</dt><dd>${p.pyramid === "stated" ? "given by the source" : "<b>our estimate</b>"}</dd>
<dt>accords</dt><dd>${(p.accords ?? []).map((a) => `${words(a.family)} <small>(${esc(a.because?.join(", "))})</small>`).join(", ")}</dd>
<dt>strength</dt><dd>${fact(p.concentration)}</dd><dt>year</dt><dd>${fact(p.year)}</dd><dt>for</dt><dd>${fact(p.gender)}</dd>
<dt>perfumer</dt><dd>${(p.perfumers ?? []).map(fact).join(", ") || "<i>not stated</i>"}</dd>
</dl>
<p class="guess"><b>AI estimates.</b> Leans ${words(e.gender_lean?.value ?? "?")}. Best in ${words(e.seasons?.value?.join(" and ") ?? "?")}. How known: ${words(fame)}.</p>
<p class="guess">Rating and sillage: empty until people vote.</p>
${blocks.length ? `<ul class="blocks">${blocks.map((b) => `<li>${esc(b)}</li>`).join("")}</ul>` : ""}${look.length ? `<ul>${look.map((b) => `<li>${esc(b)}</li>`).join("")}</ul>` : ""}
</div></article>`;
}

export const reviewPage = (brand, all) => `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width">
<title>${esc(brand)}: check before it goes live</title>
<style>
body{color-scheme:light;font:15px/1.5 system-ui,sans-serif;margin:2rem auto;max-width:70rem;padding:0 1rem;color:#222;background:#f6f4f0}
main{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(32rem,100%),1fr));gap:1rem}
article{display:grid;grid-template-columns:10rem 1fr;gap:1rem;background:#fff;border-radius:10px;padding:1rem;border-top:4px solid #3a7d44}
article.held{border-color:#b3471d}img{width:100%;background:#f0ece4;border-radius:6px}h2{margin:0;font-size:1.2rem}
dl{display:grid;grid-template-columns:5rem 1fr;gap:.1rem .5rem;margin:.5rem 0}dt{color:#666}dd{margin:0}a{color:inherit}
code,small,.guess,.state{font-size:.85em;color:#555}.guess{margin:.3rem 0}ul{margin:.5rem 0;padding-left:1.1rem;font-size:.85em}.blocks{color:#b3471d}
@media(max-width:30rem){article{grid-template-columns:1fr}img{max-width:10rem}}
</style>
<h1>${esc(brand)}</h1><p>${all.filter((r) => !r.blocks.length).length} ready, ${all.filter((r) => r.blocks.length).length} held back. Every fact links to the page it came from; hold the pointer on a note to see that page's own words.</p>
<main>${[...all].sort((a, b) => a.blocks.length - b.blocks.length).map(card).join("\n")}</main></html>
`;
