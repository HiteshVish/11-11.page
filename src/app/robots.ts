import type { MetadataRoute } from "next";
import { origin } from "@/lib/site";

export default function robots(): MetadataRoute.Robots {
  // One rule for search engines and AI retrieval crawlers including OAI-SearchBot.
  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/admin", "/api/"] },
    sitemap: origin + "/sitemap.xml",
  };
}
