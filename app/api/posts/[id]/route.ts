import { NextResponse } from "next/server";
import { z } from "zod";
import { isAuthenticated } from "@/lib/dashboard-auth";
import { createServiceClient } from "@/lib/supabase/server";
import type { Database } from "@/lib/types/database";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const patchSchema = z.object({
  text: z.string().min(1).max(5000).optional(),
  tldr: z.array(z.string()).optional(),
  critical_analysis: z.string().optional(),
  takeaway: z.string().optional(),
  poll_question: z.string().optional(),
});

/**
 * Salva le modifiche al post (testo, TL;DR, analisi critica, sondaggio) senza pubblicare.
 */
export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await isAuthenticated())) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  const { id } = await params;

  const json = await req.json().catch(() => null);
  const parsed = patchSchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "invalid body", details: parsed.error.flatten() },
      { status: 400 },
    );
  }

  const supabase = createServiceClient();
  const { data: post } = await supabase
    .from("posts")
    .select("status")
    .eq("id", id)
    .maybeSingle();

  if (!post) return NextResponse.json({ error: "not found" }, { status: 404 });
  if (post.status === "published") {
    return NextResponse.json(
      { error: "non puoi modificare un post pubblicato" },
      { status: 400 },
    );
  }

  const updates: Database["public"]["Tables"]["posts"]["Update"] = {
    status: post.status === "pending" ? "draft" : post.status,
  };

  if (parsed.data.text !== undefined) updates.generated_post = parsed.data.text;
  if (parsed.data.tldr !== undefined) updates.tldr = parsed.data.tldr;
  if (parsed.data.critical_analysis !== undefined) updates.critical_analysis = parsed.data.critical_analysis;
  if (parsed.data.takeaway !== undefined) updates.takeaway = parsed.data.takeaway;
  if (parsed.data.poll_question !== undefined) updates.poll_question = parsed.data.poll_question;

  const { error } = await supabase.from("posts").update(updates).eq("id", id);

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true, updated: Object.keys(updates) });
}

/**
 * Hard delete di un draft / pending.
 */
export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await isAuthenticated())) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  const { id } = await params;
  const supabase = createServiceClient();

  const { data: post } = await supabase
    .from("posts")
    .select("status")
    .eq("id", id)
    .maybeSingle();

  if (!post) return NextResponse.json({ error: "not found" }, { status: 404 });
  if (post.status === "published") {
    return NextResponse.json(
      { error: "non puoi eliminare un post pubblicato" },
      { status: 400 },
    );
  }

  const { error } = await supabase.from("posts").delete().eq("id", id);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true });
}
