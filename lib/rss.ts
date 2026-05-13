import Parser from "rss-parser";

const parser = new Parser({
  timeout: 15_000,
  headers: { "User-Agent": "linkedin-posts-automation/0.1 (+https://github.com)" },
});

export interface RssEntry {
  guid: string;
  title: string;
  link: string;
  contentText: string;
  pubDate: Date | null;
}

export async function fetchRss(url: string): Promise<RssEntry[]> {
  const feed = await parser.parseURL(url);
  return feed.items.map((item) => {
    const raw = item["content:encoded"] ?? item.content ?? item.summary ?? "";
    return {
      guid: item.guid ?? item.id ?? item.link ?? `${url}#${item.title ?? ""}`,
      title: item.title ?? "(no title)",
      link: item.link ?? "",
      contentText: stripHtml(raw),
      pubDate: item.isoDate ? new Date(item.isoDate) : null,
    };
  });
}

function stripHtml(html: string): string {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, "")
    .replace(/<style[\s\S]*?<\/style>/gi, "")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/\s+/g, " ")
    .trim();
}
