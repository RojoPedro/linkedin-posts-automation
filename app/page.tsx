import { createServiceClient } from "@/lib/supabase/server";
import { isAuthenticated } from "@/lib/dashboard-auth";
import { TopicHistogram } from "@/components/topic-histogram";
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

  const since30 = new Date(Date.now() - 30 * 86_400_000).toISOString();

  const [
    { data: published },
    { count: publishedCount },
    { count: publishedLast30Count },
    { data: linkedinAuth },
    draftsQuery,
  ] = await Promise.all([
    supabase
      .from("posts")
      .select("topic")
      .eq("status", "published"),
    supabase.from("posts").select("id", { count: "exact", head: true }).eq("status", "published"),
    supabase
      .from("posts")
      .select("id", { count: "exact", head: true })
      .eq("status", "published")
      .gte("published_at", since30),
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

  const topicCounts = aggregateByTopic(published ?? []);
  const draftCount = "count" in draftsQuery ? draftsQuery.count ?? 0 : 0;
  const topicsCovered = topicCounts.length;

  return (
    <div className="flex flex-col gap-8">
      <section>
        <h1 className="text-2xl font-semibold">Overview</h1>
        <p className="mt-1 text-sm text-muted">
          Cosa stai pubblicando e su quali argomenti.
        </p>
      </section>

      {authed && <LinkedInBanner auth={linkedinAuth} flash={flash} />}

      <section
        className={`grid gap-3 sm:gap-4 ${
          authed ? "grid-cols-2 md:grid-cols-4" : "grid-cols-2 sm:grid-cols-3"
        }`}
      >
        <Stat label="Post pubblicati" value={publishedCount ?? 0} />
        <Stat label="Argomenti coperti" value={topicsCovered} />
        <Stat label="Ultimi 30 giorni" value={publishedLast30Count ?? 0} />
        {authed && <Stat label="Draft in coda" value={draftCount} />}
      </section>

      <section className="rounded-xl border border-border bg-card p-4 sm:p-6">
        <h2 className="mb-4 text-base font-medium sm:text-lg">
          Post pubblicati per argomento
        </h2>
        <TopicHistogram data={topicCounts} />
      </section>
    </div>
  );
}

function aggregateByTopic(rows: Array<{ topic: string }>): Array<{ topic: string; count: number }> {
  const counts = new Map<string, number>();
  for (const row of rows) {
    counts.set(row.topic, (counts.get(row.topic) ?? 0) + 1);
  }
  return Array.from(counts.entries())
    .map(([topic, count]) => ({ topic, count }))
    .sort((a, b) => b.count - a.count);
}

function Stat({ label, value }: { label: string; value: number | string }) {
  return (
    <div className="rounded-xl border border-border bg-card p-3 sm:p-4">
      <div className="text-[10px] uppercase tracking-wide text-muted sm:text-xs">{label}</div>
      <div className="mt-1 text-xl font-semibold sm:text-2xl">{value}</div>
    </div>
  );
}
