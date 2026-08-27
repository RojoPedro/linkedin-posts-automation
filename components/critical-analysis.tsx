import React from "react";
import { topicHex } from "@/lib/topic-colors";
import type { SponsoredCard } from "@/lib/types/database";
import { NativeSponsorCard } from "@/components/native-sponsor-card";

interface CriticalAnalysisProps {
  analysis: string;
  takeaway?: string | null;
  topic?: string;
  sponsor?: SponsoredCard | null;
}

/**
 * Divide il testo in paragrafi leggibili e ben distribuiti
 */
function cleanParagraphs(rawText: string): string[] {
  if (!rawText) return [];

  // Splitta sui doppi a-capo
  const blocks = rawText
    .split(/\n\n+/)
    .map((b) => b.trim())
    .filter(Boolean);

  const result: string[] = [];

  for (const block of blocks) {
    // Se un blocco supera i 400 caratteri e contiene più frasi, spezzalo in 2 paragrafi naturali
    if (block.length > 380) {
      const sentences = block.match(/[^.!?]+[.!?]+(\s|$)/g);
      if (sentences && sentences.length >= 3) {
        const mid = Math.ceil(sentences.length / 2);
        result.push(sentences.slice(0, mid).join("").trim());
        result.push(sentences.slice(mid).join("").trim());
        continue;
      }
    }
    result.push(block);
  }

  return result;
}

/**
 * Formattatore di testo che preserva massima leggibilità e contrasto cromatico uniforme
 */
function renderParagraphContent(text: string) {
  // Se il paragrafo inizia con una frase chiave seguita da ":" (es. "I tre pilastri sono chiari:")
  const colonIndex = text.indexOf(":");
  if (colonIndex > 0 && colonIndex < 70) {
    const leadIn = text.slice(0, colonIndex + 1);
    const body = text.slice(colonIndex + 1);
    return (
      <>
        <strong className="font-semibold text-foreground">{leadIn}</strong>
        {body}
      </>
    );
  }

  return text;
}

export function CriticalAnalysis({
  analysis,
  takeaway,
  topic = "tech",
  sponsor,
}: CriticalAnalysisProps) {
  if (!analysis) return null;
  const accent = topicHex(topic);

  const paragraphs = cleanParagraphs(analysis);

  // Divide l'analisi per inserire il box sponsor consigliato a metà
  const splitIndex = paragraphs.length > 2 ? Math.ceil(paragraphs.length / 2) : 1;
  const firstHalf = paragraphs.slice(0, splitIndex);
  const secondHalf = paragraphs.slice(splitIndex);

  return (
    <section className="space-y-6 pt-2">
      {/* Intestazione Sezione */}
      <div className="flex items-center gap-2 border-b border-border/60 pb-3">
        <h2 className="text-lg font-bold tracking-tight text-foreground sm:text-xl">
          L&apos;Analisi Critica
        </h2>
      </div>

      {/* Prima Parte dell'Analisi: Colore testo uniforme, nitido e confortevole */}
      <div className="space-y-5 text-[15.5px] sm:text-[16.5px] leading-[1.8] text-foreground/90 dark:text-zinc-200">
        {firstHalf.map((para, i) => (
          <p key={`first-${i}`} className="whitespace-pre-line">
            {renderParagraphContent(para)}
          </p>
        ))}
      </div>

      {/* Box Consigliato Amazon a Metà Articolo */}
      <NativeSponsorCard sponsor={sponsor} topic={topic} />

      {/* Seconda Parte dell'Analisi */}
      {secondHalf.length > 0 && (
        <div className="space-y-5 text-[15.5px] sm:text-[16.5px] leading-[1.8] text-foreground/90 dark:text-zinc-200">
          {secondHalf.map((para, i) => (
            <p key={`second-${i}`} className="whitespace-pre-line">
              {renderParagraphContent(para)}
            </p>
          ))}
        </div>
      )}

      {/* Takeaway Box Finale */}
      {takeaway && (
        <div className="mt-8 rounded-2xl border border-border/80 bg-card-subtle/40 p-5 sm:p-6 shadow-sm border-l-4 border-l-accent">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-muted mb-2">
            <span style={{ color: accent }}>🎯</span>
            <span className="text-foreground">Cosa significa per te</span>
          </div>
          <p className="text-[15px] leading-relaxed text-foreground sm:text-[16px] font-medium">
            {takeaway}
          </p>
        </div>
      )}
    </section>
  );
}
