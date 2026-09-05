import { NextResponse } from "next/server";
import { z } from "zod";
import { isAuthenticated } from "@/lib/dashboard-auth";
import { executeUnifiedPostPublish } from "@/lib/publishing";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const bodySchema = z.object({
  text: z.string().min(1).max(3000).optional(),
  skip_newsletter: z.boolean().optional(),
});

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const authHeader = req.headers.get("authorization");
  const cronSecret = process.env.CRON_SECRET;
  const isBearerAuthorized = cronSecret && authHeader === `Bearer ${cronSecret}`;

  if (!isBearerAuthorized && !(await isAuthenticated())) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const { id } = await params;
  const json = await req.json().catch(() => ({}));
  const parsed = bodySchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json({ error: "invalid body" }, { status: 400 });
  }

  try {
    const result = await executeUnifiedPostPublish(id, {
      customText: parsed.data.text,
      skipNewsletter: parsed.data.skip_newsletter,
    });

    return NextResponse.json(result);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    const status = msg.includes("non trovato") ? 404 : 500;
    return NextResponse.json({ error: msg }, { status });
  }
}
