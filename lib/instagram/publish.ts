import type { InstagramCarousel } from "@/lib/types/database";

const GRAPH_API_VERSION = "v21.0";
const GRAPH_API_BASE = `https://graph.facebook.com/${GRAPH_API_VERSION}`;

export interface InstagramPublishResult {
  published: boolean;
  instagram_post_id?: string;
  error?: string;
  skipped?: boolean;
}

function getSiteBaseUrl(): string {
  if (process.env.NEXT_PUBLIC_APP_URL) {
    return process.env.NEXT_PUBLIC_APP_URL.replace(/\/$/, "");
  }
  if (process.env.NEXT_PUBLIC_SITE_URL) {
    return process.env.NEXT_PUBLIC_SITE_URL.replace(/\/$/, "");
  }
  if (process.env.VERCEL_PROJECT_PRODUCTION_URL) {
    return `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL.replace(/\/$/, "")}`;
  }
  if (process.env.VERCEL_URL) {
    return `https://${process.env.VERCEL_URL.replace(/\/$/, "")}`;
  }
  return "https://pedrorojo.com";
}

/**
 * Pubblica automaticamente un carosello di slide su Instagram tramite Instagram Graph API.
 * 
 * Flusso ufficiale Meta:
 * 1. Crea un container per ogni slide (image_url + is_carousel_item=true)
 * 2. Crea il container Carosello aggregando tutti gli item_id e associando la Caption con Hashtags
 * 3. Esegue la pubblicazione del carosello sul profilo Instagram (@outlinked)
 */
export async function publishInstagramCarousel(args: {
  postId: string;
  carousel: InstagramCarousel;
}): Promise<InstagramPublishResult> {
  const accountId = process.env.INSTAGRAM_ACCOUNT_ID;
  const accessToken = process.env.INSTAGRAM_ACCESS_TOKEN;

  if (!accountId || !accessToken) {
    console.warn("Instagram credentials (INSTAGRAM_ACCOUNT_ID o INSTAGRAM_ACCESS_TOKEN) mancanti. Pubblicazione Instagram saltata.");
    return {
      published: false,
      skipped: true,
      error: "Variabili INSTAGRAM_ACCOUNT_ID o INSTAGRAM_ACCESS_TOKEN non configurate.",
    };
  }

  const slides = args.carousel.slides ?? [];
  if (slides.length === 0) {
    return {
      published: false,
      skipped: true,
      error: "Nessuna slide presente nel carosello.",
    };
  }

  const baseUrl = getSiteBaseUrl();

  // Prepara la caption formattata con gli hashtag
  const hashtagsFormatted = (args.carousel.hashtags ?? [])
    .map((tag) => (tag.startsWith("#") ? tag : `#${tag}`))
    .join(" ");

  const fullCaption = `${args.carousel.caption || ""}\n\n.\n.\n.\n${hashtagsFormatted}\n\n#outlinked @outlinked`.trim();

  try {
    // -------------------------------------------------------------
    // -------------------------------------------------------------
    // PASSO 1: Creazione dei singoli item del carosello in parallelo
    // -------------------------------------------------------------
    const slideItems = await Promise.all(
      slides.map(async (slide, idx) => {
        const theme = slide.theme || args.carousel.theme || "light";
        const texture = slide.texture || args.carousel.texture || "grid";
        const slideImageUrl = `${baseUrl}/api/posts/${args.postId}/instagram/slide/${idx}?theme=${theme}&texture=${texture}`;

        const params = new URLSearchParams({
          image_url: slideImageUrl,
          is_carousel_item: "true",
          access_token: accessToken,
        });

        const res = await fetch(`${GRAPH_API_BASE}/${accountId}/media`, {
          method: "POST",
          headers: { "Content-Type": "application/x-www-form-urlencoded" },
          body: params.toString(),
        });

        const data = await res.json();
        if (!res.ok || !data.id) {
          throw new Error(`Errore creazione item slide ${idx + 1}: ${data.error?.message || JSON.stringify(data)}`);
        }

        return { idx, id: data.id as string };
      })
    );

    // Attendi che tutti i singoli container delle slide siano completati da Meta (status_code === 'FINISHED')
    await Promise.all(
      slideItems.map((item) => waitForContainerFinished(item.id, accessToken))
    );

    // Mantiene l'ordine rigoroso 1..N delle slide
    const itemIds = slideItems
      .sort((a, b) => a.idx - b.idx)
      .map((item) => item.id);

    // -------------------------------------------------------------
    // PASSO 2: Creazione del contenitore Carosello con caption
    // -------------------------------------------------------------
    const carouselParams = new URLSearchParams({
      media_type: "CAROUSEL",
      children: itemIds.join(","),
      caption: fullCaption,
      access_token: accessToken,
    });

    const carouselRes = await fetch(`${GRAPH_API_BASE}/${accountId}/media`, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: carouselParams.toString(),
    });

    const carouselData = await carouselRes.json();
    if (!carouselRes.ok || !carouselData.id) {
      throw new Error(`Errore creazione contenitore Carosello: ${carouselData.error?.message || JSON.stringify(carouselData)}`);
    }

    const creationId = carouselData.id;

    // Attendi che il contenitore aggregato Carosello sia pronto per la pubblicazione
    await waitForContainerFinished(creationId, accessToken);

    // -------------------------------------------------------------
    // PASSO 3: Pubblicazione effettiva del carosello
    // -------------------------------------------------------------
    const publishParams = new URLSearchParams({
      creation_id: creationId,
      access_token: accessToken,
    });

    const publishRes = await fetch(`${GRAPH_API_BASE}/${accountId}/media_publish`, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: publishParams.toString(),
    });

    const publishData = await publishRes.json();
    if (!publishRes.ok || !publishData.id) {
      throw new Error(`Errore media_publish Instagram: ${publishData.error?.message || JSON.stringify(publishData)}`);
    }

    return {
      published: true,
      instagram_post_id: publishData.id,
    };
  } catch (error) {
    console.error("Errore publishInstagramCarousel:", error);
    return {
      published: false,
      error: error instanceof Error ? error.message : String(error),
    };
  }
}

/**
 * Attende che un container Meta abbia completato il caricamento/elaborazione
 * eseguendo polling su GET /{containerId}?fields=status_code.
 * Gli stati ammessi da Meta sono: IN_PROGRESS, FINISHED, ERROR, EXPIRED.
 */
async function waitForContainerFinished(
  containerId: string,
  accessToken: string,
  maxWaitMs = 45000,
  intervalMs = 2000,
): Promise<void> {
  const start = Date.now();
  while (Date.now() - start < maxWaitMs) {
    const res = await fetch(
      `${GRAPH_API_BASE}/${containerId}?fields=status_code,status&access_token=${accessToken}`,
    );
    const data = await res.json();
    if (!res.ok) {
      throw new Error(
        `Errore controllo stato container ${containerId}: ${data.error?.message || JSON.stringify(data)}`,
      );
    }

    const statusCode = data.status_code;
    if (statusCode === "FINISHED") {
      return;
    }
    if (statusCode === "ERROR" || statusCode === "EXPIRED") {
      throw new Error(
        `Container ${containerId} fallito con stato '${statusCode}': ${data.status || JSON.stringify(data)}`,
      );
    }

    // Ancora IN_PROGRESS: attendi e riprova
    await new Promise((r) => setTimeout(r, intervalMs));
  }

  throw new Error(`Timeout attesa elaborazione container ${containerId} dopo ${maxWaitMs / 1000}s`);
}

