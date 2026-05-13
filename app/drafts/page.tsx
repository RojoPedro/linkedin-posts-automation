import { createServiceClient } from "@/lib/supabase/server";
import { DraftRow } from "@/components/draft-row";

export const dynamic = "force-dynamic";

export default async function DraftsPage() {
  const supabase = createServiceClient();
  const { data: posts, error } = await supabase
    .from("posts")
    .select("id, created_at, status, source_title, source_url, source_text, generated_post")
    .in("status", ["pending", "draft"])
    .order("created_at", { ascending: false })
    .limit(50);

  return (
    <div className="flex flex-col gap-6">
      <header>
        <h1 className="text-2xl font-semibold">Drafts</h1>
        <p className="mt-1 text-sm text-muted">
          Newsletter ingested + draft generati. Revisiona, modifica e pubblica.
        </p>
      </header>

      {error && (
        <div className="rounded-lg border border-red-400/40 bg-red-500/5 p-4 text-sm">
          Errore caricamento: {error.message}
        </div>
      )}

      {(posts ?? []).length === 0 && !error && (
        <div className="rounded-xl border border-dashed border-border p-12 text-center text-sm text-muted">
          Nessuna newsletter in coda. Il cron RSS gira ogni mattina.
        </div>
      )}

      <div className="flex flex-col gap-3">
        {(posts ?? []).map((p) => (
          <DraftRow key={p.id} post={p} />
        ))}
      </div>
    </div>
  );
}
