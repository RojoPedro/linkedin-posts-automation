import { NextResponse } from "next/server";
import { randomBytes } from "node:crypto";
import { isGoogleOAuthConfigured } from "@/lib/dashboard-auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const GOOGLE_SCOPES = ["openid", "email", "profile"].join(" ");

export async function GET(req: Request) {
  if (!isGoogleOAuthConfigured()) {
    return NextResponse.json(
      { error: "Google OAuth non configurato (GOOGLE_CLIENT_ID/SECRET mancanti)" },
      { status: 500 },
    );
  }

  const reqUrl = new URL(req.url);
  const next = sanitizeNext(reqUrl.searchParams.get("next"));

  const state = `${randomBytes(16).toString("hex")}.${Buffer.from(next).toString("base64url")}`;
  const redirectUri = `${reqUrl.origin}/api/auth/google/callback`;

  const authUrl = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  authUrl.searchParams.set("client_id", process.env.GOOGLE_CLIENT_ID!);
  authUrl.searchParams.set("redirect_uri", redirectUri);
  authUrl.searchParams.set("response_type", "code");
  authUrl.searchParams.set("scope", GOOGLE_SCOPES);
  authUrl.searchParams.set("state", state);
  authUrl.searchParams.set("access_type", "online");
  authUrl.searchParams.set("prompt", "select_account");

  const res = NextResponse.redirect(authUrl.toString());
  res.cookies.set("google_oauth_state", state, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    maxAge: 600,
    path: "/",
  });
  return res;
}

function sanitizeNext(next: string | null): string {
  if (!next || !next.startsWith("/") || next.startsWith("//")) return "/";
  return next;
}
