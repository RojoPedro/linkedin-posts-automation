import { serverEnv } from "@/lib/env";

export interface ImgflipTemplate {
  id: string;
  name: string;
  url: string;
  width: number;
  height: number;
  box_count: number;
}

interface GetMemesResponse {
  success: boolean;
  data?: { memes: ImgflipTemplate[] };
  error_message?: string;
}

interface CaptionImageResponse {
  success: boolean;
  data?: { url: string; page_url: string };
  error_message?: string;
}

// Cache in module scope. La lista cambia raramente -> refresh ogni 24h.
let cachedTemplates: ImgflipTemplate[] | null = null;
let cachedAt = 0;
const CACHE_TTL_MS = 24 * 60 * 60 * 1000;

/**
 * Lista top ~100 template Imgflip. No auth richiesta.
 */
export async function listImgflipTemplates(): Promise<ImgflipTemplate[]> {
  if (cachedTemplates && Date.now() - cachedAt < CACHE_TTL_MS) {
    return cachedTemplates;
  }
  const res = await fetch("https://api.imgflip.com/get_memes", {
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`Imgflip get_memes HTTP ${res.status}`);
  const data = (await res.json()) as GetMemesResponse;
  if (!data.success || !data.data) {
    throw new Error(`Imgflip get_memes: ${data.error_message ?? "unknown"}`);
  }
  cachedTemplates = data.data.memes;
  cachedAt = Date.now();
  return cachedTemplates;
}

/**
 * Renderizza un meme con i testi passati. Richiede credenziali Imgflip
 * (account free su imgflip.com). Rate-limit: ~100/giorno per account free.
 */
export async function captionImgflipMeme(args: {
  templateId: string;
  texts: string[];
}): Promise<{ url: string; pageUrl: string }> {
  try {
    const env = serverEnv();
    if (!env.IMGFLIP_USERNAME || !env.IMGFLIP_PASSWORD) {
      const templates = await listImgflipTemplates();
      const t = templates.find((x) => x.id === args.templateId) || templates[0];
      return { url: t.url, pageUrl: t.url };
    }

    const body = new URLSearchParams();
    body.append("template_id", args.templateId);
    body.append("username", env.IMGFLIP_USERNAME);
    body.append("password", env.IMGFLIP_PASSWORD);
    args.texts.forEach((t, i) => {
      body.append(`boxes[${i}][text]`, t ?? "");
    });

    const res = await fetch("https://api.imgflip.com/caption_image", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body,
    });
    if (!res.ok) throw new Error(`Imgflip caption_image HTTP ${res.status}`);

    const data = (await res.json()) as CaptionImageResponse;
    if (!data.success || !data.data) {
      throw new Error(`Imgflip caption_image: ${data.error_message ?? "unknown"}`);
    }
    return { url: data.data.url, pageUrl: data.data.page_url };
  } catch (err) {
    console.warn("captionImgflipMeme fallback to base template:", err);
    const templates = await listImgflipTemplates();
    const t = templates.find((x) => x.id === args.templateId) || templates[0];
    return { url: t?.url || "https://i.imgflip.com/1g8my4.jpg", pageUrl: t?.url || "" };
  }
}

/**
 * Fetch bytes di una URL Imgflip (i_imgflip_com host).
 */
export async function fetchImgflipBytes(url: string): Promise<Buffer> {
  const res = await fetch(url, { cache: "no-store" });
  if (!res.ok) throw new Error(`Imgflip image fetch HTTP ${res.status}`);
  return Buffer.from(await res.arrayBuffer());
}
