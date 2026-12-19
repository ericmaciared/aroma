import type { MetadataRoute } from "next";
import { listPerfumeSlugs } from "@/lib/catalog";
import { SITE_URL } from "@/lib/site";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const slugs = await listPerfumeSlugs();
  const at = (p: string) => new URL(p, SITE_URL).toString();
  return [
    { url: at("/"), changeFrequency: "daily", priority: 1 },
    { url: at("/search"), changeFrequency: "daily", priority: 0.8 },
    { url: at("/map"), changeFrequency: "weekly", priority: 0.7 },
    ...slugs.map((slug) => ({ url: at(`/perfume/${slug}`), changeFrequency: "weekly" as const, priority: 0.7 })),
  ];
}
