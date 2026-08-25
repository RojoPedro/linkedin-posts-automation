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
      className="relative overflow-hidden rounded-xl border border-border/80 bg-[#161c28]/90 p-5 shadow-lg backdrop-blur-sm transition-all"
      style={{
        borderLeftWidth: "4px",
        borderLeftColor: accent,
      }}
    >
      <div className="flex items-center gap-2 mb-3">
        <span className="flex h-5 w-5 items-center justify-center rounded-full text-xs" style={{ backgroundColor: `${accent}25`, color: accent }}>
          ⚡
        </span>
        <h3 className="text-sm font-semibold tracking-wide uppercase text-foreground/90">
          TL;DR in 30 Secondi
        </h3>
      </div>
      <ul className="space-y-2.5 text-[14px] leading-relaxed text-slate-300">
        {tldr.map((point, index) => (
          <li key={index} className="flex items-start gap-2.5">
            <span
              className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full"
              style={{ backgroundColor: accent }}
            />
            <span>{point}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
