import { NextResponse } from "next/server";
import { isAuthenticated } from "@/lib/dashboard-auth";
import { createServiceClient } from "@/lib/supabase/server";
import { deleteLinkedInPost } from "@/lib/linkedin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Hard delete di un post pubblicato dalla History.
 *
 * - Se il post ha un `linkedin_post_id` e `deleteOnLinkedIn` != false (default),
 *   prova a eliminarlo anche da LinkedIn (best-effort).
 * - In ogni caso rimuove la riga dal DB, cosi' sparisce da History e dal blog
 *   pubblico (anche se la cancellazione LinkedIn fallisce: lo segnaliamo).
 *
 * A differenza del DELETE su /api/posts/[id] (vietato sui published), questo
 * endpoint e' pensato proprio per la storia.
 */
export async function DELETE(req: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await isAuthenticated())) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  const { id } = await params;

  const body = await req.json().catch(() => ({}));
  const deleteOnLinkedIn = body?.deleteOnLinkedIn !== false;

  const supabase = createServiceClient();
  const { data: post } = await supabase
    .from("posts")
    .select("id, linkedin_post_id")
    .eq("id", id)
    .maybeSingle();

  if (!post) return NextResponse.json({ error: "not found" }, { status: 404 });

  let linkedin: "deleted" | "failed" | "none" = "none";
  let linkedinError: string | undefined;

  if (deleteOnLinkedIn && post.linkedin_post_id) {
    try {
      await deleteLinkedInPost(post.linkedin_post_id);
      linkedin = "deleted";
    } catch (e) {
      linkedin = "failed";
      linkedinError = e instanceof Error ? e.message : String(e);
    }
  }

  const { error } = await supabase.from("posts").delete().eq("id", id);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  return NextResponse.json({ ok: true, linkedin, linkedinError });
}
