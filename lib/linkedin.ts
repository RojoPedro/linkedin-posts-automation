import { createServiceClient } from "@/lib/supabase/server";
import { serverEnv } from "@/lib/env";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/types/database";

const REFRESH_THRESHOLD_DAYS = 7;

interface ValidAuth {
  access_token: string;
  person_urn: string;
}

interface RefreshTokenResponse {
  access_token: string;
  expires_in: number;
  refresh_token?: string;
  refresh_token_expires_in?: number;
}

/**
 * Restituisce un access_token valido per LinkedIn, refresheando proattivamente
 * se mancano meno di REFRESH_THRESHOLD_DAYS alla scadenza e abbiamo un
 * refresh_token. Aggiorna la riga in linkedin_auth se il refresh va a buon fine.
 */
async function getValidAuth(supabase: SupabaseClient<Database>): Promise<ValidAuth> {
  const { data: auth, error } = await supabase
    .from("linkedin_auth")
    .select("access_token, refresh_token, person_urn, expires_at")
    .eq("id", 1)
    .maybeSingle();

  if (error) throw new Error(`DB error: ${error.message}`);
  if (!auth) {
    throw new Error(
      "LinkedIn non connesso. Vai su /api/linkedin/oauth/start per autenticarti.",
    );
  }

  const expiresAt = new Date(auth.expires_at);
  const msLeft = expiresAt.getTime() - Date.now();
  const daysLeft = msLeft / 86_400_000;

  // Token ancora valido a lungo: usalo
  if (daysLeft > REFRESH_THRESHOLD_DAYS) {
    return { access_token: auth.access_token, person_urn: auth.person_urn };
  }

  // Token scaduto o in scadenza, e non abbiamo refresh_token
  if (!auth.refresh_token) {
    if (daysLeft <= 0) {
      throw new Error(
        "LinkedIn access token scaduto e nessun refresh_token. Ri-autenticati su /api/linkedin/oauth/start.",
      );
    }
    return { access_token: auth.access_token, person_urn: auth.person_urn };
  }

  // Prova refresh
  const env = serverEnv();
  if (!env.LINKEDIN_CLIENT_ID || !env.LINKEDIN_CLIENT_SECRET) {
    if (daysLeft <= 0) throw new Error("Credenziali app LinkedIn mancanti per il refresh");
    return { access_token: auth.access_token, person_urn: auth.person_urn };
  }

  const refreshRes = await fetch("https://www.linkedin.com/oauth/v2/accessToken", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "refresh_token",
      refresh_token: auth.refresh_token,
      client_id: env.LINKEDIN_CLIENT_ID,
      client_secret: env.LINKEDIN_CLIENT_SECRET,
    }).toString(),
  });

  if (!refreshRes.ok) {
    // Refresh fallito: se il token corrente e' ancora valido (anche se vicino a scadenza)
    // lascia provare la chiamata, altrimenti errore esplicito.
    if (daysLeft <= 0) {
      const body = await refreshRes.text();
      throw new Error(`LinkedIn refresh fallito (${refreshRes.status}): ${body}`);
    }
    return { access_token: auth.access_token, person_urn: auth.person_urn };
  }

  const refreshed = (await refreshRes.json()) as RefreshTokenResponse;
  const newExpiresAt = new Date(Date.now() + refreshed.expires_in * 1000).toISOString();

  await supabase
    .from("linkedin_auth")
    .update({
      access_token: refreshed.access_token,
      refresh_token: refreshed.refresh_token ?? auth.refresh_token,
      expires_at: newExpiresAt,
    })
    .eq("id", 1);

  return { access_token: refreshed.access_token, person_urn: auth.person_urn };
}

/**
 * Pubblica un post di testo sul profilo personale via LinkedIn UGC Posts API.
 * Se nel testo c'e' un URL, LinkedIn auto-genera un'anteprima cliccabile.
 *
 * Docs: https://learn.microsoft.com/en-us/linkedin/marketing/integrations/community-management/shares/ugc-post-api
 */
export async function publishLinkedInPost(text: string): Promise<{ urn: string }> {
  const supabase = createServiceClient();
  const auth = await getValidAuth(supabase);

  const body = {
    author: auth.person_urn,
    lifecycleState: "PUBLISHED",
    specificContent: {
      "com.linkedin.ugc.ShareContent": {
        shareCommentary: { text },
        shareMediaCategory: "NONE",
      },
    },
    visibility: { "com.linkedin.ugc.MemberNetworkVisibility": "PUBLIC" },
  };

  const res = await fetch("https://api.linkedin.com/v2/ugcPosts", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${auth.access_token}`,
      "Content-Type": "application/json",
      "X-Restli-Protocol-Version": "2.0.0",
    },
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`LinkedIn API ${res.status}: ${errText}`);
  }

  const urn = res.headers.get("x-restli-id");
  if (!urn) throw new Error("LinkedIn API: missing x-restli-id header");
  return { urn };
}
