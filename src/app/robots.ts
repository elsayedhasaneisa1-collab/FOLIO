import type { MetadataRoute } from "next";
import { envOrigin } from "@/lib/origin";

export default function robots(): MetadataRoute.Robots {
  const base = envOrigin();
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        // Private areas, APIs and per-user tools are never indexed.
        disallow: ["/dashboard", "/admin", "/studio", "/api/", "/preview/", "/q/"],
      },
    ],
    ...(base ? { sitemap: `${base}/sitemap.xml`, host: base } : {}),
  };
}
