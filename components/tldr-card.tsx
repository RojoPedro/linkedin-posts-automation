import { topicHex } from "@/lib/topic-colors";

interface TldrCardProps {
  tldr: string[];
  topic?: string;
}

export function TldrCard({ tldr, topic = "tech" }: TldrCardProps) {
  if (!tldr || tldr.length === 0) return null;
  const accent = topicHex(topic);

  return (
    <div
      className="relative overflow-hidden rounded-2xl border border-border bg-card p-5 sm:p-6 shadow-sm transition-all"
      style={{
        borderLeftWidth: "4px",
        borderLeftColor: accent,
      }}
    >
      <div className="flex items-center gap-2 mb-3.5">
        <span className="flex h-6 w-6 items-center justify-center rounded-lg text-xs font-bold" style={{ backgroundColor: `${accent}18`, color: accent }}>
          ⚡
        </span>
        <h3 className="text-xs sm:text-sm font-bold tracking-wider uppercase text-foreground">
          In 30 Secondi (TL;DR)
        </h3>
      </div>
      <ul className="space-y-3 text-[14px] leading-relaxed text-muted-foreground sm:text-[15px]">
        {tldr.map((point, index) => (
          <li key={index} className="flex items-start gap-3">
            <span
              className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[10px] font-mono font-bold mt-0.5"
              style={{ backgroundColor: `${accent}15`, color: accent }}
            >
              {index + 1}
            </span>
            <span className="flex-1 text-foreground/90">{point}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
