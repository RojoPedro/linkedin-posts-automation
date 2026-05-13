import { NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/server";
import { generateLinkedInPost } from "@/lib/llm/gemini";
import { isAuthenticated } from "@/lib/dashboard-auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 * Trigger manuale da dashboard: genera (o rigenera) il draft per UN post.
 * Cambia lo status da 'pending' -> 'draft'.
 */
export async function POST(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await isAuthenticated())) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  const { id } = await params;
  const supabase = createServiceClient();

  const { data: post, error } = await supabase
    .from("posts")
    .select("id, source_text, source_title, source_url, status")
    .eq("id", id)
    .single();

  if (error || !post) {
    return NextResponse.json({ error: "post not found" }, { status: 404 });
  }
  if (post.status === "published") {
    return NextResponse.json({ error: "post already published" }, { status: 400 });
  }

  try {
    const generated = await generateLinkedInPost({
      sourceText: post.source_text,
      sourceTitle: post.source_title,
      sourceUrl: post.source_url,
    });

    const { error: updateError } = await supabase
      .from("posts")
      .update({ generated_post: generated, status: "draft" })
      .eq("id", id);

    if (updateError) {
      return NextResponse.json({ error: updateError.message }, { status: 500 });
    }

    return NextResponse.json({ ok: true, generated_post: generated });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : String(err) },
      { status: 500 },
    );
  }
}
