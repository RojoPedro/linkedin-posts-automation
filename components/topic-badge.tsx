import { topicHex, topicLabel } from "@/lib/topic-colors";

/**
 * Badge topic raffinato con micro-dot luminoso e stile a pillola.
 */
export function TopicBadge({ topic }: { topic: string }) {
  const hex = topicHex(topic);
  const label = topicLabel(topic);
  return (
    <span
      className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-semibold tracking-wide shadow-sm"
      style={{
        color: hex,
        backgroundColor: `${hex}18`,
        border: `1px solid ${hex}35`,
      }}
    >
      <span
        className="h-1.5 w-1.5 rounded-full"
        style={{ backgroundColor: hex }}
      />
      <span>{label}</span>
    </span>
  );
}
