import { NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/server";
import type { PollOption } from "@/lib/types/database";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const json = await req.json().catch(() => null);
  const optionId = Number(json?.option_id);

  if (!optionId) {
    return NextResponse.json({ error: "option_id mancante o non valido" }, { status: 400 });
  }

  const supabase = createServiceClient();

  const { data: post, error: fetchErr } = await supabase
    .from("posts")
    .select("poll_options")
    .eq("id", id)
    .single();

  if (fetchErr || !post) {
    return NextResponse.json({ error: "Post non trovato" }, { status: 404 });
  }

  const currentOptions: PollOption[] = (post.poll_options as PollOption[] | null) || [
    { id: 1, label: "👍 D'accordo", votes: 0 },
    { id: 2, label: "👎 Non d'accordo", votes: 0 },
  ];

  // Incrementa il voto per l'opzione selezionata
  const updatedOptions = currentOptions.map((opt) => {
    if (opt.id === optionId) {
      return { ...opt, votes: (opt.votes || 0) + 1 };
    }
    return opt;
  });

  const { error: updateErr } = await supabase
    .from("posts")
    .update({ poll_options: updatedOptions })
    .eq("id", id);

  if (updateErr) {
    return NextResponse.json({ error: updateErr.message }, { status: 500 });
  }

  return NextResponse.json({ ok: true, poll_options: updatedOptions });
}
