import { createHash } from "node:crypto";
import { cookies } from "next/headers";
import type { NextResponse } from "next/server";

const COOKIE_NAME = "dashboard_session";
const MAX_AGE_SECONDS = 60 * 60 * 24 * 30; // 30 giorni

/**
 * Token opaco settato in cookie httpOnly dopo login.
 * Non e' la password literal: e' un hash deterministico password+CRON_SECRET.
 * Cosi' se il cookie leakasse non rivelerebbe la password.
 */
function expectedSessionToken(): string | null {
  const password = process.env.DASHBOARD_PASSWORD;
  if (!password) return null; // local dev senza password = dashboard aperta
  const seed = process.env.CRON_SECRET ?? "";
  return createHash("sha256").update(`${password}:${seed}`).digest("hex");
}

export async function isAuthenticated(): Promise<boolean> {
  const expected = expectedSessionToken();
  if (expected === null) return true; // dev mode: tutto aperto
  const cookieStore = await cookies();
  const got = cookieStore.get(COOKIE_NAME)?.value;
  if (!got) return false;
  return timingSafeEqualHex(got, expected);
}

export function verifyPassword(provided: string): boolean {
  const expected = process.env.DASHBOARD_PASSWORD;
  if (!expected) return false;
  if (provided.length !== expected.length) return false;
  let r = 0;
  for (let i = 0; i < provided.length; i++) {
    r |= provided.charCodeAt(i) ^ expected.charCodeAt(i);
  }
  return r === 0;
}

export function setSessionCookie(res: NextResponse): void {
  const token = expectedSessionToken();
  if (!token) return;
  res.cookies.set(COOKIE_NAME, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    maxAge: MAX_AGE_SECONDS,
    path: "/",
  });
}

export function clearSessionCookie(res: NextResponse): void {
  res.cookies.set(COOKIE_NAME, "", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    maxAge: 0,
    path: "/",
  });
}

function timingSafeEqualHex(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let r = 0;
  for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
}
