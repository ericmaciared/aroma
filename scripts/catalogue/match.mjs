// Finds which catalogue perfume a record from another source is about.
import { concentrationOf, plain } from "./standardize.mjs";

const STATED = /\b(extrait de parfum|eau de parfum|eau de toilette|eau de cologne|extrait)\b/g;
const nameKey = (name, house) => {
  const h = plain(house);
  const key = plain(name).replace(STATED, " ").replace(/\s+/g, " ").trim();
  return key.startsWith(h + " ") ? key.slice(h.length + 1) : key;
};
const unnumbered = (key) => key.replace(/^\d+ /, "");

/**
 * Pairs `records` with `base` entries of the same house. A name alone decides only when it leaves
 * one possibility: with two strengths of one name on either side, the strength must agree, or the
 * record is returned as ambiguous for a person to look at.
 */
export function matchRecords(base, records) {
  const index = new Map();
  const put = (k, p) => index.set(k, [...(index.get(k) ?? []), p]);
  for (const p of base) {
    const h = plain(p.house), k = nameKey(p.name, p.house);
    put(`${h}|${k}`, p);
    if (unnumbered(k) !== k) put(`${h}|#${unnumbered(k)}`, p);
  }
  const strengths = new Map();   // how many different strengths this source sells under one name
  for (const r of records) {
    const k = `${plain(r.house)}|${nameKey(r.name, r.house)}`;
    strengths.set(k, (strengths.get(k) ?? new Set()).add(r.concentration ?? null));
  }

  const matched = [], ambiguous = [], unknown = [];
  for (const record of records) {
    const h = plain(record.house), k = nameKey(record.name, record.house);
    const found = index.get(`${h}|${k}`) ?? index.get(`${h}|#${unnumbered(k)}`) ?? [];
    if (!found.length) { unknown.push(record); continue; }
    const agree = record.concentration ? found.filter((p) => concentrationOf(p.concentration) === record.concentration) : [];
    const only = strengths.get(`${h}|${k}`).size === 1;
    const pick = agree.length === 1 ? agree[0]
      : agree.length === 0 && found.length === 1 && only && !(record.concentration && found[0].concentration) ? found[0]
      : null;
    if (pick) matched.push({ perfume: pick, record });
    else ambiguous.push({ record, candidates: found });
  }
  return { matched, ambiguous, unknown };
}
