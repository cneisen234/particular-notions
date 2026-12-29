import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/megans-sourdough";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/api/", "/order/checkout"] },
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
