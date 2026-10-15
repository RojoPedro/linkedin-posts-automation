import { createServiceClient } from "@/lib/supabase/server";
import { serverEnv } from "@/lib/env";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database, InstagramCarousel } from "@/lib/types/database";
import { generateLinkedInCarouselPdf } from "@/lib/image/linkedin-carousel-pdf";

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

interface RegisterUploadResponse {
  value: {
    uploadMechanism: {
      "com.linkedin.digitalmedia.uploading.MediaUploadHttpRequest": {
        uploadUrl: string;
      };
    };
    asset: string; // urn:li:digitalmediaAsset:...
  };
}

/**
 * 3-step image asset registration + upload per LinkedIn UGC.
 * Ritorna l'asset URN da referenziare nella creazione del post.
 */
async function uploadImageAsset(
  accessToken: string,
  personUrn: string,
  imageBytes: Buffer,
): Promise<string> {
  // Step 1: register upload
  const regRes = await fetch("https://api.linkedin.com/v2/assets?action=registerUpload", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      registerUploadRequest: {
        recipes: ["urn:li:digitalmediaRecipe:feedshare-image"],
        owner: personUrn,
        serviceRelationships: [
          {
            relationshipType: "OWNER",
            identifier: "urn:li:userGeneratedContent",
          },
        ],
      },
    }),
  });
  if (!regRes.ok) {
    const errText = await regRes.text();
    throw new Error(`LinkedIn registerUpload ${regRes.status}: ${errText}`);
  }
  const regData = (await regRes.json()) as RegisterUploadResponse;
  const uploadUrl =
    regData.value.uploadMechanism["com.linkedin.digitalmedia.uploading.MediaUploadHttpRequest"]
      .uploadUrl;
  const assetUrn = regData.value.asset;

  // Step 2: PUT the image bytes
  const putRes = await fetch(uploadUrl, {
    method: "PUT",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "image/png",
    },
    body: new Uint8Array(imageBytes),
  });
  if (!putRes.ok) {
    const errText = await putRes.text();
    throw new Error(`LinkedIn image upload ${putRes.status}: ${errText}`);
  }

  return assetUrn;
}

/**
 * 3-step document/PDF asset registration + upload per LinkedIn REST API.
 * Inizializza l'upload del documento PDF e carica i byte via PUT.
 * Ritorna l'URN del documento: `urn:li:document:...`.
 */
async function uploadDocumentAsset(
  accessToken: string,
  personUrn: string,
  documentBytes: Buffer,
): Promise<string> {
  // Step 1: initializeUpload tramite Documents REST API
  const regRes = await fetch("https://api.linkedin.com/rest/documents?action=initializeUpload", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
      "LinkedIn-Version": "202608",
      "X-Restli-Protocol-Version": "2.0.0",
    },
    body: JSON.stringify({
      initializeUploadRequest: {
        owner: personUrn,
      },
    }),
  });
  if (!regRes.ok) {
    const errText = await regRes.text();
    throw new Error(`LinkedIn initializeUpload (document) ${regRes.status}: ${errText}`);
  }
  const regData = await regRes.json();
  const uploadUrl = regData.value?.uploadUrl;
  const documentUrn = regData.value?.document;

  if (!uploadUrl || !documentUrn) {
    throw new Error(`Risposta LinkedIn initializeUpload non valida: ${JSON.stringify(regData)}`);
  }

  // Step 2: PUT the document PDF bytes
  const putRes = await fetch(uploadUrl, {
    method: "PUT",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/pdf",
    },
    body: new Uint8Array(documentBytes),
  });
  if (!putRes.ok) {
    const errText = await putRes.text();
    throw new Error(`LinkedIn document upload ${putRes.status}: ${errText}`);
  }

  return documentUrn;
}

/**
 * Pubblica un post di testo sul profilo personale via LinkedIn Posts / UGC API.
 * - Se `documentBytes` e' fornito, carica un PDF e pubblica un CAROSELLO sfogliabile nativo (`DOCUMENT`) via /rest/posts.
 * - Se `imageBytes` e' fornito, pubblica con singola immagine (`IMAGE`) via /v2/ugcPosts.
 * - Altrimenti, pubblica solo testo (`NONE`).
 */
export async function publishLinkedInPost(
  text: string,
  options?: {
    imageBytes?: Buffer;
    documentBytes?: Buffer;
    documentTitle?: string;
  },
): Promise<{ urn: string }> {
  const supabase = createServiceClient();
  const auth = await getValidAuth(supabase);

  // 1. Pubblicazione Carosello Documento PDF tramite modern REST Posts API
  if (options?.documentBytes) {
    const documentUrn = await uploadDocumentAsset(
      auth.access_token,
      auth.person_urn,
      options.documentBytes,
    );

    const postRes = await fetch("https://api.linkedin.com/rest/posts", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${auth.access_token}`,
        "Content-Type": "application/json",
        "LinkedIn-Version": "202608",
        "X-Restli-Protocol-Version": "2.0.0",
      },
      body: JSON.stringify({
        author: auth.person_urn,
        commentary: text,
        visibility: "PUBLIC",
        distribution: {
          feedDistribution: "MAIN_FEED",
          targetEntities: [],
          thirdPartyDistributionChannels: [],
        },
        content: {
          media: {
            title: options.documentTitle || "Outlinked - Analisi e Pillole",
            id: documentUrn,
          },
        },
        lifecycleState: "PUBLISHED",
        isReshareDisabledByAuthor: false,
      }),
    });

    if (!postRes.ok) {
      const errText = await postRes.text();
      throw new Error(`LinkedIn rest/posts ${postRes.status}: ${errText}`);
    }

    const postUrn = postRes.headers.get("x-restli-id");
    if (!postUrn) throw new Error("LinkedIn API: missing x-restli-id header on rest/posts");
    return { urn: postUrn };
  }

  // 2. Pubblicazione con Singola Immagine Meme o Solo Testo via legacy ugcPosts
  let media: Array<{
    status: string;
    media: string;
    title?: { text: string };
    description?: { text: string };
  }> | undefined;
  let shareMediaCategory = "NONE";

  if (options?.imageBytes) {
    const assetUrn = await uploadImageAsset(auth.access_token, auth.person_urn, options.imageBytes);
    media = [{ status: "READY", media: assetUrn }];
    shareMediaCategory = "IMAGE";
  }

  const body = {
    author: auth.person_urn,
    lifecycleState: "PUBLISHED",
    specificContent: {
      "com.linkedin.ugc.ShareContent": {
        shareCommentary: { text },
        shareMediaCategory,
        ...(media ? { media } : {}),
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

/**
 * Elimina un post su LinkedIn dato il suo URN (quello salvato in
 * posts.linkedin_post_id, restituito alla pubblicazione).
 *
 * 204 = eliminato; 404 = gia' non esiste -> trattato come successo.
 * Docs: DELETE https://api.linkedin.com/v2/ugcPosts/{urn-url-encoded}
 */
export async function deleteLinkedInPost(urn: string): Promise<void> {
  const supabase = createServiceClient();
  const auth = await getValidAuth(supabase);

  const isRestPost =
    urn.startsWith("urn:li:share:") ||
    urn.startsWith("urn:li:activity:") ||
    urn.startsWith("urn:li:post:");

  const endpoint = isRestPost
    ? `https://api.linkedin.com/rest/posts/${encodeURIComponent(urn)}`
    : `https://api.linkedin.com/v2/ugcPosts/${encodeURIComponent(urn)}`;

  const headers: Record<string, string> = {
    Authorization: `Bearer ${auth.access_token}`,
    "X-Restli-Protocol-Version": "2.0.0",
  };
  if (isRestPost) {
    headers["LinkedIn-Version"] = "202608";
  }

  const res = await fetch(endpoint, {
    method: "DELETE",
    headers,
  });

  if (!res.ok && res.status !== 404) {
    // Se era un fallback su rest/posts e ha fallito, prova ugcPosts prima di lanciare errore
    if (isRestPost) {
      const fallbackRes = await fetch(
        `https://api.linkedin.com/v2/ugcPosts/${encodeURIComponent(urn)}`,
        {
          method: "DELETE",
          headers: {
            Authorization: `Bearer ${auth.access_token}`,
            "X-Restli-Protocol-Version": "2.0.0",
          },
        },
      );
      if (fallbackRes.ok || fallbackRes.status === 404) return;
    }
    const errText = await res.text();
    throw new Error(`LinkedIn delete ${res.status}: ${errText}`);
  }
}

/**
 * Prova a pubblicare il post su LinkedIn se le credenziali sono connesse in DB.
 * Se e' presente un carosello di slide (`instagram_carousel`), lo converte
 * in PDF multi-pagina e lo pubblica come CAROSELLO NATIVO (`DOCUMENT`) su LinkedIn.
 * Se non configurato, non genera errore bloccante.
 */
export async function publishToLinkedInIfConnected(postId: string): Promise<string | null> {
  try {
    const supabase = createServiceClient();
    const { data: auth } = await supabase
      .from("linkedin_auth")
      .select("id")
      .eq("id", 1)
      .maybeSingle();
    if (!auth) return null;

    const { data: post } = await supabase
      .from("posts")
      .select("generated_post, meme_image_url, instagram_carousel, header_title")
      .eq("id", postId)
      .maybeSingle();

    if (!post || !post.generated_post) return null;

    let documentBytes: Buffer | undefined;
    let imageBytes: Buffer | undefined;

    // 1. Se e' presente un carosello con slide, genera il PDF per LinkedIn
    const rawCarousel = post.instagram_carousel as unknown as InstagramCarousel | null;
    if (rawCarousel && Array.isArray(rawCarousel.slides) && rawCarousel.slides.length > 0) {
      try {
        documentBytes = await generateLinkedInCarouselPdf({
          carousel: rawCarousel,
        });
      } catch (pdfErr) {
        console.warn("Generazione PDF carosello per LinkedIn fallita, fallback su immagine meme:", pdfErr);
      }
    }

    // 2. Fallback su meme image se non c'e' il carosello o se il PDF e' fallito
    if (!documentBytes && post.meme_image_url) {
      try {
        const res = await fetch(post.meme_image_url);
        if (res.ok) {
          imageBytes = Buffer.from(await res.arrayBuffer());
        }
      } catch {
        // continua senza immagine
      }
    }

    const documentTitle = post.header_title
      ? post.header_title.replace(/\[\[|\]\]/g, "")
      : "Outlinked - Pillole & News";

    const { urn } = await publishLinkedInPost(post.generated_post, {
      documentBytes,
      documentTitle,
      imageBytes,
    });
    await supabase.from("posts").update({ linkedin_post_id: urn }).eq("id", postId);
    return urn;
  } catch (err) {
    console.warn("publishToLinkedInIfConnected notice:", err);
    return null;
  }
}

/**
 * Assicura che il post per LinkedIn termini sempre con il link diretto
 * all'articolo/analisi critica corrispondente sul blog Outlinked.
 */
export function attachBlogLinkToLinkedInPost(postText: string, postId: string): string {
  const clean = postText.trim();
  const blogUrl = `https://pedrorojo.com/blog/${postId}`;

  if (clean.includes("/blog/")) {
    return clean;
  }

  return `${clean}\n\n👉 Leggi l'analisi critica completa e i dati in 30s: ${blogUrl}`;
}

