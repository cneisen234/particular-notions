// Pilot Light reads these pages too, to know the business.

import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/megans-sourdough";

export default function sitemap(): MetadataRoute.Sitemap {
  return ["/", "/about", "/order", "/faq", "/contact"].map((path) => ({ url: `${SITE_URL}${path}` }));
}
