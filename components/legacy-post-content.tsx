import { NativeSponsorCard } from "@/components/native-sponsor-card";
import type { SponsoredCard } from "@/lib/types/database";

interface LegacyPostContentProps {
  rawText: string;
  topic?: string;
  sponsor?: SponsoredCard | null;
}

/**
 * Formatta elegantemente il contenuto dei post storici (schema v1)
 * ripulendo markdown grezzo (**), link nudi e hashtag per dare loro
 * la stessa dignità visiva ed editoriale dei post recenti.
 */
export function LegacyPostContent({
  rawText,
  topic = "tech",
  sponsor,
}: LegacyPostContentProps) {
  if (!rawText) return null;

  // Separa paragrafi
  const rawParagraphs = rawText.split(/\n\n+/).map((p) => p.trim()).filter(Boolean);

  const cleanParagraphs: string[] = [];
  const hashtags: string[] = [];

  for (const para of rawParagraphs) {
    // Se è un paragrafo che contiene solo hashtag (#tech #ai)
    if (/^(#\w+\s*)+$/i.test(para)) {
      const tags = para.match(/#\w+/g) || [];
      hashtags.push(...tags);
      continue;
    }

    // Se è un link nudo standalone (es. https://...)
    if (/^https?:\/\/\S+$/i.test(para)) {
      continue;
    }

    cleanParagraphs.push(para);
  }

  const splitIndex = cleanParagraphs.length > 2 ? Math.ceil(cleanParagraphs.length / 2) : 1;
  const firstHalf = cleanParagraphs.slice(0, splitIndex);
  const secondHalf = cleanParagraphs.slice(splitIndex);

  function renderFormattedText(text: string) {
    // Sostituisce **parola** con strong
    const parts = text.split(/(\*\*.+?\*\*)/g);
    return parts.map((part, i) => {
      const match = part.match(/^\*\*(.+?)\*\*$/);
      if (match) {
        return (
          <strong key={i} className="font-semibold text-foreground">
            {match[1]}
          </strong>
        );
      }
      return part;
    });
  }

  return (
    <section className="space-y-6 pt-2">
      <div className="space-y-4 text-[15px] leading-relaxed text-muted-foreground sm:text-[16px]">
        {firstHalf.map((para, i) => (
          <p key={`first-${i}`} className="whitespace-pre-line">
            {renderFormattedText(para)}
          </p>
        ))}
      </div>

      {/* Box Risorsa Amazon a metà testo */}
      <NativeSponsorCard sponsor={sponsor} topic={topic} />

      {secondHalf.length > 0 && (
        <div className="space-y-4 text-[15px] leading-relaxed text-muted-foreground sm:text-[16px]">
          {secondHalf.map((para, i) => (
            <p key={`second-${i}`} className="whitespace-pre-line">
              {renderFormattedText(para)}
            </p>
          ))}
        </div>
      )}

      {hashtags.length > 0 && (
        <div className="flex flex-wrap gap-1.5 pt-3">
          {hashtags.map((tag, i) => (
            <span
              key={i}
              className="inline-flex items-center rounded-md border border-border bg-card-subtle px-2.5 py-1 text-xs font-mono text-muted"
            >
              {tag}
            </span>
          ))}
        </div>
      )}
    </section>
  );
}
