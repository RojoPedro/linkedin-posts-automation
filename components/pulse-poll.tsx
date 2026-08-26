"use client";

import { useState, useEffect } from "react";
import type { PollOption } from "@/lib/types/database";
import { topicHex } from "@/lib/topic-colors";

interface PulsePollProps {
  postId: string;
  question?: string | null;
  initialOptions?: PollOption[] | null;
  topic?: string;
}

export function PulsePoll({
  postId,
  question,
  initialOptions,
  topic = "tech",
}: PulsePollProps) {
  const [options, setOptions] = useState<PollOption[]>(
    initialOptions && initialOptions.length > 0
      ? initialOptions
      : [
          { id: 1, label: "👍 Sostanza & Reale Risparmio", votes: 0 },
          { id: 2, label: "👎 Solo Fumo / Hype", votes: 0 },
        ],
  );
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [loading, setLoading] = useState(false);
  const [hasVoted, setHasVoted] = useState(false);

  const accent = topicHex(topic);

  useEffect(() => {
    try {
      const stored = localStorage.getItem(`outlinked_poll_${postId}`);
      if (stored) {
        setSelectedId(Number(stored));
        setHasVoted(true);
      }
    } catch {
      // Ignora errori localstorage in private browsing
    }
  }, [postId]);

  const totalVotes = options.reduce((sum, opt) => sum + (opt.votes || 0), 0);

  const handleVote = async (optId: number) => {
    if (hasVoted || loading) return;
    setLoading(true);
    setSelectedId(optId);
    setHasVoted(true);

    // Optimistic update
    setOptions((prev) =>
      prev.map((opt) =>
        opt.id === optId ? { ...opt, votes: (opt.votes || 0) + 1 } : opt,
      ),
    );

    try {
      localStorage.setItem(`outlinked_poll_${postId}`, String(optId));
      const res = await fetch(`/api/posts/${postId}/vote`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ option_id: optId }),
      });
      const data = await res.json();
      if (data.ok && Array.isArray(data.poll_options)) {
        setOptions(data.poll_options);
      }
    } catch (err) {
      console.warn("Errore salvataggio voto:", err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="my-8 rounded-xl border border-border bg-card p-5 shadow-md dark:shadow-lg">
      <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-muted mb-3">
        <span className="flex h-2 w-2 rounded-full animate-pulse" style={{ backgroundColor: accent }} />
        <span>Sondaggio della Community</span>
      </div>

      <h3 className="text-sm font-medium text-foreground sm:text-base mb-4">
        {question || "Qual è la tua opinione su questo argomento?"}
      </h3>

      <div className="space-y-3">
        {options.map((opt) => {
          const isSelected = selectedId === opt.id;
          const percentage =
            totalVotes > 0 ? Math.round(((opt.votes || 0) / totalVotes) * 100) : 0;

          return (
            <div key={opt.id} className="relative">
              <button
                type="button"
                disabled={hasVoted || loading}
                onClick={() => handleVote(opt.id)}
                className={`relative w-full overflow-hidden rounded-lg border p-3.5 text-left text-xs sm:text-sm font-medium transition-all ${
                  hasVoted
                    ? "cursor-default border-border/60 bg-card-subtle/40"
                    : "border-border bg-card-subtle/50 hover:border-accent/50 hover:bg-card-subtle"
                } ${isSelected ? "border-accent ring-1 ring-accent/30" : ""}`}
              >
                {/* Barra di avanzamento percentuale post-voto */}
                {hasVoted && (
                  <div
                    className="absolute inset-y-0 left-0 transition-all duration-500 ease-out"
                    style={{
                      width: `${percentage}%`,
                      backgroundColor: isSelected ? `${accent}25` : "rgb(var(--muted) / 0.15)",
                    }}
                  />
                )}

                <div className="relative flex items-center justify-between gap-2">
                  <span className={`${isSelected ? "text-foreground font-semibold" : "text-muted-foreground"}`}>
                    {opt.label}
                  </span>
                  {hasVoted && (
                    <span className="text-xs font-bold" style={{ color: isSelected ? accent : undefined }}>
                      {percentage}%
                    </span>
                  )}
                </div>
              </button>
            </div>
          );
        })}
      </div>

      {hasVoted && (
        <p className="mt-3 text-right text-[11px] text-muted">
          {totalVotes} {totalVotes === 1 ? "voto totale" : "voti totali"}
        </p>
      )}
    </div>
  );
}
