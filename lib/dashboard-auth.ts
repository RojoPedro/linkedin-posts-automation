import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import type { NextResponse } from "next/server";

// ---------- session models ----------
// Due cookie supportati per backward compat:
//   - "admin_session"     -> nuovo, email-based (Google OAuth)
//   - "dashboard_session" -> vecchio, password-based (fallback)

const EMAIL_COOKIE = "admin_session";
const PASSWORD_COOKIE = "dashboard_session";
const MAX_AGE_SECONDS = 60 * 60 * 24 * 30; // 30 giorni

// ---------- password-based (legacy) ----------

function expectedPasswordToken(): string | null {
  const password = process.env.DASHBOARD_PASSWORD;
  if (!password) return null;
  const seed = process.env.CRON_SECRET ?? "";
  return createHash("sha256").update(`${password}:${seed}`).digest("hex");
}

export function verifyPassword(provided: string): boolean {
  const expected = process.env.DASHBOARD_PASSWORD;
  if (!expected) return false;
  if (provided.length !== expected.length) return false;
  return timingSafeEqual(Buffer.from(provided), Buffer.from(expected));
}

// ---------- email-based (Google OAuth) ----------

function adminEmails(): string[] {
  return (process.env.ADMIN_EMAILS ?? "")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
}

export function isAdminEmail(email: string | null | undefined): boolean {
  if (!email) return false;
  const allowlist = adminEmails();
  if (allowlist.length === 0) return false;
  return allowlist.includes(email.toLowerCase());
}

function signEmail(email: string): string {
  const seed = process.env.CRON_SECRET ?? "no-secret";
  const hmac = createHmac("sha256", seed);
  hmac.update(email.toLowerCase());
  return hmac.digest("hex");
}

function packSession(email: string): string {
  return `${Buffer.from(email.toLowerCase()).toString("base64url")}.${signEmail(email)}`;
}

function unpackSession(cookieValue: string): string | null {
  const dot = cookieValue.lastIndexOf(".");
  if (dot < 1) return null;
  const b64 = cookieValue.slice(0, dot);
  const sig = cookieValue.slice(dot + 1);
  let email: string;
  try {
    email = Buffer.from(b64, "base64url").toString("utf8");
  } catch {
    return null;
  }
  const expected = signEmail(email);
  if (sig.length !== expected.length) return null;
  if (!timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) return null;
  return email;
}

// ---------- public API ----------

export async function isAuthenticated(): Promise<boolean> {
  return (await currentSession()) !== null;
}

/**
 * Restituisce un descrittore della sessione attuale, o null se non autenticato.
 *   - { kind: "email", email }   per sessioni Google OAuth (con allowlist match)
 *   - { kind: "password" }       per sessioni legacy password
 *   - { kind: "open" }           se nessuna auth e' configurata (dev mode)
 */
export async function currentSession(): Promise<
  { kind: "email"; email: string } | { kind: "password" } | { kind: "open" } | null
> {
  const cookieStore = await cookies();

  // 1) Google OAuth session (nuovo)
  const emailCookie = cookieStore.get(EMAIL_COOKIE)?.value;
  if (emailCookie) {
    const email = unpackSession(emailCookie);
    if (email && isAdminEmail(email)) {
      return { kind: "email", email };
    }
  }

  // 2) Legacy password session
  const expectedPw = expectedPasswordToken();
  if (expectedPw) {
    const pwCookie = cookieStore.get(PASSWORD_COOKIE)?.value;
    if (pwCookie && pwCookie.length === expectedPw.length) {
      if (timingSafeEqual(Buffer.from(pwCookie), Buffer.from(expectedPw))) {
        return { kind: "password" };
      }
    }
  }

  // 3) Dev mode: nessuna auth configurata
  if (!expectedPw && adminEmails().length === 0) {
    return { kind: "open" };
  }

  return null;
}

// ---------- cookie helpers ----------

export function setEmailSession(res: NextResponse, email: string): void {
  res.cookies.set(EMAIL_COOKIE, packSession(email), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    maxAge: MAX_AGE_SECONDS,
    path: "/",
  });
}

export function setPasswordSession(res: NextResponse): void {
  const token = expectedPasswordToken();
  if (!token) return;
  res.cookies.set(PASSWORD_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    maxAge: MAX_AGE_SECONDS,
    path: "/",
  });
}

export function clearAllSessions(res: NextResponse): void {
  for (const name of [EMAIL_COOKIE, PASSWORD_COOKIE]) {
    res.cookies.set(name, "", {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: 0,
      path: "/",
    });
  }
}

export function isGoogleOAuthConfigured(): boolean {
  return Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET);
}
