import { NextResponse } from "next/server";
import { isAuthorizedCronRequest } from "@/lib/auth";
import { createServiceClient } from "@/lib/supabase/server";
import { fetchRss } from "@/lib/rss";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 * Cron: pesca le sources attive, scarica gli RSS, ingesta solo entry NUOVE
 * (dedupe via `last_entry_guid`). Ogni entry diventa un post `pending`.
 */
export async function GET(req: Request) {
  if (!isAuthorizedCronRequest(req)) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const supabase = createServiceClient();
  const { data: sources, error } = await supabase
    .from("sources")
    .select("*")
    .eq("active", true);

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  const results: Array<{ source: string; ingested: number; error?: string }> = [];

  for (const source of sources ?? []) {
    try {
      const entries = await fetchRss(source.rss_url);
      const newEntries = takeUntilGuid(entries, source.last_entry_guid);

      if (newEntries.length === 0) {
        results.push({ source: source.name, ingested: 0 });
        continue;
      }

      // newest-first nella lista RSS, ma vogliamo inserire in ordine cronologico
      const toInsert = newEntries
        .slice()
        .reverse()
        .map((e) => ({
          source_id: source.id,
          source_text: e.contentText,
          source_title: e.title,
          source_url: e.link,
          source_pub_date: e.pubDate ? e.pubDate.toISOString() : null,
          topic: source.category,
          status: "pending" as const,
        }));

      const { error: insertError } = await supabase.from("posts").insert(toInsert);
      if (insertError) throw insertError;

      await supabase
        .from("sources")
        .update({
          last_fetched_at: new Date().toISOString(),
          last_entry_guid: entries[0]?.guid ?? source.last_entry_guid,
        })
        .eq("id", source.id);

      results.push({ source: source.name, ingested: toInsert.length });
    } catch (err) {
      results.push({
        source: source.name,
        ingested: 0,
        error: err instanceof Error ? err.message : String(err),
      });
    }
  }

  return NextResponse.json({ ok: true, results });
}

function takeUntilGuid<T extends { guid: string }>(entries: T[], stopGuid: string | null): T[] {
  if (!stopGuid) return entries;
  const idx = entries.findIndex((e) => e.guid === stopGuid);
  return idx === -1 ? entries : entries.slice(0, idx);
}
