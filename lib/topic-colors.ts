/**
 * Palette colori per topic, condivisa tra badge, donut, ecc.
 * Hex puri cosi' possiamo usarli inline (Tailwind non genera classi dinamiche).
 */
export const TOPIC_HEX: Record<string, string> = {
  tech: "#3b82f6", // blu
  ai: "#a855f7", // viola
  business: "#0ea5e9", // ciano
  product: "#10b981", // verde
  finance: "#22c55e", // verde acido
  design: "#ec4899", // rosa
  arte: "#f59e0b", // ambra
  scienza: "#14b8a6", // teal
};

const FALLBACK = "#94a3b8"; // slate

export function topicHex(topic: string): string {
  return TOPIC_HEX[topic] ?? FALLBACK;
}
