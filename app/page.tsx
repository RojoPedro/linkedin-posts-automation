import { createServiceClient } from "@/lib/supabase/server";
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

  const [
    { data: analytics },
    { data: profile },
    { count: draftCount },
    { count: publishedCount },
    { data: linkedinAuth },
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
    supabase.from("posts").select("id", { count: "exact", head: true }).eq("status", "draft"),
    supabase.from("posts").select("id", { count: "exact", head: true }).eq("status", "published"),
    supabase
      .from("linkedin_auth")
      .select("name, email, person_urn, expires_at")
      .eq("id", 1)
      .maybeSingle(),
  ]);

  const latestProfile = profile?.[profile.length - 1] ?? null;

  return (
    <div className="flex flex-col gap-8">
      <section>
        <h1 className="text-2xl font-semibold">Overview</h1>
        <p className="mt-1 text-sm text-muted">
          Crescita organica giornaliera e stato della pipeline.
        </p>
      </section>

      <LinkedInBanner auth={linkedinAuth} flash={flash} />

      <section className="grid grid-cols-2 gap-4 md:grid-cols-4">
        <Stat label="Follower" value={latestProfile?.followers ?? "—"} />
        <Stat label="Connessioni" value={latestProfile?.connections ?? "—"} />
        <Stat label="Draft da revisionare" value={draftCount ?? 0} />
        <Stat label="Post pubblicati (totale)" value={publishedCount ?? 0} />
      </section>

      <section className="rounded-xl border border-border bg-card p-6">
        <h2 className="mb-4 text-lg font-medium">Interazioni giornaliere (ultimi 90gg)</h2>
        <GrowthChart data={analytics ?? []} />
      </section>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: number | string }) {
  return (
    <div className="rounded-xl border border-border bg-card p-4">
      <div className="text-xs uppercase tracking-wide text-muted">{label}</div>
      <div className="mt-1 text-2xl font-semibold">{value}</div>
    </div>
  );
}
