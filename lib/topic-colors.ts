/**
 * Palette colori per topic, condivisa tra badge, grafici, highlight del titolo, ecc.
 * Hex puri cosi' possiamo usarli inline (Tailwind non genera classi dinamiche).
 */
export const TOPIC_HEX: Record<string, string> = {
  finance: "#10b981", // verde smeraldo (Finanza Personale)
  finanza: "#10b981",
  tech: "#3b82f6", // blu elettrico (Tecnologia & AI)
  ai: "#3b82f6",
  growth: "#a855f7", // viola royal (Crescita Personale)
  crescita: "#a855f7",
  product: "#10b981",
  business: "#0ea5e9",
  design: "#ec4899",
  arte: "#f59e0b",
  scienza: "#14b8a6",
};

export const TOPIC_LABELS: Record<string, string> = {
  finance: "Finanza",
  finanza: "Finanza",
  tech: "Tech & AI",
  ai: "AI & Tech",
  growth: "Crescita",
  crescita: "Crescita",
  product: "Product",
  business: "Business",
  design: "Design",
  arte: "Arte",
  scienza: "Scienza",
};

const FALLBACK_HEX = "#94a3b8"; // slate

export function topicHex(topic: string): string {
  return TOPIC_HEX[topic.toLowerCase()] ?? FALLBACK_HEX;
}

export function topicLabel(topic: string): string {
  return TOPIC_LABELS[topic.toLowerCase()] ?? topic;
}
