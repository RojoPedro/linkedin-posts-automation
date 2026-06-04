import { NextResponse } from "next/server";
import { isAuthenticated } from "@/lib/dashboard-auth";
import { createServiceClient } from "@/lib/supabase/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * "Scarta" un'idea (pending) o un draft: status -> archived.
 * Soft delete: il record resta (preserva dedup RSS), ma sparisce da Idee/Draft.
 */
export async function POST(_req: Request, { params }: { params: Promise<{ id: string }> }) {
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
    return NextResponse.json({ error: "non puoi scartare un post pubblicato" }, { status: 400 });
  }

  const { error } = await supabase.from("posts").update({ status: "archived" }).eq("id", id);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true });
}
