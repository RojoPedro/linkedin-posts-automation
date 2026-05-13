import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { isAdminEmail, setEmailSession } from "@/lib/dashboard-auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

interface TokenResponse {
  access_token: string;
  id_token?: string;
  expires_in: number;
  scope?: string;
  token_type?: string;
}

interface UserInfo {
  sub: string;
  email: string;
  email_verified?: boolean;
  name?: string;
  picture?: string;
}

export async function GET(req: Request) {
  const url = new URL(req.url);
  const error = url.searchParams.get("error");
  if (error) {
    return redirectToLogin(url, { error });
  }

  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  if (!code || !state) {
    return redirectToLogin(url, { error: "missing_code_or_state" });
  }

  // Verifica state vs cookie
  const cookieStore = await cookies();
  const cookieState = cookieStore.get("google_oauth_state")?.value;
  if (!cookieState || cookieState !== state) {
    return redirectToLogin(url, { error: "state_mismatch" });
  }

  // Estrai "next" dal payload firmato nello state
  const next = decodeNext(state);

  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
  if (!clientId || !clientSecret) {
    return redirectToLogin(url, { error: "oauth_not_configured" });
  }

  const redirectUri = `${url.origin}/api/auth/google/callback`;

  // 1) Scambio code -> access_token
  const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code,
      client_id: clientId,
      client_secret: clientSecret,
      redirect_uri: redirectUri,
      grant_type: "authorization_code",
    }).toString(),
  });

  if (!tokenRes.ok) {
    return redirectToLogin(url, { error: "token_exchange_failed" });
  }

  const tokenData = (await tokenRes.json()) as TokenResponse;

  // 2) Userinfo per ottenere email
  const userRes = await fetch("https://openidconnect.googleapis.com/v1/userinfo", {
    headers: { Authorization: `Bearer ${tokenData.access_token}` },
  });

  if (!userRes.ok) {
    return redirectToLogin(url, { error: "userinfo_failed" });
  }

  const user = (await userRes.json()) as UserInfo;
  if (!user.email_verified) {
    return redirectToLogin(url, { error: "email_not_verified", email: user.email });
  }

  // 3) Check allowlist
  if (!isAdminEmail(user.email)) {
    return redirectToLogin(url, { error: "not_owner", email: user.email });
  }

  // 4) Set cookie e redirect a "next"
  const target = new URL(next, url.origin);
  const res = NextResponse.redirect(target);
  setEmailSession(res, user.email);
  res.cookies.delete("google_oauth_state");
  return res;
}

function decodeNext(state: string): string {
  const dot = state.indexOf(".");
  if (dot === -1) return "/";
  try {
    const next = Buffer.from(state.slice(dot + 1), "base64url").toString("utf8");
    if (!next.startsWith("/") || next.startsWith("//")) return "/";
    return next;
  } catch {
    return "/";
  }
}

function redirectToLogin(
  reqUrl: URL,
  params: { error: string; email?: string },
): NextResponse {
  const target = new URL("/login", reqUrl.origin);
  target.searchParams.set("error", params.error);
  if (params.email) target.searchParams.set("email", params.email);
  return NextResponse.redirect(target);
}
