import { createServiceClient } from "@/lib/supabase/server";
import { isAuthenticated } from "@/lib/dashboard-auth";
import { GrowthChart } from "@/components/growth-chart";
import { LinkedInBanner } from "@/components/linkedin-banner";

export const dynamic = "force-dynamic";

export default async function OverviewPage({
  searchParams,
}: {
  searchParams: Promise<{ linkedin?: string; error?: string }>;
}) {
  const supabase = createServiceClient();
  const flash = await searchParams;
  const authed = await isAuthenticated();

  const [
    { data: analytics },
    { data: profile },
    { count: publishedCount },
    { data: linkedinAuth },
    draftsQuery,
  ] = await Promise.all([
    supabase
      .from("daily_analytics")
      .select("date, daily_interactions_delta, daily_new_likes, daily_new_comments")
      .order("date", { ascending: true })
      .limit(90),
    supabase
      .from("profile_snapshots")
      .select("snapshot_date, followers, connections")
      .order("snapshot_date", { ascending: true })
      .limit(90),
    supabase.from("posts").select("id", { count: "exact", head: true }).eq("status", "published"),
    authed
      ? supabase
          .from("linkedin_auth")
          .select("name, email, person_urn, expires_at")
          .eq("id", 1)
          .maybeSingle()
      : Promise.resolve({ data: null }),
    authed
      ? supabase.from("posts").select("id", { count: "exact", head: true }).eq("status", "draft")
      : Promise.resolve({ count: 0 }),
  ]);

  const latestProfile = profile?.[profile.length - 1] ?? null;
  const draftCount = "count" in draftsQuery ? draftsQuery.count : 0;

  return (
    <div className="flex flex-col gap-8">
      <section>
        <h1 className="text-2xl font-semibold">Overview</h1>
        <p className="mt-1 text-sm text-muted">
          Crescita organica giornaliera e stato della pipeline.
        </p>
      </section>

      {authed && <LinkedInBanner auth={linkedinAuth} flash={flash} />}

      <section
        className={`grid gap-3 sm:gap-4 ${
          authed ? "grid-cols-2 md:grid-cols-4" : "grid-cols-2 sm:grid-cols-3"
        }`}
      >
        <Stat label="Follower" value={latestProfile?.followers ?? "—"} />
        <Stat label="Connessioni" value={latestProfile?.connections ?? "—"} />
        <Stat label="Post pubblicati" value={publishedCount ?? 0} />
        {authed && <Stat label="Draft da revisionare" value={draftCount ?? 0} />}
      </section>

      <section className="rounded-xl border border-border bg-card p-4 sm:p-6">
        <h2 className="mb-4 text-base font-medium sm:text-lg">
          Interazioni giornaliere (ultimi 90gg)
        </h2>
        <GrowthChart data={analytics ?? []} />
      </section>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: number | string }) {
  return (
    <div className="rounded-xl border border-border bg-card p-3 sm:p-4">
      <div className="text-[10px] uppercase tracking-wide text-muted sm:text-xs">{label}</div>
      <div className="mt-1 text-xl font-semibold sm:text-2xl">{value}</div>
    </div>
  );
}
