import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [{ userAgent: "*", allow: "/", disallow: ["/account", "/auth/", "/design"] }],
    sitemap: new URL("/sitemap.xml", SITE_URL).toString(),
  };
}
