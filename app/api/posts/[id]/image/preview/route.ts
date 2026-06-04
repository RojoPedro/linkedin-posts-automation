import { NextResponse } from "next/server";
import { isAuthenticated } from "@/lib/dashboard-auth";
import { createServiceClient } from "@/lib/supabase/server";
import { composeFinalImage, composeHeaderPanel } from "@/lib/image/compose";
import { fetchImgflipBytes } from "@/lib/image/imgflip";
import sizeOf from "image-size";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 30;

/**
 * Preview di una parte del compositing:
 *  - ?part=header   -> pannello header standalone (titolo + sottotitolo)
 *  - ?part=meme     -> redirect alla URL Imgflip (no re-render)
 *  - ?part=composed -> immagine finale stacked (header + meme)
 *
 * Default: composed.
 */
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await isAuthenticated())) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  const { id } = await params;
  const url = new URL(req.url);
  const part = (url.searchParams.get("part") ?? "composed") as "header" | "meme" | "composed";

  const supabase = createServiceClient();
  const { data: post } = await supabase
    .from("posts")
    .select("header_title, header_subtitle, meme_image_url")
    .eq("id", id)
    .maybeSingle();

  if (!post) return NextResponse.json({ error: "post not found" }, { status: 404 });

  try {
    if (part === "header") {
      if (!post.header_title || !post.header_subtitle) {
        return NextResponse.json({ error: "header non ancora generato" }, { status: 404 });
      }
      const png = await composeHeaderPanel({
        title: post.header_title,
        subtitle: post.header_subtitle,
      });
      return new NextResponse(new Uint8Array(png), {
        headers: { "Content-Type": "image/png", "Cache-Control": "no-store" },
      });
    }

    if (part === "meme") {
      if (!post.meme_image_url) {
        return NextResponse.json({ error: "meme non ancora generato" }, { status: 404 });
      }
      return NextResponse.redirect(post.meme_image_url);
    }

    // composed
    if (!post.header_title || !post.header_subtitle || !post.meme_image_url) {
      return NextResponse.json(
        { error: "header e/o meme non ancora generati" },
        { status: 404 },
      );
    }
    const memeBytes = await fetchImgflipBytes(post.meme_image_url);
    const dim = sizeOf(memeBytes);
    const composed = await composeFinalImage({
      title: post.header_title,
      subtitle: post.header_subtitle,
      memeBytes,
      memeWidth: dim.width ?? 1080,
      memeHeight: dim.height ?? 540,
      memeType: dim.type,
    });
    return new NextResponse(new Uint8Array(composed), {
      headers: { "Content-Type": "image/png", "Cache-Control": "no-store" },
    });
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : String(e) },
      { status: 500 },
    );
  }
}
