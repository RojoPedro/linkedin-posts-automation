"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

/**
 * Quando la pagina (Idee o Draft) viene aperta, marca i post di quello status
 * come letti e refresha cosi' il badge in nav si azzera. Fire-and-forget.
 */
export function MarkRead({ status, hasUnread }: { status: "pending" | "draft"; hasUnread: boolean }) {
  const router = useRouter();
  useEffect(() => {
    if (!hasUnread) return;
    void fetch("/api/posts/mark-read", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    }).then(() => router.refresh());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return null;
}
