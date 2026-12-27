import type { MetadataRoute } from "next";
import { entityHref, getIndex, listPerfumeSlugs, type EntityKind } from "@/lib/catalog";
import { LANGUAGES, LEGAL_PAGES, legalHref, type Language } from "@/content/legal";
import { LEGAL } from "@/lib/legal";
import { SITE_URL } from "@/lib/site";

const KINDS: [EntityKind, string][] = [["house", "/houses"], ["note", "/notes"], ["perfumer", "/perfumers"]];

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [slugs, ...indexes] = await Promise.all([listPerfumeSlugs(), ...KINDS.map(([k]) => getIndex(k))]);
  const at = (p: string) => new URL(p, SITE_URL).toString();
  return [
    { url: at("/"), changeFrequency: "daily", priority: 1 },
    { url: at("/search"), changeFrequency: "daily", priority: 0.8 },
    { url: at("/map"), changeFrequency: "weekly", priority: 0.7 },
    { url: at("/notes/world"), changeFrequency: "monthly", priority: 0.6 },
    ...(LEGAL.published ? LEGAL_PAGES.flatMap((p) => (Object.keys(LANGUAGES) as Language[]).map((l) => ({ url: at(legalHref(p, l)), changeFrequency: "yearly" as const, priority: 0.2 }))) : []),
    ...KINDS.map(([, path]) => ({ url: at(path), changeFrequency: "weekly" as const, priority: 0.6 })),
    ...KINDS.flatMap(([kind], i) => indexes[i].map((e) => ({ url: at(entityHref(kind, e.slug)), changeFrequency: "weekly" as const, priority: kind === "house" ? 0.7 : 0.5 }))),
    ...slugs.map((slug) => ({ url: at(`/perfume/${slug}`), changeFrequency: "weekly" as const, priority: 0.7 })),
  ];
}
