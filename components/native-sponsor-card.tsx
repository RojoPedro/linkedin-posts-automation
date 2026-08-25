import type { SponsoredCard } from "@/lib/types/database";
import { topicHex } from "@/lib/topic-colors";

interface NativeSponsorCardProps {
  sponsor?: SponsoredCard | null;
  topic?: string;
}

// Fallback contestuali per categoria se non c'è uno sponsor custom nel DB
const DEFAULT_SPONSORS: Record<string, SponsoredCard> = {
  finance: {
    sponsor_name: "Finanza Intelligente",
    badge: "Sponsor",
    title: "Fai rendere la tua liquidità con interessi al 3.5% annuo",
    description:
      "Scopri i migliori conti deposito e broker regolamentati in Europa con zero costi fissi e capitale garantito.",
    cta_text: "Confronta le opzioni →",
    cta_url: "https://www.finanzaonline.com",
  },
  tech: {
    sponsor_name: "Tech Tools Hub",
    badge: "Sponsor",
    title: "Costruisci e scala le tue app AI con database serverless",
    description:
      "Infrastructure moderna per sviluppatori: database Postgres, Edge Functions e autenticazione integrata.",
    cta_text: "Inizia gratis →",
    cta_url: "https://supabase.com",
  },
  growth: {
    sponsor_name: "Mastery & Focus",
    badge: "Sponsor",
    title: "Le migliori letture e framework per raddoppiare la produttività",
    description:
      "Sintesi pratiche dei migliori libri di strategia, mental models e psicologia del lavoro senza fuffa.",
    cta_text: "Esplora i framework →",
    cta_url: "#newsletter",
  },
};

export function NativeSponsorCard({
  sponsor,
  topic = "tech",
}: NativeSponsorCardProps) {
  const data = sponsor || DEFAULT_SPONSORS[topic.toLowerCase()] || DEFAULT_SPONSORS.tech;
  const accent = topicHex(topic);

  return (
    <aside className="my-8 rounded-xl border border-border/80 bg-[#161c28]/80 p-5 shadow-md transition hover:border-slate-600">
      <div className="flex items-center justify-between gap-2 mb-2">
        <span className="text-xs font-medium text-muted-foreground">
          {data.sponsor_name}
        </span>
        <span
          className="rounded px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider"
          style={{ backgroundColor: `${accent}15`, color: accent, border: `1px solid ${accent}30` }}
        >
          {data.badge || "Sponsor"}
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
          href={data.cta_url}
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
