import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  const baseUrl = "https://pedrorojo.com";

  return {
    rules: [
      {
        userAgent: "*",
        allow: ["/", "/blog", "/blog/*", "/llms.txt", "/icon.svg", "/favicon.ico"],
        disallow: ["/api/*", "/login", "/ideas", "/drafts", "/history", "/sources"],
      },
    ],
    sitemap: `${baseUrl}/sitemap.xml`,
  };
}
