import { topicHex } from "@/lib/topic-colors";

/**
 * Badge topic colorato. Usa colori inline (tint bg + bordo + testo) ricavati
 * dalla palette condivisa, cosi' ogni categoria ha la sua identita' visiva.
 */
export function TopicBadge({ topic }: { topic: string }) {
  const hex = topicHex(topic);
  return (
    <span
      className="rounded px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide"
      style={{
        color: hex,
        backgroundColor: `${hex}1f`, // ~12% alpha
        border: `1px solid ${hex}40`, // ~25% alpha
      }}
    >
      {topic}
    </span>
  );
}
