import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { serverEnv } from "@/lib/env";
import { createServiceClient } from "@/lib/supabase/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

interface TokenResponse {
  access_token: string;
  expires_in: number;
  refresh_token?: string;
  scope?: string;
  token_type?: string;
}

interface UserInfo {
  sub: string;
  name?: string;
  email?: string;
}

export async function GET(req: Request) {
  const env = serverEnv();
  const url = new URL(req.url);

  const error = url.searchParams.get("error");
  if (error) {
    return redirectWithFlash(url, "error", `${error}: ${url.searchParams.get("error_description") ?? ""}`);
  }

  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  if (!code || !state) {
    return redirectWithFlash(url, "error", "missing code or state");
  }

  // CSRF: stato salvato in cookie httpOnly al passo /start
  const cookieStore = await cookies();
  const cookieState = cookieStore.get("linkedin_oauth_state")?.value;
  if (!cookieState || cookieState !== state) {
    return redirectWithFlash(url, "error", "state mismatch (possible CSRF)");
  }

  if (!env.LINKEDIN_CLIENT_ID || !env.LINKEDIN_CLIENT_SECRET) {
    return redirectWithFlash(url, "error", "LinkedIn app credentials missing");
  }

  const redirectUri = `${url.origin}/api/linkedin/oauth/callback`;

  // 1) Scambio code -> access_token
  const tokenRes = await fetch("https://www.linkedin.com/oauth/v2/accessToken", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "authorization_code",
      code,
      redirect_uri: redirectUri,
      client_id: env.LINKEDIN_CLIENT_ID,
      client_secret: env.LINKEDIN_CLIENT_SECRET,
    }).toString(),
  });

  if (!tokenRes.ok) {
    const body = await tokenRes.text();
    return redirectWithFlash(url, "error", `token exchange failed (${tokenRes.status}): ${body}`);
  }

  const tokenData = (await tokenRes.json()) as TokenResponse;

  // 2) GET userinfo -> ottieni sub (member id) per costruire urn:li:person:xxx
  const userRes = await fetch("https://api.linkedin.com/v2/userinfo", {
    headers: { Authorization: `Bearer ${tokenData.access_token}` },
  });

  if (!userRes.ok) {
    const body = await userRes.text();
    return redirectWithFlash(url, "error", `userinfo failed (${userRes.status}): ${body}`);
  }

  const userInfo = (await userRes.json()) as UserInfo;
  const personUrn = `urn:li:person:${userInfo.sub}`;
  const expiresAt = new Date(Date.now() + tokenData.expires_in * 1000).toISOString();

  // 3) Salva in DB (singola riga, upsert)
  const supabase = createServiceClient();
  const { error: dbError } = await supabase.from("linkedin_auth").upsert({
    id: 1,
    access_token: tokenData.access_token,
    refresh_token: tokenData.refresh_token ?? null,
    person_urn: personUrn,
    expires_at: expiresAt,
    name: userInfo.name ?? null,
    email: userInfo.email ?? null,
  });

  if (dbError) {
    return redirectWithFlash(url, "error", `db error: ${dbError.message}`);
  }

  // 4) Pulisci cookie state, redirect home
  const res = redirectWithFlash(url, "linkedin", "connected");
  res.cookies.delete("linkedin_oauth_state");
  return res;
}

function redirectWithFlash(reqUrl: URL, key: string, value: string) {
  const target = new URL("/", reqUrl.origin);
  target.searchParams.set(key, value);
  return NextResponse.redirect(target);
}
