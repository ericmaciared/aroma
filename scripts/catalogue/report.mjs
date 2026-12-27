// A readable account of a run: what changed, and what a person should look at.
import { allNotes } from "./compare.mjs";

const label = (p) => [p.house, p.name, p.concentration].filter(Boolean).join(", ");
const show = (v) => (Array.isArray(v) ? v.join(", ") : String(v));
const section = (title, lines) => (lines.length ? `\n## ${title} (${lines.length})\n\n${lines.map((l) => `- ${l}`).join("\n")}\n` : "");

export function report({ before, after, brand, added: fresh, ref,  frag, shop, skipped, cleanPerfumers }) {
  const count = (list, test) => list.filter(test).length;
  const both = (test) => `${count(before, test)} | ${count(after, test)}`;
  const distinct = (list, pick) => new Set(list.flatMap(pick)).size;
  const disputes = [];
  for (const p of after) for (const [field, e] of Object.entries(p.evidence)) {
    if (e?.differ) for (const [source, value] of Object.entries(e.differ)) disputes.push(`${label(p)}: ${field} is "${show(p[field])}" (${e.from}), but ${source} says "${show(value)}"`);
  }
  for (const p of after) if (p.evidence.concentration?.disputed) disputes.push(`${label(p)}: strength left empty, because ${Object.entries(p.evidence.concentration.disputed).map(([s, v]) => `${s} says "${v}"`).join(" and ")}`);
  // Brands date a revived scent by its original, so an old year on a perfume still sold needs a second source.
  const sold = new Set(shop.matched.map((m) => `${m.perfume.house}|${m.perfume.name}`));
  const old = after.filter((p) => p.year && p.year < 1990 && (p.official_url || sold.has(`${p.house}|${p.name}`)) && !p.evidence.year?.agree.length);
  const fromShops = after.filter((p) => p.evidence.notes?.shop_lists && (p.evidence.notes.added || !["parfumo", "official", "fragrantica"].includes(p.evidence.notes.from)));
  const added = after.filter((p) => p.evidence.notes?.brand_adds?.length);
  return `# Catalogue run

| | Before | After |
| --- | --- | --- |
| Fragrances | ${before.length} | ${after.length} |
| Without a concentration | ${both((p) => !p.concentration)} |
| Without notes | ${both((p) => !allNotes(p).length)} |
| Without a perfumer | ${count(before, (p) => !cleanPerfumers(p.perfumers).length)} | ${count(after, (p) => !p.perfumers.length)} |
| Different note names | ${distinct(before, allNotes)} | ${distinct(after, allNotes)} |
| Different perfumers | ${distinct(before, (p) => p.perfumers ?? [])} | ${distinct(after, (p) => p.perfumers)} |

Brand sites: ${brand.records.length} fragrances read, ${brand.matched.length} matched, ${brand.ambiguous.length} unclear, ${brand.unknown.length} not in the catalogue.
Shops: ${shop.records.length} perfumes read, ${shop.matched.length} matched, ${shop.ambiguous.length} unclear.
Osmetheca: ${ref.matched.length} perfumes matched, ${ref.added.length} added, ${ref.ambiguous.length} unclear.
Fragrantica: ${frag.records.length} records, ${frag.matched.length} matched.
${section("New perfumes, from the brand's own site", fresh.map((p) => `${label(p)}: ${allNotes(p).join(", ") || "no notes"}`))}${section("New perfumes, from Osmetheca", ref.added.map((p) => `${label(p)}, ${p.year ?? "no year"}: ${allNotes(p).join(", ") || "no notes"}`))}${section("Notes that came from Osmetheca", ref.perfumes.filter((p) => p.evidence.notes?.osmetheca?.adds.length).map((p) => `${label(p)}: ${p.evidence.notes.osmetheca.adds.join(", ")}`))}${section("Sources that refused", skipped)}${section("Sources disagree", disputes)}${section("Year before 1990 on a perfume still sold, from one source", old.map((p) => `${label(p)}: ${p.year}`))}${section("Notes that came from shops", fromShops.map((p) => `${label(p)}: ${p.evidence.notes.added ? `added ${p.evidence.notes.added.join(", ")}` : `list from ${p.evidence.notes.from}`}`))}${section("Notes the brand names that ours lack", added.map((p) => `${label(p)}: ${p.evidence.notes.brand_adds.join(", ")}${p.evidence.notes.brand_source ? " (from its description)" : ""}`))}${section("Unclear matches", [...brand.ambiguous, ...shop.ambiguous, ...ref.ambiguous].map(({ record, candidates }) => `${label(record)}: could be ${candidates.map((c) => `${c.name} (${c.concentration ?? "strength unknown"}, ${c.year ?? "no year"})`).join(" or ")}`))}${section("On the brand's site but not in the catalogue", brand.unknown.map((r) => `${label(r)}: ${r.url}`))}`;
}
