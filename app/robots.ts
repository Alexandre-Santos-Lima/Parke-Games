import type { MetadataRoute } from "next";

// Read the URL at request time, not at build (CI builds without the domain).
export const dynamic = "force-dynamic";

const siteUrl = (
  process.env.BETTER_AUTH_URL ??
  process.env.NEXT_PUBLIC_APP_URL ??
  "http://localhost:3005"
).replace(/\/+$/, "");

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      // Admin/API têm nada de valor pra busca (e exigem login).
      disallow: ["/admin", "/api/"],
    },
    sitemap: `${siteUrl}/sitemap.xml`,
    host: siteUrl,
  };
}
