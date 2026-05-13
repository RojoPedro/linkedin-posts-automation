import { NextResponse } from "next/server";
import { z } from "zod";
import { isAuthorizedCronRequest } from "@/lib/auth";
import { createServiceClient } from "@/lib/supabase/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 30;

/**
 * Riceve i risultati dello scraping da GitHub Actions (Playwright).
 * Payload:
 *   - profile: snapshot follower/connessioni/profile-views
 *   - posts: snapshot like/commenti per ciascun post published
 *
 * Calcola in-place i delta vs. lo snapshot di ieri e popola daily_analytics.
 */
const payloadSchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), // YYYY-MM-DD, timezone del client
  profile: z
    .object({
      followers: z.number().int().nullable().optional(),
      connections: z.number().int().nullable().optional(),
      profile_views_7d: z.number().int().nullable().optional(),
      search_appearances: z.number().int().nullable().optional(),
    })
    .optional(),
  posts: z.array(
    z.object({
      linkedin_post_id: z.string(),
      likes: z.number().int().min(0),
      comments: z.number().int().min(0),
      impressions: z.number().int().nullable().optional(),
    }),
  ),
});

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
  const { date, profile, posts: scraped } = parsed.data;

  // ---- 1. Snapshot profilo ----
  if (profile) {
    await supabase.from("profile_snapshots").upsert(
      {
        snapshot_date: date,
        followers: profile.followers ?? null,
        connections: profile.connections ?? null,
        profile_views_7d: profile.profile_views_7d ?? null,
        search_appearances: profile.search_appearances ?? null,
      },
      { onConflict: "snapshot_date" },
    );
  }

  // ---- 2. Snapshot per post + calcolo delta ----
  let dailyNewLikes = 0;
  let dailyNewComments = 0;

  for (const s of scraped) {
    const { data: post } = await supabase
      .from("posts")
      .select("id, current_likes, current_comments")
      .eq("linkedin_post_id", s.linkedin_post_id)
      .maybeSingle();

    if (!post) continue; // post sconosciuto, salta

    // delta clamp >= 0 (post cancellati o reset di engagement non producono delta negativi)
    const deltaLikes = Math.max(0, s.likes - post.current_likes);
    const deltaComments = Math.max(0, s.comments - post.current_comments);

    dailyNewLikes += deltaLikes;
    dailyNewComments += deltaComments;

    await supabase.from("post_snapshots").upsert(
      {
        post_id: post.id,
        snapshot_date: date,
        likes: s.likes,
        comments: s.comments,
        impressions: s.impressions ?? null,
      },
      { onConflict: "post_id,snapshot_date" },
    );

    await supabase
      .from("posts")
      .update({
        current_likes: s.likes,
        current_comments: s.comments,
        last_scraped_at: new Date().toISOString(),
      })
      .eq("id", post.id);
  }

  // ---- 3. Aggregato giornaliero ----
  const { count: publishedToday } = await supabase
    .from("posts")
    .select("id", { count: "exact", head: true })
    .gte("published_at", `${date}T00:00:00Z`)
    .lt("published_at", `${date}T23:59:59Z`);

  await supabase.from("daily_analytics").upsert(
    {
      date,
      daily_interactions_delta: dailyNewLikes + dailyNewComments,
      daily_new_likes: dailyNewLikes,
      daily_new_comments: dailyNewComments,
      posts_published_today: publishedToday ?? 0,
    },
    { onConflict: "date" },
  );

  return NextResponse.json({
    ok: true,
    date,
    posts_scraped: scraped.length,
    daily_new_likes: dailyNewLikes,
    daily_new_comments: dailyNewComments,
  });
}
