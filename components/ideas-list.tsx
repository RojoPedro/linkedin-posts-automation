"use client";

import { useMemo, useState } from "react";
import { IdeaRow, type IdeaPost } from "@/components/idea-row";
import { PostFilterBar, applyAgeFilter, sortPosts, type AgeFilter, type SortBy } from "@/components/post-filters";

export function IdeasList({ posts }: { posts: IdeaPost[] }) {
  const [topic, setTopic] = useState("all");
  const [age, setAge] = useState<AgeFilter>("all");
  const [sortBy, setSortBy] = useState<SortBy>("latest");
  const [query, setQuery] = useState("");

  const topics = useMemo(() => Array.from(new Set(posts.map((p) => p.topic))).sort(), [posts]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const result = posts.filter((p) => {
      if (topic !== "all" && p.topic !== topic) return false;
      if (q && !`${p.source_title ?? ""} ${p.source_text}`.toLowerCase().includes(q)) return false;
      if (!applyAgeFilter(age, p.source_pub_date, p.created_at)) return false;
      return true;
    });
    return sortPosts(result, sortBy);
  }, [posts, topic, age, sortBy, query]);

  const activeFilters = (topic !== "all" ? 1 : 0) + (age !== "all" ? 1 : 0) + (query ? 1 : 0);

  return (
    <div className="flex flex-col gap-4">
      <PostFilterBar
        topics={topics}
        topic={topic}
        setTopic={setTopic}
        age={age}
        setAge={setAge}
        sortBy={sortBy}
        setSortBy={setSortBy}
        query={query}
        setQuery={setQuery}
        activeFilters={activeFilters}
        onReset={() => {
          setTopic("all");
          setAge("all");
          setQuery("");
        }}
        countLabel={`${filtered.length} di ${posts.length} idee`}
      />

      {filtered.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border p-12 text-center text-sm text-muted">
          Nessuna idea corrisponde ai filtri.
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          {filtered.map((p) => (
            <IdeaRow key={p.id} post={p} />
          ))}
        </div>
      )}
    </div>
  );
}
