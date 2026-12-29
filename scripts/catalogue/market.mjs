// Whether a perfume is still on the market. Sold out isn't gone: a shop that lists it counts.
// A page on its brand's own site is enough, or a shop's page saved with the profile (`sold_url`). market.json holds the rest, checked by hand in shops' ranges and in lists of
// discontinued perfumes, each under the source that says so. To change one, move its slug or add a source.
import market from "./market.json";

const listed = new Map();
for (const status of ["sold", "gone"])
  for (const [source, slugs] of Object.entries(market[status])) for (const slug of slugs) listed.set(slug, { status, source });

const onBrandSite = (p) => p.source === "official" || p.sold_url || p.official_url || p.image?.origin === "brand_site";

/** "sold", "gone", or "unknown" when nothing we read says either. market.json wins over an old page on the brand's site. */
export const marketStatus = (p) => listed.get(p._slug ?? p.slug)?.status ?? (onBrandSite(p) ? "sold" : "unknown");
