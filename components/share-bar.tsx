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
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-card px-4 py-3 text-xs shadow-sm">
      <span className="text-muted font-medium flex items-center gap-1.5">
        <span>📢</span> Ti è piaciuto? Condividilo:
      </span>

      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-card-subtle px-2.5 py-1.5 font-medium text-foreground transition hover:border-accent hover:text-accent"
        >
          {copied ? (
            <>
              <span className="text-emerald-500">✓</span> Copiato!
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
          className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1.5 font-medium text-emerald-600 dark:text-emerald-300 transition hover:bg-emerald-500/20"
        >
          <span>💬</span> WhatsApp
        </button>

        <button
          type="button"
          onClick={handleLinkedIn}
          className="inline-flex items-center gap-1.5 rounded-lg border border-blue-500/30 bg-blue-500/10 px-2.5 py-1.5 font-medium text-blue-600 dark:text-blue-300 transition hover:bg-blue-500/20"
        >
          <span>💼</span> LinkedIn
        </button>
      </div>
    </div>
  );
}
