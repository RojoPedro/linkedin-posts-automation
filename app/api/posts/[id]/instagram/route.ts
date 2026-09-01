import { NextResponse } from "next/server";
import { z } from "zod";
import { createServiceClient } from "@/lib/supabase/server";
import { isAuthenticated } from "@/lib/dashboard-auth";
import { generateInstagramCarousel } from "@/lib/llm/instagram-carousel";
import type { InstagramCarousel } from "@/lib/types/database";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 * POST /api/posts/[id]/instagram
 * Genera il carosello Instagram tramite LLM e lo salva nel DB.
 */
export async function POST(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await isAuthenticated())) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  const { id } = await params;
  const supabase = createServiceClient();

  const { data: post, error: postErr } = await supabase
    .from("posts")
    .select("id, source_text, source_title, topic, status, meme_image_url")
    .eq("id", id)
    .maybeSingle();

  if (postErr || !post) {
    return NextResponse.json({ error: "post non trovato" }, { status: 404 });
  }

  try {
    const carousel = await generateInstagramCarousel({
      sourceTitle: post.source_title,
      sourceText: post.source_text,
      topic: post.topic,
    });

    // Collega automaticamente il meme generato alla Cover slide
    if (post.meme_image_url && carousel.slides.length > 0) {
      carousel.slides[0].meme_url = post.meme_image_url;
    }

    const { error: updateError } = await supabase
      .from("posts")
      .update({ instagram_carousel: carousel })
      .eq("id", id);

    if (updateError) {
      return NextResponse.json({ error: updateError.message }, { status: 500 });
    }

    return NextResponse.json({ ok: true, carousel });
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : String(e) },
      { status: 500 },
    );
  }
}

const slidePointSchema = z.object({
  title: z.string(),
  description: z.string(),
});

const slideCtaSchema = z.object({
  title: z.string(),
  subtitle: z.string().optional(),
  action_text: z.string().optional(),
});

const slideChartItemSchema = z.object({
  label: z.string(),
  value: z.string(),
  percentage: z.number().optional(),
  highlight: z.boolean().optional(),
});

const slideChartSchema = z.object({
  type: z.enum(["bar", "metric"]),
  metric_value: z.string().optional(),
  metric_label: z.string().optional(),
  metric_subtext: z.string().optional(),
  items: z.array(slideChartItemSchema).optional(),
});

const slideQuoteSchema = z.object({
  author: z.string(),
  handle: z.string().optional(),
  text: z.string(),
});

const slideComparisonSchema = z.object({
  tag: z.string().optional(),
  left_label: z.string(),
  left_value: z.string(),
  right_label: z.string(),
  right_value: z.string(),
});

const slideInsightSchema = z.object({
  badge: z.string(),
  text: z.string(),
});

const slideSchema = z.object({
  id: z.string(),
  type: z.enum(["cover", "text", "point", "chart", "takeaway", "outro"]),
  title: z.string(),
  subtitle: z.string().optional(),
  body: z.string().optional(),
  points: z.array(slidePointSchema).optional(),
  chart: slideChartSchema.optional(),
  quote: slideQuoteSchema.optional(),
  comparison: slideComparisonSchema.optional(),
  insight: slideInsightSchema.optional(),
  takeaway: z.string().optional(),
  cta: slideCtaSchema.optional(),
  meme_url: z.string().optional(),
  theme: z.enum(["light", "dark", "royal"]).optional(),
  texture: z.enum(["clean", "grid", "dots", "editorial-lines", "aurora-mesh"]).optional(),
  title_offset_y: z.number().optional(),
  content_offset_y: z.number().optional(),
  title_font_size: z.number().optional(),
});

const patchCarouselSchema = z.object({
  theme: z.enum(["light", "dark", "royal"]).optional(),
  texture: z.enum(["clean", "grid", "dots", "editorial-lines", "aurora-mesh"]).optional(),
  slides: z.array(slideSchema).optional(),
  caption: z.string().optional(),
  hashtags: z.array(z.string()).optional(),
});

/**
 * PATCH /api/posts/[id]/instagram
 * Aggiorna il carosello (testi delle slide, tema, texture, caption).
 */
export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await isAuthenticated())) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  const { id } = await params;
  const supabase = createServiceClient();

  const json = await req.json().catch(() => null);
  const parsed = patchCarouselSchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json({ error: "dati carosello non validi", details: parsed.error.format() }, { status: 400 });
  }

  const { data: post } = await supabase
    .from("posts")
    .select("instagram_carousel")
    .eq("id", id)
    .maybeSingle();

  if (!post) {
    return NextResponse.json({ error: "post non trovato" }, { status: 404 });
  }

  const current = (post.instagram_carousel as InstagramCarousel | null) ?? {
    theme: "light",
    texture: "grid",
    slides: [],
    caption: "",
    hashtags: [],
  };

  const updatedCarousel: InstagramCarousel = {
    theme: parsed.data.theme ?? current.theme ?? "light",
    texture: parsed.data.texture ?? current.texture ?? "grid",
    slides: (parsed.data.slides as InstagramCarousel["slides"]) ?? current.slides ?? [],
    caption: parsed.data.caption ?? current.caption ?? "",
    hashtags: parsed.data.hashtags ?? current.hashtags ?? [],
  };

  const { error: updateError } = await supabase
    .from("posts")
    .update({ instagram_carousel: updatedCarousel })
    .eq("id", id);

  if (updateError) {
    return NextResponse.json({ error: updateError.message }, { status: 500 });
  }

  return NextResponse.json({ ok: true, carousel: updatedCarousel });
}

/**
 * DELETE /api/posts/[id]/instagram
 * Cancella il carosello Instagram salvato.
 */
export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await isAuthenticated())) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  const { id } = await params;
  const supabase = createServiceClient();

  const { error } = await supabase
    .from("posts")
    .update({ instagram_carousel: null })
    .eq("id", id);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}
