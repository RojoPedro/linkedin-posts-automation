"use client";

import { useState } from "react";
import { topicHex } from "@/lib/topic-colors";

interface ShareBarProps {
  title: string;
  topic?: string;
}

export function ShareBar({ title, topic = "tech" }: ShareBarProps) {
  const [copied, setCopied] = useState(false);
  const accent = topicHex(topic);

  const cleanTitle = title.replace(/\[\[(.+?)\]\]/g, "$1");

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      // Fallback
      setCopied(false);
    }
  }

  function handleWhatsApp() {
    const text = encodeURIComponent(`⚡ ${cleanTitle}\n\n${window.location.href}`);
    window.open(`https://api.whatsapp.com/send?text=${text}`, "_blank", "noopener,noreferrer");
  }

  function handleLinkedIn() {
    const url = encodeURIComponent(window.location.href);
    window.open(
      `https://www.linkedin.com/sharing/share-offsite/?url=${url}`,
      "_blank",
      "noopener,noreferrer",
    );
  }

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border/70 bg-[#161c28]/60 px-4 py-3 text-xs">
      <span className="text-muted-foreground font-medium flex items-center gap-1.5">
        <span>📢</span> Ti è piaciuto? Condividilo:
      </span>

      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex items-center gap-1.5 rounded-lg border border-border/80 bg-surface px-2.5 py-1.5 font-medium text-foreground transition hover:border-slate-500 hover:text-white"
        >
          {copied ? (
            <>
              <span className="text-emerald-400">✓</span> Copiato!
            </>
          ) : (
            <>
              <span>📋</span> Copia Link
            </>
          )}
        </button>

        <button
          type="button"
          onClick={handleWhatsApp}
          className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-900/60 bg-emerald-950/40 px-2.5 py-1.5 font-medium text-emerald-300 transition hover:bg-emerald-900/60 hover:text-emerald-200"
        >
          <span>💬</span> WhatsApp
        </button>

        <button
          type="button"
          onClick={handleLinkedIn}
          className="inline-flex items-center gap-1.5 rounded-lg border border-blue-900/60 bg-blue-950/40 px-2.5 py-1.5 font-medium text-blue-300 transition hover:bg-blue-900/60 hover:text-blue-200"
        >
          <span>💼</span> LinkedIn
        </button>
      </div>
    </div>
  );
}
