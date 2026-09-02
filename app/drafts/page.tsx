import { createServiceClient } from "@/lib/supabase/server";
import { isAuthenticated } from "@/lib/dashboard-auth";
import { DraftsList } from "@/components/drafts-list";
import { UnauthorizedCallout } from "@/components/unauthorized-callout";
import { CreateCustomNewsModal } from "@/components/create-custom-news-modal";
import type { InstagramCarousel } from "@/lib/types/database";

export const dynamic = "force-dynamic";

export default async function DraftsPage() {
  const authed = await isAuthenticated();

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold">Draft</h1>
          <p className="mt-1 text-sm text-muted">
            Post in lavorazione. Rifinisci testo, meme, TL;DR e analisi, poi pubblica.
          </p>
        </div>
        {authed && <CreateCustomNewsModal />}
      </header>

      {authed ? <Loaded /> : <UnauthorizedCallout next="/drafts" />}
    </div>
  );
}

async function Loaded() {
  const supabase = createServiceClient();
  const { data: posts, error } = await supabase
    .from("posts")
    .select(
      "id, created_at, status, scheduled_for, topic, source_title, source_url, source_text, source_pub_date, generated_post, is_favorite, is_read, header_title, header_subtitle, meme_template_id, meme_template_name, meme_box_texts, meme_image_url, tldr, critical_analysis, takeaway, poll_question, instagram_carousel",
    )
    .in("status", ["draft", "scheduled"])
    .order("created_at", { ascending: false })
    .limit(200);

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
        Nessun draft in lavorazione. Crea il primo dalla sezione{" "}
        <a href="/ideas" className="text-accent hover:underline">Idee</a>.
      </div>
    );
  }

  const reshaped = (posts ?? []).map((p) => ({
    id: p.id,
    created_at: p.created_at,
    status: p.status,
    scheduled_for: p.scheduled_for,
    topic: p.topic,
    source_title: p.source_title,
    source_url: p.source_url,
    source_text: p.source_text,
    source_pub_date: p.source_pub_date,
    generated_post: p.generated_post,
    is_favorite: p.is_favorite,
    is_read: p.is_read,
    tldr: p.tldr as string[] | null,
    critical_analysis: p.critical_analysis,
    takeaway: p.takeaway,
    poll_question: p.poll_question,
    instagram_carousel: p.instagram_carousel as InstagramCarousel | null,
    image: {
      header_title: p.header_title,
      header_subtitle: p.header_subtitle,
      meme_template_id: p.meme_template_id,
      meme_template_name: p.meme_template_name,
      meme_box_texts: p.meme_box_texts as string[] | null,
      meme_image_url: p.meme_image_url,
    },
  }));

  return <DraftsList posts={reshaped} />;
}
