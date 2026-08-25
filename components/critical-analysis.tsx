import { topicHex } from "@/lib/topic-colors";

interface CriticalAnalysisProps {
  analysis: string;
  takeaway?: string | null;
  topic?: string;
}

export function CriticalAnalysis({
  analysis,
  takeaway,
  topic = "tech",
}: CriticalAnalysisProps) {
  if (!analysis) return null;
  const accent = topicHex(topic);

  // Divide l'analisi in paragrafi formattando il testo
  const paragraphs = analysis
    .split(/\n\n+/)
    .map((p) => p.trim())
    .filter(Boolean);

  return (
    <section className="space-y-6 pt-2">
      <div className="flex items-center gap-2 border-b border-border/60 pb-3">
        <h2 className="text-lg font-semibold tracking-tight text-foreground sm:text-xl">
          L&apos;Analisi Critica
        </h2>
      </div>

      <div className="space-y-4 text-[15px] leading-relaxed text-slate-300 sm:text-[16px]">
        {paragraphs.map((para, i) => (
          <p key={i} className="whitespace-pre-line">
            {para}
          </p>
        ))}
      </div>

      {takeaway && (
        <div className="mt-6 rounded-xl border border-border/60 bg-[#161c28]/60 p-4 sm:p-5">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1.5">
            <span style={{ color: accent }}>🎯</span>
            <span>Cosa significa per te</span>
          </div>
          <p className="text-[14px] leading-relaxed text-slate-200 sm:text-[15px] font-medium">
            {takeaway}
          </p>
        </div>
      )}
    </section>
  );
}
