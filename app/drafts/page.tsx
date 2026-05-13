import { createServiceClient } from "@/lib/supabase/server";
import { isAuthenticated } from "@/lib/dashboard-auth";
import { DraftRow } from "@/components/draft-row";
import { UnauthorizedCallout } from "@/components/unauthorized-callout";

export const dynamic = "force-dynamic";

export default async function DraftsPage() {
  const authed = await isAuthenticated();

  return (
    <div className="flex flex-col gap-6">
      <header>
        <h1 className="text-2xl font-semibold">Drafts</h1>
        <p className="mt-1 text-sm text-muted">
          Newsletter ingested + draft generati. Revisiona, modifica e pubblica.
        </p>
      </header>

      {authed ? <DraftsList /> : <UnauthorizedCallout next="/drafts" />}
    </div>
  );
}

async function DraftsList() {
  const supabase = createServiceClient();
  const { data: posts, error } = await supabase
    .from("posts")
    .select("id, created_at, status, source_title, source_url, source_text, generated_post")
    .in("status", ["pending", "draft"])
    .order("created_at", { ascending: false })
    .limit(50);

  if (error) {
    return (
      <div className="rounded-lg border border-red-400/40 bg-red-500/5 p-4 text-sm">
        Errore caricamento: {error.message}
      </div>
    );
  }

  if ((posts ?? []).length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-border p-12 text-center text-sm text-muted">
        Nessuna newsletter in coda. Il cron RSS gira ogni mattina.
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      {posts!.map((p) => (
        <DraftRow key={p.id} post={p} />
      ))}
    </div>
  );
}
