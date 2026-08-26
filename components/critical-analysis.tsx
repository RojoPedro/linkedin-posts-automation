import { topicHex } from "@/lib/topic-colors";
import type { SponsoredCard } from "@/lib/types/database";
import { NativeSponsorCard } from "@/components/native-sponsor-card";

interface CriticalAnalysisProps {
  analysis: string;
  takeaway?: string | null;
  topic?: string;
  sponsor?: SponsoredCard | null;
}

export function CriticalAnalysis({
  analysis,
  takeaway,
  topic = "tech",
  sponsor,
}: CriticalAnalysisProps) {
  if (!analysis) return null;
  const accent = topicHex(topic);

  // Divide l'analisi in paragrafi formattando il testo
  const paragraphs = analysis
    .split(/\n\n+/)
    .map((p) => p.trim())
    .filter(Boolean);

  // Punto di divisione a metà per inserire il box consigliato Amazon
  const splitIndex = paragraphs.length > 2 ? Math.ceil(paragraphs.length / 2) : 1;
  const firstHalf = paragraphs.slice(0, splitIndex);
  const secondHalf = paragraphs.slice(splitIndex);

  return (
    <section className="space-y-6 pt-2">
      <div className="flex items-center gap-2 border-b border-border/60 pb-3">
        <h2 className="text-lg font-semibold tracking-tight text-foreground sm:text-xl">
          L&apos;Analisi Critica
        </h2>
      </div>

      <div className="space-y-4 text-[15px] leading-relaxed text-muted-foreground sm:text-[16px]">
        {firstHalf.map((para, i) => (
          <p key={`first-${i}`} className="whitespace-pre-line">
            {para}
          </p>
        ))}
      </div>

      {/* Box Risorsa / Libro Consigliato Amazon a Metà Articolo */}
      <NativeSponsorCard sponsor={sponsor} topic={topic} />

      {secondHalf.length > 0 && (
        <div className="space-y-4 text-[15px] leading-relaxed text-muted-foreground sm:text-[16px]">
          {secondHalf.map((para, i) => (
            <p key={`second-${i}`} className="whitespace-pre-line">
              {para}
            </p>
          ))}
        </div>
      )}

      {takeaway && (
        <div className="mt-6 rounded-xl border border-border bg-card p-4 sm:p-5 shadow-sm">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-muted mb-1.5">
            <span style={{ color: accent }}>🎯</span>
            <span>Cosa significa per te</span>
          </div>
          <p className="text-[14px] leading-relaxed text-foreground sm:text-[15px] font-medium">
            {takeaway}
          </p>
        </div>
      )}
    </section>
  );
}

