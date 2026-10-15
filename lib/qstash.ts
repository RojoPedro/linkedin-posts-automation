import { Client, Receiver } from "@upstash/qstash";

let _qstashClient: Client | null = null;

export function getQStashClient(): Client {
  if (!_qstashClient) {
    const token = process.env.QSTASH_TOKEN;
    if (!token) {
      throw new Error("Variabile QSTASH_TOKEN mancante.");
    }
    _qstashClient = new Client({
      token,
      baseUrl: process.env.QSTASH_URL || "https://qstash-eu-central-1.upstash.io",
    });
  }
  return _qstashClient;
}

export function getQStashReceiver(): Receiver | null {
  const currentSigningKey = process.env.QSTASH_CURRENT_SIGNING_KEY;
  const nextSigningKey = process.env.QSTASH_NEXT_SIGNING_KEY;
  if (!currentSigningKey || !nextSigningKey) {
    return null;
  }
  return new Receiver({
    currentSigningKey,
    nextSigningKey,
  });
}

function getWebhookTargetUrl(postId: string): string {
  const base =
    process.env.NEXT_PUBLIC_APP_URL ||
    process.env.NEXT_PUBLIC_SITE_URL ||
    (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "") ||
    (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : "") ||
    "https://pedrorojo.com";
  return `${base.replace(/\/$/, "")}/api/posts/${postId}/publish-scheduled`;
}

/**
 * Pianifica l'esecuzione della pubblicazione tramite QStash.
 * QStash consegnerà una chiamata POST a `targetUrl` all'orario specificato.
 */
export async function schedulePostWithQStash(args: {
  postId: string;
  publishAt: Date;
}): Promise<{ messageId: string }> {
  const client = getQStashClient();
  const targetUrl = getWebhookTargetUrl(args.postId);
  const cronSecret = process.env.CRON_SECRET || "";

  // notBefore accetta secondi unix
  const notBeforeSeconds = Math.floor(args.publishAt.getTime() / 1000);

  const res = await client.publishJSON({
    url: targetUrl,
    body: {
      postId: args.postId,
      scheduledAt: args.publishAt.toISOString(),
    },
    notBefore: notBeforeSeconds,
    headers: {
      Authorization: `Bearer ${cronSecret}`,
      "Content-Type": "application/json",
    },
    retries: 3,
  });

  return { messageId: res.messageId };
}

/**
 * Cancella un messaggio programmato su QStash se l'utente annulla la programmazione.
 */
export async function cancelQStashMessage(messageId: string): Promise<boolean> {
  try {
    const client = getQStashClient();
    await client.messages.delete(messageId);
    return true;
  } catch (err) {
    console.warn(`Impossibile cancellare messaggio QStash ${messageId}:`, err);
    return false;
  }
}
