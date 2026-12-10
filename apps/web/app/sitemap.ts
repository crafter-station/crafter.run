import type { MetadataRoute } from "next"

import { sitemapEntries } from "@/lib/sitemap-entries"

// Community Ships come from the API; refresh the list hourly like the homepage.
export const revalidate = 3600

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  return sitemapEntries()
}
