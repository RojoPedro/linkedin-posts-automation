import { NextResponse } from "next/server";
import { isAuthorizedCronRequest } from "@/lib/auth";
import { createServiceClient } from "@/lib/supabase/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Lista dei post `published` con `linkedin_post_id` non null.
 * Lo scraper esterno (GitHub Actions) chiama qui prima di iniziare lo scraping,
 * cosi' non deve avere accesso diretto a Supabase.
 */
export async function GET(req: Request) {
  if (!isAuthorizedCronRequest(req)) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const supabase = createServiceClient();
  const { data, error } = await supabase
    .from("posts")
    .select("linkedin_post_id, source_title")
    .eq("status", "published")
    .not("linkedin_post_id", "is", null)
    .order("published_at", { ascending: false });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({
    posts: (data ?? []).map((p) => ({
      linkedin_post_id: p.linkedin_post_id!,
      source_title: p.source_title,
    })),
  });
}
