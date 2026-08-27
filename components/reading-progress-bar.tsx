"use client";

import { useEffect, useState } from "react";
import { topicHex } from "@/lib/topic-colors";

interface ReadingProgressBarProps {
  topic?: string;
}

export function ReadingProgressBar({ topic = "tech" }: ReadingProgressBarProps) {
  const [progress, setProgress] = useState(0);
  const accent = topicHex(topic);

  useEffect(() => {
    function handleScroll() {
      const totalScroll = document.documentElement.scrollTop || window.scrollY;
      const windowHeight =
        document.documentElement.scrollHeight - document.documentElement.clientHeight;
      if (windowHeight <= 0) {
        setProgress(0);
        return;
      }
      const scrollPercent = (totalScroll / windowHeight) * 100;
      setProgress(Math.min(100, Math.max(0, scrollPercent)));
    }

    window.addEventListener("scroll", handleScroll, { passive: true });
    handleScroll();

    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  if (progress <= 0) return null;

  return (
    <div
      aria-hidden="true"
      className="fixed top-0 left-0 right-0 z-50 h-[3px] bg-transparent pointer-events-none"
    >
      <div
        className="h-full transition-all duration-75 ease-out"
        style={{
          width: `${progress}%`,
          backgroundColor: accent,
          boxShadow: `0 0 8px ${accent}80`,
        }}
      />
    </div>
  );
}
