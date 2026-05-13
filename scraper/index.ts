import { chromium, type BrowserContext, type Page } from "playwright";

// ---------- env ----------
const LI_AT = required("LINKEDIN_LI_AT_COOKIE");
const CRON_SECRET = required("CRON_SECRET");
const BASE_URL = required("WEBHOOK_BASE_URL").replace(/\/$/, "");

function required(name: string): string {
  const v = process.env[name];
  if (!v) throw new Error(`Missing env var: ${name}`);
  return v;
}

// ---------- types ----------
interface ManifestPost {
  linkedin_post_id: string;
  source_title: string | null;
}

interface ScrapedProfile {
  followers: number | null;
  connections: number | null;
}

interface ScrapedPost {
  linkedin_post_id: string;
  likes: number;
  comments: number;
}

// ---------- helpers ----------

function parseCount(raw: string): number | null {
  const m = raw.match(/([0-9]+(?:[.,][0-9]+)?)\s*([kKmM])?/);
  if (!m) return null;
  const n = parseFloat(m[1].replace(/\./g, "").replace(",", "."));
  if (Number.isNaN(n)) return null;
  const suffix = (m[2] ?? "").toLowerCase();
  if (suffix === "k") return Math.round(n * 1000);
  if (suffix === "m") return Math.round(n * 1_000_000);
  return Math.round(n);
}

async function jitterDelay(minMs: number, maxMs: number): Promise<void> {
  const ms = minMs + Math.random() * (maxMs - minMs);
  await new Promise((r) => setTimeout(r, ms));
}

async function fetchManifest(): Promise<ManifestPost[]> {
  const res = await fetch(`${BASE_URL}/api/scraper/manifest`, {
    headers: { Authorization: `Bearer ${CRON_SECRET}` },
  });
  if (!res.ok) {
    throw new Error(`manifest fetch failed: ${res.status} ${await res.text()}`);
  }
  const data = (await res.json()) as { posts: ManifestPost[] };
  return data.posts;
}

async function postResults(payload: unknown): Promise<unknown> {
  const res = await fetch(`${BASE_URL}/api/webhooks/scraper`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${CRON_SECRET}`,
    },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    throw new Error(`webhook post failed: ${res.status} ${await res.text()}`);
  }
  return res.json();
}

// ---------- scraping ----------

async function scrapeProfile(context: BrowserContext): Promise<ScrapedProfile> {
  const page = await context.newPage();
  try {
    await page.goto("https://www.linkedin.com/in/me/", {
      waitUntil: "domcontentloaded",
      timeout: 45_000,
    });
    await page.waitForTimeout(3000);
    const bodyText = await page.innerText("body");

    // Pattern follower: "1.234 follower" / "1,234 followers"
    const followersMatch = bodyText.match(
      /([\d.,]+\s*[kKmM]?)\s+(?:follower|followers|seguaci)/i,
    );
    const connectionsMatch = bodyText.match(
      /([\d.,]+\s*[kKmM]?)\+?\s+(?:collegamenti|connections|connessioni)/i,
    );

    return {
      followers: followersMatch ? parseCount(followersMatch[1]) : null,
      connections: connectionsMatch ? parseCount(connectionsMatch[1]) : null,
    };
  } finally {
    await page.close();
  }
}

async function scrapePost(
  context: BrowserContext,
  urn: string,
): Promise<ScrapedPost> {
  const page = await context.newPage();
  try {
    const url = `https://www.linkedin.com/feed/update/${encodeURIComponent(urn)}/`;
    await page.goto(url, { waitUntil: "domcontentloaded", timeout: 45_000 });
    await page.waitForTimeout(3500);

    // Espandi i contatori scrollando un po' (a volte sono lazy)
    await page.evaluate(() => window.scrollBy(0, 400));
    await page.waitForTimeout(800);

    const text = await page.innerText("body");

    const reactionsMatch =
      text.match(/([\d.,]+\s*[kKmM]?)\s+(?:reaction|reactions|reazione|reazioni)/i) ||
      text.match(/([\d.,]+\s*[kKmM]?)\s+(?:mi piace|likes?)/i);

    const commentsMatch =
      text.match(/([\d.,]+\s*[kKmM]?)\s+(?:comment|comments|commento|commenti)/i);

    return {
      linkedin_post_id: urn,
      likes: reactionsMatch ? parseCount(reactionsMatch[1]) ?? 0 : 0,
      comments: commentsMatch ? parseCount(commentsMatch[1]) ?? 0 : 0,
    };
  } finally {
    await page.close();
  }
}

async function verifyLoggedIn(context: BrowserContext): Promise<void> {
  const page: Page = await context.newPage();
  try {
    await page.goto("https://www.linkedin.com/feed/", {
      waitUntil: "domcontentloaded",
      timeout: 30_000,
    });
    const url = page.url();
    if (url.includes("/login") || url.includes("/checkpoint") || url.includes("/uas/login")) {
      throw new Error(
        `Sessione non valida: il cookie li_at e' scaduto o non valido. URL atterrato: ${url}`,
      );
    }
  } finally {
    await page.close();
  }
}

// ---------- main ----------

async function main() {
  console.log(`[scraper] base url: ${BASE_URL}`);
  const manifest = await fetchManifest();
  console.log(`[scraper] manifest: ${manifest.length} post da scrapare`);

  const browser = await chromium.launch({
    headless: true,
    args: ["--disable-blink-features=AutomationControlled"],
  });
  const context = await browser.newContext({
    userAgent:
      "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Safari/605.1.15",
    viewport: { width: 1366, height: 800 },
    locale: "it-IT",
    timezoneId: "Europe/Rome",
  });
  await context.addCookies([
    {
      name: "li_at",
      value: LI_AT,
      domain: ".linkedin.com",
      path: "/",
      httpOnly: true,
      secure: true,
      sameSite: "None",
    },
  ]);

  try {
    console.log(`[scraper] verifico sessione...`);
    await verifyLoggedIn(context);
    console.log(`[scraper] sessione OK`);

    console.log(`[scraper] scraping profilo...`);
    const profile = await scrapeProfile(context);
    console.log(
      `[scraper]   followers=${profile.followers} connections=${profile.connections}`,
    );

    const posts: ScrapedPost[] = [];
    for (const p of manifest) {
      const label = p.source_title?.slice(0, 50) ?? p.linkedin_post_id;
      console.log(`[scraper] scraping post: ${label}`);
      try {
        const r = await scrapePost(context, p.linkedin_post_id);
        console.log(`[scraper]   likes=${r.likes} comments=${r.comments}`);
        posts.push(r);
      } catch (e) {
        console.error(`[scraper]   FAILED:`, e);
      }
      await jitterDelay(2000, 5000);
    }

    const date = new Date().toISOString().slice(0, 10);
    console.log(`[scraper] POST a /api/webhooks/scraper per data=${date}`);
    const result = await postResults({ date, profile, posts });
    console.log(`[scraper] webhook response:`, result);
  } finally {
    await browser.close();
  }
}

main().catch((e) => {
  console.error("[scraper] FATAL:", e);
  process.exit(1);
});
