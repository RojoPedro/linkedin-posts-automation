interface Auth {
  name: string | null;
  email: string | null;
  person_urn: string;
  expires_at: string;
}

export function LinkedInBanner({
  auth,
  flash,
}: {
  auth: Auth | null;
  flash: { linkedin?: string; error?: string };
}) {
  if (flash.error) {
    return (
      <div className="rounded-xl border border-red-400/40 bg-red-500/5 p-4 text-sm">
        ⚠ LinkedIn OAuth error: {flash.error}
      </div>
    );
  }

  if (auth) {
    const expiresAt = new Date(auth.expires_at);
    const daysLeft = Math.floor((expiresAt.getTime() - Date.now()) / 86_400_000);
    const expired = daysLeft <= 0;

    return (
      <div
        className={`flex items-center justify-between gap-4 rounded-xl border p-4 text-sm ${
          expired
            ? "border-red-400/40 bg-red-500/5"
            : daysLeft < 7
              ? "border-yellow-400/40 bg-yellow-500/5"
              : "border-green-400/40 bg-green-500/5"
        }`}
      >
        <div>
          <div className="font-medium">
            {expired ? "⚠ LinkedIn token scaduto" : "✓ LinkedIn connesso"}
            {flash.linkedin === "connected" && !expired && " (appena ora)"}
          </div>
          <div className="mt-0.5 text-xs text-muted">
            {auth.name ?? auth.email ?? auth.person_urn} ·{" "}
            {expired
              ? "ri-autenticati per pubblicare"
              : `scade tra ${daysLeft} giorni (${expiresAt.toLocaleDateString("it-IT")})`}
          </div>
        </div>
        <a
          href="/api/linkedin/oauth/start"
          className="rounded-lg border border-border px-3 py-1.5 text-xs hover:bg-muted/10"
        >
          {expired ? "Ri-autentica" : "Rinnova"}
        </a>
      </div>
    );
  }

  return (
    <div className="flex items-center justify-between gap-4 rounded-xl border border-dashed border-border p-4 text-sm">
      <div>
        <div className="font-medium">LinkedIn non connesso</div>
        <div className="mt-0.5 text-xs text-muted">
          Collega il tuo profilo per abilitare la pubblicazione dei draft.
        </div>
      </div>
      <a
        href="/api/linkedin/oauth/start"
        className="rounded-lg bg-accent px-3 py-1.5 text-xs font-medium text-white hover:opacity-90"
      >
        Connetti LinkedIn
      </a>
    </div>
  );
}
