import type { MetadataRoute } from "next";
import { home } from "@/lib/site";

export default function sitemap(): MetadataRoute.Sitemap {
  return [{ url: home }];
}
