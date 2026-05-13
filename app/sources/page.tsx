import { createServiceClient } from "@/lib/supabase/server";
import { isAuthenticated } from "@/lib/dashboard-auth";
import { UnauthorizedCallout } from "@/components/unauthorized-callout";

export const dynamic = "force-dynamic";

export default async function SourcesPage() {
  const authed = await isAuthenticated();

  return (
    <div className="flex flex-col gap-6">
      <header>
        <h1 className="text-2xl font-semibold">Sources</h1>
        <p className="mt-1 text-sm text-muted">
          Feed RSS configurati. Modifica via Supabase SQL Editor.
        </p>
      </header>

      {authed ? <SourcesTable /> : <UnauthorizedCallout next="/sources" />}
    </div>
  );
}

async function SourcesTable() {
  const supabase = createServiceClient();
  const { data: sources } = await supabase
    .from("sources")
    .select("*")
    .order("name", { ascending: true });

  return (
    <div className="overflow-x-auto rounded-xl border border-border">
      <table className="w-full text-sm">
        <thead className="bg-muted/5 text-left text-xs uppercase tracking-wide text-muted">
          <tr>
            <th className="px-4 py-2">Nome</th>
            <th className="px-4 py-2">URL</th>
            <th className="px-4 py-2">Attivo</th>
            <th className="px-4 py-2">Ultimo fetch</th>
          </tr>
        </thead>
        <tbody>
          {(sources ?? []).map((s) => (
            <tr key={s.id} className="border-t border-border">
              <td className="px-4 py-2 font-medium">{s.name}</td>
              <td className="px-4 py-2 font-mono text-xs text-muted">{s.rss_url}</td>
              <td className="px-4 py-2">{s.active ? "✓" : "✕"}</td>
              <td className="px-4 py-2 text-muted">
                {s.last_fetched_at ? new Date(s.last_fetched_at).toLocaleString("it-IT") : "mai"}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
