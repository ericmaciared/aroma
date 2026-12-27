// A readable account of a run: what changed, and what a person should look at.
import { allNotes } from "./compare.mjs";

const label = (p) => [p.house, p.name, p.concentration].filter(Boolean).join(", ");
const show = (v) => (Array.isArray(v) ? v.join(", ") : String(v));
const section = (title, lines) => (lines.length ? `\n## ${title} (${lines.length})\n\n${lines.map((l) => `- ${l}`).join("\n")}\n` : "");

export function report({ before, after, brand, frag, skipped, cleanPerfumers }) {
  const count = (list, test) => list.filter(test).length;
  const both = (test) => `${count(before, test)} | ${count(after, test)}`;
  const distinct = (list, pick) => new Set(list.flatMap(pick)).size;
  const disputes = [];
  for (const p of after) for (const [field, e] of Object.entries(p.evidence)) {
    if (e.differ) for (const [source, value] of Object.entries(e.differ)) disputes.push(`${label(p)}: ${field} is "${show(p[field])}" (${e.from}), but ${source} says "${show(value)}"`);
  }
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
Fragrantica: ${frag.records.length} records, ${frag.matched.length} matched.
${section("Sources that refused", skipped)}${section("Sources disagree", disputes)}${section("Notes the brand names that ours lack", added.map((p) => `${label(p)}: ${p.evidence.notes.brand_adds.join(", ")}${p.evidence.notes.brand_source ? " (from its description)" : ""}`))}${section("Unclear matches", brand.ambiguous.map(({ record, candidates }) => `${label(record)}: could be ${candidates.map((c) => `${c.name} (${c.concentration ?? "strength unknown"}, ${c.year ?? "no year"})`).join(" or ")}`))}${section("On the brand's site but not in the catalogue", brand.unknown.map((r) => `${label(r)}: ${r.url}`))}`;
}
