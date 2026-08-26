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
      className="relative overflow-hidden rounded-xl border border-border bg-card p-5 shadow-md dark:shadow-lg transition-all"
      style={{
        borderLeftWidth: "4px",
        borderLeftColor: accent,
      }}
    >
      <div className="flex items-center gap-2 mb-3">
        <span className="flex h-5 w-5 items-center justify-center rounded-full text-xs" style={{ backgroundColor: `${accent}20`, color: accent }}>
          ⚡
        </span>
        <h3 className="text-sm font-semibold tracking-wide uppercase text-foreground">
          TL;DR in 30 Secondi
        </h3>
      </div>
      <ul className="space-y-2.5 text-[14px] leading-relaxed text-muted-foreground">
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
