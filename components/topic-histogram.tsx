"use client";

import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, Cell } from "recharts";

interface TopicCount {
  topic: string;
  count: number;
}

// Palette stabile: i topic noti hanno colore consistente, gli sconosciuti uno di fallback
const TOPIC_COLORS: Record<string, string> = {
  tech: "#3b82f6",
  ai: "#a855f7",
  business: "#0ea5e9",
  product: "#10b981",
  finance: "#22c55e",
  design: "#ec4899",
};
const FALLBACK_COLOR = "#94a3b8";

export function TopicHistogram({ data }: { data: TopicCount[] }) {
  if (data.length === 0) {
    return (
      <div className="flex h-72 items-center justify-center text-sm text-muted">
        Nessun post ancora pubblicato. Lo vedrai qui quando inizierai a pubblicare.
      </div>
    );
  }

  return (
    <div className="h-72 w-full">
      <ResponsiveContainer>
        <BarChart data={data} margin={{ top: 10, right: 16, left: 0, bottom: 0 }}>
          <CartesianGrid strokeOpacity={0.15} vertical={false} />
          <XAxis dataKey="topic" tick={{ fontSize: 11 }} />
          <YAxis tick={{ fontSize: 11 }} allowDecimals={false} />
          <Tooltip
            contentStyle={{
              background: "rgb(var(--card))",
              border: "1px solid rgb(var(--border))",
              fontSize: 12,
            }}
            cursor={{ fill: "rgb(var(--muted) / 0.08)" }}
          />
          <Bar dataKey="count" name="Post pubblicati" radius={[6, 6, 0, 0]}>
            {data.map((entry) => (
              <Cell key={entry.topic} fill={TOPIC_COLORS[entry.topic] ?? FALLBACK_COLOR} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
