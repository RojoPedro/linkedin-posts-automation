import type { MetadataRoute } from "next";
import { getPublishedMemePosts } from "@/lib/blog";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL || "https://www.pedrorojo.com";

  let posts: Array<{ id: string; published_at: string | null }> = [];
  try {
    const fetched = await getPublishedMemePosts();
    posts = fetched.map((p) => ({
      id: p.id,
      published_at: p.published_at,
    }));
  } catch (err) {
    console.warn("Sitemap post fetch error:", err);
  }

  const postEntries: MetadataRoute.Sitemap = posts.map((post) => ({
    url: `${baseUrl}/blog/${post.id}`,
    lastModified: post.published_at ? new Date(post.published_at) : new Date(),
    changeFrequency: "weekly",
    priority: 0.8,
  }));

  return [
    {
      url: baseUrl,
      lastModified: new Date(),
      changeFrequency: "daily",
      priority: 1.0,
    },
    {
      url: `${baseUrl}/blog`,
      lastModified: new Date(),
      changeFrequency: "daily",
      priority: 0.9,
    },
    ...postEntries,
  ];
}
