import { NextResponse } from "next/server";
import { randomBytes } from "node:crypto";
import { serverEnv } from "@/lib/env";
import { isAuthenticated } from "@/lib/dashboard-auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const LINKEDIN_SCOPES = ["openid", "profile", "email", "w_member_social"].join(" ");

export async function GET(req: Request) {
  if (!(await isAuthenticated())) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const env = serverEnv();
  if (!env.LINKEDIN_CLIENT_ID) {
    return NextResponse.json(
      { error: "LINKEDIN_CLIENT_ID non configurato in .env.local" },
      { status: 500 },
    );
  }

  const reqUrl = new URL(req.url);
  const redirectUri = `${reqUrl.origin}/api/linkedin/oauth/callback`;
  const state = randomBytes(16).toString("hex");

  const authUrl = new URL("https://www.linkedin.com/oauth/v2/authorization");
  authUrl.searchParams.set("response_type", "code");
  authUrl.searchParams.set("client_id", env.LINKEDIN_CLIENT_ID);
  authUrl.searchParams.set("redirect_uri", redirectUri);
  authUrl.searchParams.set("state", state);
  authUrl.searchParams.set("scope", LINKEDIN_SCOPES);

  const res = NextResponse.redirect(authUrl.toString());
  res.cookies.set("linkedin_oauth_state", state, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    maxAge: 600,
    path: "/",
  });
  return res;
}
