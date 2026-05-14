import { createServiceClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function HistoryPage() {
  const supabase = createServiceClient();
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

      {(posts ?? []).length === 0 ? (
        <div className="rounded-xl border border-dashed border-border p-12 text-center text-sm text-muted">
          Nessun post ancora pubblicato.
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-border">
          <table className="w-full text-sm">
            <thead className="bg-muted/5 text-left text-xs uppercase tracking-wide text-muted">
              <tr>
                <th className="px-4 py-2">Data</th>
                <th className="px-4 py-2">Titolo</th>
                <th className="px-4 py-2">Argomento</th>
                <th className="px-4 py-2"></th>
              </tr>
            </thead>
            <tbody>
              {(posts ?? []).map((p) => (
                <tr key={p.id} className="border-t border-border">
                  <td className="px-4 py-2 text-muted">
                    {p.published_at ? new Date(p.published_at).toLocaleDateString("it-IT") : "—"}
                  </td>
                  <td className="px-4 py-2">{p.source_title ?? "(senza titolo)"}</td>
                  <td className="px-4 py-2">
                    <span className="rounded border border-border px-1.5 py-0.5 text-[10px] font-medium uppercase text-muted">
                      {p.topic}
                    </span>
                  </td>
                  <td className="px-4 py-2 text-right">
                    {p.linkedin_post_id && (
                      <a
                        href={`https://www.linkedin.com/feed/update/${p.linkedin_post_id}/`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-xs text-accent hover:underline"
                      >
                        Apri →
                      </a>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
