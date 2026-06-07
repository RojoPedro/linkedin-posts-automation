import { createServiceClient } from "@/lib/supabase/server";
import { isAuthenticated } from "@/lib/dashboard-auth";
import { HistoryList, type HistoryPost } from "@/components/history-list";

export const dynamic = "force-dynamic";

export default async function HistoryPage() {
  const supabase = createServiceClient();
  const authed = await isAuthenticated();
  const { data: posts } = await supabase
    .from("posts")
    .select("id, published_at, source_title, topic, linkedin_post_id")
    .eq("status", "published")
    .order("published_at", { ascending: false })
    .limit(100);

  return (
    <div className="flex flex-col gap-6">
      <header>
        <h1 className="text-2xl font-semibold">History</h1>
        <p className="mt-1 text-sm text-muted">Archivio post pubblicati.</p>
      </header>

      <HistoryList posts={(posts ?? []) as HistoryPost[]} authed={authed} />
    </div>
  );
}
