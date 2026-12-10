// Every public page (docs/site-conventions.md §6, in Pilot Light): Pilot Light
// reads them as Lena's knowledge. Checkout and the API are left out.

import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site-url";

export default function sitemap(): MetadataRoute.Sitemap {
  return ["/", "/about", "/order", "/faq", "/contact"].map((path) => ({ url: `${SITE_URL}${path}` }));
}
