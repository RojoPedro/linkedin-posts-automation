import { createServiceClient } from "@/lib/supabase/server";
import { isAuthenticated } from "@/lib/dashboard-auth";
import { IdeasList } from "@/components/ideas-list";
import { UnauthorizedCallout } from "@/components/unauthorized-callout";
import { Aurora } from "@/components/aurora";
import { MarkRead } from "@/components/mark-read";

export const dynamic = "force-dynamic";

export default async function IdeasPage() {
  const authed = await isAuthenticated();

  return (
    <div className="relative flex min-h-[82vh] flex-col gap-6">
      <Aurora />
      <header className="relative z-10">
        <h1 className="text-2xl font-semibold">Idee</h1>
        <p className="mt-1 text-sm text-muted">
          Spunti ingestiti dalle newsletter. Scegli quali trasformare in draft, scarta il resto.
        </p>
      </header>

      <div className="relative z-10">
        {authed ? <Loaded /> : <UnauthorizedCallout next="/ideas" />}
      </div>
    </div>
  );
}

async function Loaded() {
  const supabase = createServiceClient();
  const { data: posts, error } = await supabase
    .from("posts")
    .select("id, created_at, topic, source_title, source_url, source_text, source_pub_date, is_read")
    .eq("status", "pending")
    .order("created_at", { ascending: false })
    .limit(300);

  if (error) {
    return (
      <div className="rounded-lg border border-red-400/40 bg-red-500/5 p-4 text-sm">
        Errore caricamento: {error.message}
      </div>
    );
  }

  const hasUnread = (posts ?? []).some((p) => !p.is_read);

  if ((posts ?? []).length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-border p-12 text-center text-sm text-muted">
        Nessuna idea in coda. Il cron RSS gira ogni mattina alle 07:00.
      </div>
    );
  }

  return (
    <>
      <MarkRead status="pending" hasUnread={hasUnread} />
      <IdeasList posts={posts!} />
    </>
  );
}
