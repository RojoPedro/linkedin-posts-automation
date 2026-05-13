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

/**
 * Voyager API e' l'API interna che usa il frontend LinkedIn stesso.
 * Ritorna JSON pulito con contatori esatti anche per low-engagement (es. 1 like).
 * Richiede il cookie li_at + il CSRF token estratto dal cookie JSESSIONID.
 */
async function fetchSocialCountsVoyager(
  context: BrowserContext,
  urn: string,
): Promise<{ likes: number; comments: number } | null> {
  try {
    const cookies = await context.cookies("https://www.linkedin.com");
    const jsession = cookies.find((c) => c.name === "JSESSIONID");
    if (!jsession) {
      console.log(`[scraper]   voyager: no JSESSIONID cookie, skip`);
      return null;
    }
    // JSESSIONID arriva come "ajax:1234..." (a volte tra virgolette).
    const csrfToken = jsession.value.replace(/^"|"$/g, "");

    const encodedUrn = encodeURIComponent(urn);
    const url = `https://www.linkedin.com/voyager/api/feed/socialActivityCounts/${encodedUrn}`;

    const res = await context.request.get(url, {
      headers: {
        "csrf-token": csrfToken,
        accept: "application/vnd.linkedin.normalized+json+2.1",
        "x-restli-protocol-version": "2.0.0",
        "x-li-lang": "it_IT",
      },
      timeout: 15_000,
      failOnStatusCode: false,
      maxRedirects: 0,
    });

    if (!res.ok()) {
      console.log(`[scraper]   voyager: HTTP ${res.status()}`);
      return null;
    }
    const data = (await res.json()) as { numLikes?: number; numComments?: number };
    return {
      likes: typeof data.numLikes === "number" ? data.numLikes : 0,
      comments: typeof data.numComments === "number" ? data.numComments : 0,
    };
  } catch (e) {
    console.log(
      `[scraper]   voyager error:`,
      e instanceof Error ? e.message : String(e),
    );
    return null;
  }
}

async function scrapePostHtmlFallback(
  context: BrowserContext,
  urn: string,
): Promise<ScrapedPost> {
  const page = await context.newPage();
  try {
    const url = `https://www.linkedin.com/feed/update/${encodeURIComponent(urn)}/`;
    await page.goto(url, { waitUntil: "domcontentloaded", timeout: 45_000 });

    await page
      .waitForSelector(".social-details-social-counts, .feed-shared-social-action-bar", {
        timeout: 8_000,
      })
      .catch(() => undefined);
    await page.waitForTimeout(2000);
    await page.evaluate(() => window.scrollBy(0, 600));
    await page.waitForTimeout(1500);

    const domCounts = await page.evaluate(() => {
      const out: { likes: number | null; comments: number | null } = {
        likes: null,
        comments: null,
      };
      const candidates = Array.from(document.querySelectorAll<HTMLElement>("[aria-label]"));
      for (const el of candidates) {
        const label = (el.getAttribute("aria-label") || "").toLowerCase();
        const m = label.match(
          /([\d.,]+)\s*([kkmm])?\s*(reaction|reactions|reazione|reazioni|mi piace|like|likes|comment|comments|commento|commenti)/i,
        );
        if (!m) continue;
        let n = parseFloat(m[1].replace(/\./g, "").replace(",", "."));
        if (!Number.isFinite(n)) continue;
        const suffix = (m[2] || "").toLowerCase();
        if (suffix === "k") n *= 1000;
        if (suffix === "m") n *= 1_000_000;
        const kind = m[3].toLowerCase();
        if (out.likes === null && /reaction|reazione|reazioni|mi piace|like/.test(kind)) {
          out.likes = Math.round(n);
        } else if (out.comments === null && /comment|commento|commenti/.test(kind)) {
          out.comments = Math.round(n);
        }
      }
      return out;
    });

    const text = await page.innerText("body");
    const textLikes =
      text.match(/([\d.,]+\s*[kKmM]?)\s+(?:reaction|reactions|reazione|reazioni)/i)?.[1] ||
      text.match(/([\d.,]+\s*[kKmM]?)\s+(?:mi piace|likes?)/i)?.[1] ||
      null;
    const textComments =
      text.match(/([\d.,]+\s*[kKmM]?)\s+(?:comment|comments|commento|commenti)/i)?.[1] || null;

    const likes = domCounts.likes ?? (textLikes ? parseCount(textLikes) ?? 0 : 0);
    const comments = domCounts.comments ?? (textComments ? parseCount(textComments) ?? 0 : 0);

    console.log(
      `[scraper]   html fallback: dom={l:${domCounts.likes},c:${domCounts.comments}} text={l:${textLikes},c:${textComments}}`,
    );

    return { linkedin_post_id: urn, likes, comments };
  } finally {
    await page.close();
  }
}

async function scrapePost(context: BrowserContext, urn: string): Promise<ScrapedPost> {
  // 1) Voyager API — sorgente di verita' primaria
  const voyager = await fetchSocialCountsVoyager(context, urn);
  if (voyager) {
    console.log(`[scraper]   voyager: likes=${voyager.likes} comments=${voyager.comments}`);
    return { linkedin_post_id: urn, likes: voyager.likes, comments: voyager.comments };
  }
  // 2) Fallback HTML scrape
  console.log(`[scraper]   voyager unavailable, fallback HTML scrape`);
  return scrapePostHtmlFallback(context, urn);
}

async function verifyLoggedIn(context: BrowserContext): Promise<void> {
  // JSESSIONID e' settato manualmente da main() (auto-consistente con CSRF).
  // Verifichiamo solo che il cookie sia stato registrato dal context.
  const cookies = await context.cookies("https://www.linkedin.com");
  const jsession = cookies.find((c) => c.name === "JSESSIONID");
  if (!jsession) {
    throw new Error("JSESSIONID non presente nel context (errore di setup interno).");
  }
  const csrfToken = jsession.value.replace(/^"|"$/g, "");

  // 2) Retry con CSRF token. Se 401/403 -> sessione invalida.
  const probe = await context.request.get("https://www.linkedin.com/voyager/api/me", {
    headers: {
      "csrf-token": csrfToken,
      accept: "application/vnd.linkedin.normalized+json+2.1",
    },
    timeout: 15_000,
    failOnStatusCode: false,
    maxRedirects: 0,
  });

  if (probe.status() === 401 || probe.status() === 403) {
    throw new Error(
      `Sessione non valida: voyager /me HTTP ${probe.status()}. Rigenera LINKEDIN_LI_AT_COOKIE.`,
    );
  }
  if (!probe.ok()) {
    console.log(
      `[scraper]   verify: voyager /me HTTP ${probe.status()} (procedo comunque)`,
    );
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
  // li_at: cookie utente. JSESSIONID: auto-generato; LinkedIn voyager spesso
  // valida solo la consistenza cookie<>header csrf-token, non lo stato server.
  // Cosi' bypassiamo il problema del bootstrap che redirect-loop dai runner.
  const fakeJsession = `ajax:${Math.floor(Math.random() * 1e19)
    .toString()
    .padStart(19, "0")}`;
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
    {
      name: "JSESSIONID",
      value: `"${fakeJsession}"`,
      domain: ".linkedin.com",
      path: "/",
      secure: true,
      sameSite: "None",
    },
  ]);

  try {
    console.log(`[scraper] verifico sessione...`);
    await verifyLoggedIn(context);
    console.log(`[scraper] sessione OK`);

    console.log(`[scraper] scraping profilo...`);
    let profile: ScrapedProfile | null = null;
    try {
      profile = await scrapeProfile(context);
      console.log(
        `[scraper]   followers=${profile.followers} connections=${profile.connections}`,
      );
    } catch (e) {
      // LinkedIn a volte va in redirect loop su /in/me/ dai runner GH Actions.
      // Non blocchiamo lo scraping dei post: meglio mantenere i dati profilo
      // precedenti che azzerarli. Passiamo profile=undefined al webhook.
      console.error(
        `[scraper]   profile scrape FAILED (non blocking, skipping profile update):`,
        e instanceof Error ? e.message : e,
      );
    }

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
    const payload: { date: string; profile?: ScrapedProfile; posts: ScrapedPost[] } = {
      date,
      posts,
    };
    if (profile) payload.profile = profile;
    const result = await postResults(payload);
    console.log(`[scraper] webhook response:`, result);
  } finally {
    await browser.close();
  }
}

main().catch((e) => {
  console.error("[scraper] FATAL:", e);
  process.exit(1);
});
