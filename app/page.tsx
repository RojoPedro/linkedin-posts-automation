import { createServiceClient } from "@/lib/supabase/server";
import { isAuthenticated } from "@/lib/dashboard-auth";
import { MonthlyHistogram } from "@/components/monthly-histogram";
import { TopicDonut } from "@/components/topic-donut";
import { LinkedInBanner } from "@/components/linkedin-banner";

export const dynamic = "force-dynamic";

const MONTHS_RANGE = 12;

export default async function OverviewPage({
  searchParams,
}: {
  searchParams: Promise<{ linkedin?: string; error?: string }>;
}) {
  const supabase = createServiceClient();
  const flash = await searchParams;
  const authed = await isAuthenticated();

  const since30Ms = Date.now() - 30 * 86_400_000;

  // Una sola query per i published (topic + published_at): da qui deriviamo
  // total, ultimi 30gg, distribuzione topic e per-mese. Evita 2 count query.
  const [{ data: published }, { data: linkedinAuth }, draftsQuery] = await Promise.all([
    supabase.from("posts").select("topic, published_at").eq("status", "published"),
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

  const publishedRows = published ?? [];
  const publishedCount = publishedRows.length;
  const publishedLast30Count = publishedRows.filter(
    (p) => p.published_at && new Date(p.published_at).getTime() >= since30Ms,
  ).length;

  const months = lastNMonths(MONTHS_RANGE);
  const monthlyCounts = aggregateByMonth(publishedRows, months);
  const topicCounts = aggregateByTopic(publishedRows);
  const draftCount = "count" in draftsQuery ? draftsQuery.count ?? 0 : 0;
  const topicsCovered = topicCounts.length;

  return (
    <div className="flex flex-col gap-8">
      <section>
        <h1 className="text-2xl font-semibold">Overview</h1>
        <p className="mt-1 text-sm text-muted">
          Cosa stai pubblicando, quando e su quali argomenti.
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

      <section className="grid gap-4 lg:grid-cols-2">
        <div className="rounded-xl border border-border bg-card p-4 sm:p-6">
          <h2 className="mb-4 text-base font-medium sm:text-lg">
            Post pubblicati per mese
          </h2>
          <MonthlyHistogram data={monthlyCounts} />
        </div>

        <div className="rounded-xl border border-border bg-card p-4 sm:p-6">
          <h2 className="mb-4 text-base font-medium sm:text-lg">
            Suddivisione per argomento
          </h2>
          <TopicDonut data={topicCounts} />
        </div>
      </section>
    </div>
  );
}

function lastNMonths(n: number): string[] {
  const out: string[] = [];
  const now = new Date();
  for (let i = n - 1; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    out.push(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`);
  }
  return out;
}

function aggregateByMonth(
  rows: Array<{ published_at: string | null }>,
  months: string[],
): Array<{ month: string; count: number }> {
  const counts = new Map<string, number>(months.map((m) => [m, 0]));
  for (const row of rows) {
    if (!row.published_at) continue;
    const d = new Date(row.published_at);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    if (counts.has(key)) counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  return months.map((m) => ({ month: m, count: counts.get(m) ?? 0 }));
}

function aggregateByTopic(
  rows: Array<{ topic: string }>,
): Array<{ topic: string; count: number }> {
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
