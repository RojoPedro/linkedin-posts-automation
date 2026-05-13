import { NextResponse } from "next/server";
import { z } from "zod";
import { isAuthorizedCronRequest } from "@/lib/auth";
import { createServiceClient } from "@/lib/supabase/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const payloadSchema = z.object({
  source_text: z.string().min(20),
  source_title: z.string().optional(),
  source_url: z.string().url().optional(),
  source_name: z.string().optional(), // nome leggibile della newsletter (es. "TLDR Tech")
});

/**
 * Ingestione manuale / via inoltro email (Cloudflare Email Routing -> Worker -> qui).
 * Salva la newsletter come post `pending`. La generazione del draft avverra'
 * via cron separato o trigger manuale su /api/posts/generate.
 */
export async function POST(req: Request) {
  if (!isAuthorizedCronRequest(req)) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const json = await req.json().catch(() => null);
  const parsed = payloadSchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "invalid payload", details: parsed.error.flatten() },
      { status: 400 },
    );
  }

  const supabase = createServiceClient();
  const { data, error } = await supabase
    .from("posts")
    .insert({
      source_text: parsed.data.source_text,
      source_title: parsed.data.source_title ?? null,
      source_url: parsed.data.source_url ?? null,
      status: "pending",
    })
    .select("id")
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ ok: true, post_id: data.id });
}
