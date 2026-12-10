// The site's address, for the sitemap and robots file: NEXT_PUBLIC_SITE_URL, else the shop's own domain.
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || "https://www.megans-sourdough.com").replace(/\/+$/, "");
