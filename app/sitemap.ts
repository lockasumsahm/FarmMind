import type { MetadataRoute } from "next";
import { getSiteUrl } from "@/lib/site-url";

export default function sitemap(): MetadataRoute.Sitemap {
  const siteUrl = getSiteUrl();
  if (!siteUrl) return [];
  const lastModified = new Date();
  return ["/","/scan","/report","/satellite","/crop-doctor","/crops","/crop-plan","/water","/markets","/workspace","/research","/guide","/privacy","/terms"].map((path) => ({
    url: new URL(path, siteUrl).toString(),
    lastModified,
    changeFrequency: path === "/" ? "weekly" : "yearly",
    priority: path === "/" ? 1 : 0.3
  }));
}
