import { NextResponse } from "next/server";
import { z } from "zod";
import { createServiceClient } from "@/lib/supabase/server";
import { isAuthenticated } from "@/lib/dashboard-auth";
import { extractHeaderMetadata } from "@/lib/llm/header-metadata";
import { pickMemeForPost } from "@/lib/llm/meme-picker";
import { captionImgflipMeme, listImgflipTemplates } from "@/lib/image/imgflip";
import type { Database } from "@/lib/types/database";

type PostUpdate = Database["public"]["Tables"]["posts"]["Update"];

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 * Genera (o rigenera) sia il pannello header (titolo + sottotitolo) sia il
 * meme (template + captions) tramite AI. Salva tutto su Supabase.
 */
export async function POST(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await isAuthenticated())) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  const { id } = await params;
  const supabase = createServiceClient();

  const { data: post } = await supabase
    .from("posts")
    .select("id, source_text, source_title, status")
    .eq("id", id)
    .maybeSingle();

  if (!post) return NextResponse.json({ error: "not found" }, { status: 404 });
  if (post.status === "published") {
    return NextResponse.json({ error: "post gia' pubblicato" }, { status: 400 });
  }

  try {
    // Parallelo: header metadata + lista templates (per il meme picker)
    const [header, templates] = await Promise.all([
      extractHeaderMetadata({
        sourceTitle: post.source_title,
        sourceText: post.source_text,
      }),
      listImgflipTemplates(),
    ]);

    // Gemini sceglie meme + captions (richiede la lista templates)
    const memePick = await pickMemeForPost({
      sourceTitle: post.source_title,
      sourceText: post.source_text,
      availableTemplates: templates,
    });

    // Render meme via Imgflip
    const { url: memeUrl } = await captionImgflipMeme({
      templateId: memePick.template_id,
      texts: memePick.box_texts,
    });

    const { error: updateError } = await supabase
      .from("posts")
      .update({
        header_title: header.title,
        header_subtitle: header.subtitle,
        meme_template_id: memePick.template_id,
        meme_template_name: memePick.template_name,
        meme_box_texts: memePick.box_texts,
        meme_image_url: memeUrl,
      })
      .eq("id", id);

    if (updateError) {
      return NextResponse.json({ error: updateError.message }, { status: 500 });
    }

    return NextResponse.json({
      ok: true,
      header,
      meme: {
        template_id: memePick.template_id,
        template_name: memePick.template_name,
        rationale: memePick.rationale,
        box_texts: memePick.box_texts,
        url: memeUrl,
      },
    });
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : String(e) },
      { status: 500 },
    );
  }
}

/**
 * Edit manuale dei testi (header e/o box meme), oppure cambio template.
 * Se cambia template_id o box_texts, ri-renderiziamo l'immagine meme via Imgflip.
 */
const patchSchema = z.object({
  header_title: z.string().min(1).max(300).optional(),
  header_subtitle: z.string().min(1).max(300).optional(),
  meme_template_id: z.string().min(1).optional(),
  meme_box_texts: z.array(z.string().max(200)).max(10).optional(),
});

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await isAuthenticated())) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  const { id } = await params;
  const supabase = createServiceClient();

  const json = await req.json().catch(() => null);
  const parsed = patchSchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json({ error: "invalid body" }, { status: 400 });
  }

  const { data: post } = await supabase
    .from("posts")
    .select("status, meme_template_id, meme_box_texts")
    .eq("id", id)
    .maybeSingle();
  if (!post) return NextResponse.json({ error: "not found" }, { status: 404 });
  if (post.status === "published") {
    return NextResponse.json({ error: "post gia' pubblicato" }, { status: 400 });
  }

  const updates: PostUpdate = {};
  if (parsed.data.header_title !== undefined) updates.header_title = parsed.data.header_title;
  if (parsed.data.header_subtitle !== undefined) updates.header_subtitle = parsed.data.header_subtitle;

  // Cambio template o testi: serve re-render Imgflip
  const memeChanged =
    parsed.data.meme_template_id !== undefined || parsed.data.meme_box_texts !== undefined;
  if (memeChanged) {
    const templateId = parsed.data.meme_template_id ?? post.meme_template_id;
    const texts = parsed.data.meme_box_texts ?? (post.meme_box_texts as string[] | null) ?? [];

    if (!templateId) {
      return NextResponse.json(
        { error: "manca meme_template_id e nessuno precedente" },
        { status: 400 },
      );
    }

    // Se cambia il template, controlla box_count
    if (parsed.data.meme_template_id) {
      const templates = await listImgflipTemplates();
      const t = templates.find((x) => x.id === parsed.data.meme_template_id);
      if (!t) {
        return NextResponse.json(
          { error: `template_id sconosciuto: ${parsed.data.meme_template_id}` },
          { status: 400 },
        );
      }
      if (texts.length !== t.box_count) {
        return NextResponse.json(
          {
            error: `Template '${t.name}' richiede ${t.box_count} box, ne hai forniti ${texts.length}`,
          },
          { status: 400 },
        );
      }
      updates.meme_template_id = t.id;
      updates.meme_template_name = t.name;
    }

    if (parsed.data.meme_box_texts !== undefined) updates.meme_box_texts = parsed.data.meme_box_texts;

    try {
      const { url } = await captionImgflipMeme({ templateId, texts });
      updates.meme_image_url = url;
    } catch (e) {
      return NextResponse.json(
        { error: e instanceof Error ? e.message : String(e) },
        { status: 500 },
      );
    }
  }

  if (Object.keys(updates).length === 0) {
    return NextResponse.json({ ok: true, noop: true });
  }

  const { error } = await supabase.from("posts").update(updates).eq("id", id);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true, updated: Object.keys(updates) });
}

export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await isAuthenticated())) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  const { id } = await params;
  const supabase = createServiceClient();
  const { error } = await supabase
    .from("posts")
    .update({
      header_title: null,
      header_subtitle: null,
      meme_template_id: null,
      meme_template_name: null,
      meme_box_texts: null,
      meme_image_url: null,
    })
    .eq("id", id);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true });
}
