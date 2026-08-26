import type { SponsoredCard } from "@/lib/types/database";
import { topicHex } from "@/lib/topic-colors";
import { buildAmazonAffiliateUrl } from "@/lib/affiliate/amazon";

interface NativeSponsorCardProps {
  sponsor?: SponsoredCard | null;
  topic?: string;
}

// Fallback contestuali per categoria con query di ricerca Amazon garantite (zero 404)
const DEFAULT_SPONSORS: Record<string, SponsoredCard> = {
  finance: {
    sponsor_name: "Finanza & Rendimenti",
    badge: "Consigliato",
    title: "Lettura fondamentale: 'La psicologia dei soldi' di Morgan Housel",
    description:
      "Lezioni senza tempo su ricchezza, avidità e felicità per gestire investimenti e finanza personale con lucidità.",
    cta_text: "Vedi su Amazon.it →",
    cta_url:
      "https://www.amazon.it/s?k=Psicologia+dei+soldi+Morgan+Housel+libro&tag=outlinked02-21",
  },
  tech: {
    sponsor_name: "Tech & Coding",
    badge: "Consigliato",
    title: "Kindle Paperwhite — Il miglior dispositivo per leggere saggi e tech doc",
    description:
      "Schermo antiriflesso da 6,8 pollici, tonalità della luce regolabile e settimane di autonomia per la lettura quotidiana.",
    cta_text: "Scopri su Amazon.it →",
    cta_url:
      "https://www.amazon.it/s?k=Kindle+Paperwhite+Amazon&tag=outlinked02-21",
  },
  growth: {
    sponsor_name: "Crescita & Produttività",
    badge: "Consigliato",
    title: "Piccole abitudini per grandi cambiamenti (Atomic Habits)",
    description:
      "Il framework pratico e scientifico per eliminare le cattive abitudini e costruire una routine ad alte prestazioni.",
    cta_text: "Vedi su Amazon.it →",
    cta_url:
      "https://www.amazon.it/s?k=Atomic+Habits+James+Clear+libro+italiano&tag=outlinked02-21",
  },
};

export function NativeSponsorCard({
  sponsor,
  topic = "tech",
}: NativeSponsorCardProps) {
  const data = sponsor || DEFAULT_SPONSORS[topic.toLowerCase()] || DEFAULT_SPONSORS.tech;
  const accent = topicHex(topic);
  const targetUrl = data.cta_url?.startsWith("http")
    ? data.cta_url
    : buildAmazonAffiliateUrl(data.title, topic);

  return (
    <aside className="my-8 rounded-xl border border-border bg-card p-5 shadow-md dark:shadow-lg transition hover:border-accent/40">
      <div className="flex items-center justify-between gap-2 mb-2">
        <span className="text-xs font-medium text-muted">
          {data.sponsor_name}
        </span>
        <span
          className="rounded px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider"
          style={{ backgroundColor: `${accent}15`, color: accent, border: `1px solid ${accent}30` }}
        >
          {data.badge || "Consigliato"}
        </span>
      </div>

      <h4 className="text-sm font-semibold text-foreground sm:text-[15px]">
        {data.title}
      </h4>
      <p className="mt-1 text-xs text-muted-foreground leading-relaxed">
        {data.description}
      </p>

      <div className="mt-3.5">
        <a
          href={targetUrl}
          title={`Approfondisci su Amazon: ${data.title}`}
          target="_blank"
          rel="noopener noreferrer sponsored"
          className="inline-flex items-center text-xs font-semibold hover:underline"
          style={{ color: accent }}
        >
          {data.cta_text}
        </a>
      </div>
    </aside>
  );
}
