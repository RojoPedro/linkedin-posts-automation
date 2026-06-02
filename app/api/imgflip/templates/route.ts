import { NextResponse } from "next/server";
import { isAuthenticated } from "@/lib/dashboard-auth";
import { listImgflipTemplates } from "@/lib/image/imgflip";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Lista template Imgflip per la UI (dropdown "cambia meme").
 * Cache server-side 24h.
 */
export async function GET() {
  if (!(await isAuthenticated())) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  try {
    const templates = await listImgflipTemplates();
    return NextResponse.json({
      templates: templates.map((t) => ({
        id: t.id,
        name: t.name,
        box_count: t.box_count,
      })),
    });
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : String(e) },
      { status: 500 },
    );
  }
}
