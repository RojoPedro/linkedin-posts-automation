import { redirect } from "next/navigation";
import { isAuthenticated, isGoogleOAuthConfigured } from "@/lib/dashboard-auth";
import { LoginForm } from "@/components/login-form";

export const dynamic = "force-dynamic";

const ERROR_MESSAGES: Record<string, (email?: string) => string> = {
  not_owner: (email) =>
    `Mi dispiace ma sembrerebbe che non sei Pedro${email ? ` (loggato come ${email})` : ""}.`,
  email_not_verified: () =>
    "L'email del tuo account Google non risulta verificata.",
  state_mismatch: () => "Errore di sicurezza nel flow OAuth. Riprova.",
  token_exchange_failed: () => "Errore nello scambio token con Google. Riprova.",
  userinfo_failed: () => "Errore nel recuperare le info utente da Google.",
  oauth_not_configured: () => "Google OAuth non e' configurato su questo deploy.",
  missing_code_or_state: () => "Parametri OAuth mancanti. Riprova.",
};

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; error?: string; email?: string }>;
}) {
  const authed = await isAuthenticated();
  const params = await searchParams;
  if (authed) redirect(params.next ?? "/");

  const googleConfigured = isGoogleOAuthConfigured();
  const next = params.next ?? "/";
  const errorMsg = params.error ? ERROR_MESSAGES[params.error]?.(params.email) ?? params.error : null;

  return (
    <div className="mx-auto mt-12 w-full max-w-sm">
      <div className="rounded-xl border border-border bg-card p-6">
        <h1 className="text-lg font-semibold">Accesso amministratore</h1>
        <p className="mt-1 text-xs text-muted">
          Le aree riservate sono accessibili solo a Pedro.
          Le pagine pubbliche (Overview, History) non richiedono login.
        </p>

        {errorMsg && (
          <div className="mt-4 rounded-lg border border-red-400/40 bg-red-500/5 p-3 text-sm text-red-600">
            {errorMsg}
          </div>
        )}

        <div className="mt-5 flex flex-col gap-3">
          {process.env.NODE_ENV === "development" && (
            <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-xs">
              <span className="font-semibold text-amber-500">🛠️ Ambiente Locale (Dev Mode)</span>
              <p className="mt-1 text-muted">Accesso rapido amministratore per sviluppo locale:</p>
              <a
                href={`/api/auth/dev?next=${encodeURIComponent(next)}`}
                className="mt-2 flex items-center justify-center gap-2 rounded-lg bg-amber-500 px-3 py-2 text-xs font-bold text-black shadow-sm transition-opacity hover:opacity-90"
              >
                ⚡ Accedi come Admin (Dev Mode)
              </a>
            </div>
          )}

          {googleConfigured ? (
            <a
              href={`/api/auth/google/start?next=${encodeURIComponent(next)}`}
              className="flex items-center justify-center gap-2 rounded-lg border border-border bg-background px-4 py-2.5 text-sm font-medium hover:bg-muted/10"
            >
              <GoogleIcon />
              Accedi con Google
            </a>
          ) : (
            <div className="rounded-lg border border-dashed border-border bg-card p-3 text-xs text-muted">
              Google OAuth non configurato. Usa la password sotto.
            </div>
          )}

          <details className="text-xs text-muted">
            <summary className="cursor-pointer hover:text-foreground">
              Usa password (legacy)
            </summary>
            <div className="mt-3">
              <LoginForm next={next} />
            </div>
          </details>
        </div>
      </div>
    </div>
  );
}

function GoogleIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
      />
      <path
        fill="#34A853"
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
      />
      <path
        fill="#FBBC05"
        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
      />
      <path
        fill="#EA4335"
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
      />
    </svg>
  );
}
