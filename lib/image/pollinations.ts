/**
 * Pollinations.ai: image generation gratuita, senza chiave API.
 * GET https://image.pollinations.ai/prompt/<prompt>?width=W&height=H&model=flux&nologo=true
 * → PNG/JPEG bytes.
 */
export async function fetchPollinationsImage(args: {
  prompt: string;
  width: number;
  height: number;
  seed?: number;
}): Promise<Buffer> {
  const seed = args.seed ?? Math.floor(Math.random() * 1_000_000);
  const params = new URLSearchParams({
    width: args.width.toString(),
    height: args.height.toString(),
    model: "flux",
    nologo: "true",
    seed: seed.toString(),
  });
  const url = `https://image.pollinations.ai/prompt/${encodeURIComponent(args.prompt)}?${params}`;

  const res = await fetch(url, {
    signal: AbortSignal.timeout(60_000),
  });
  if (!res.ok) {
    throw new Error(`Pollinations error: HTTP ${res.status} ${await res.text().catch(() => "")}`);
  }
  const arrayBuffer = await res.arrayBuffer();
  return Buffer.from(arrayBuffer);
}
