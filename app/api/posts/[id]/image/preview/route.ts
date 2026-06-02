import { NextResponse } from "next/server";
import { isAuthenticated } from "@/lib/dashboard-auth";
import { createServiceClient } from "@/lib/supabase/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Serve il PNG dell'immagine generata. Protetto da auth (la pubblica /history
 * non mostra immagini draft).
 */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await isAuthenticated())) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  const { id } = await params;
  const supabase = createServiceClient();

  const { data: post } = await supabase
    .from("posts")
    .select("image_b64")
    .eq("id", id)
    .maybeSingle();

  if (!post?.image_b64) {
    return NextResponse.json({ error: "no image" }, { status: 404 });
  }

  const buffer = Buffer.from(post.image_b64, "base64");
  return new NextResponse(new Uint8Array(buffer), {
    headers: {
      "Content-Type": "image/png",
      "Cache-Control": "no-store",
    },
  });
}
