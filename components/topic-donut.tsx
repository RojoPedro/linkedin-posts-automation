"use client";

import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer } from "recharts";

interface TopicSlice {
  topic: string;
  count: number;
}

// Palette stabile per topic noti; sconosciuti -> fallback
const TOPIC_COLORS: Record<string, string> = {
  tech: "#3b82f6",
  ai: "#a855f7",
  business: "#0ea5e9",
  product: "#10b981",
  finance: "#22c55e",
  design: "#ec4899",
  arte: "#f59e0b",
  scienza: "#14b8a6",
};
const FALLBACK_COLORS = ["#94a3b8", "#f59e0b", "#ef4444", "#06b6d4", "#8b5cf6"];

export function TopicDonut({ data }: { data: TopicSlice[] }) {
  if (data.length === 0) {
    return (
      <div className="flex h-72 items-center justify-center text-sm text-muted">
        Niente da mostrare ancora.
      </div>
    );
  }

  const total = data.reduce((s, d) => s + d.count, 0);

  // Assegna un colore di fallback consistente per topic non noti
  const unknownByOrder = data
    .map((d) => d.topic)
    .filter((t) => !(t in TOPIC_COLORS));
  const fallbackMap = new Map(
    unknownByOrder.map((t, i) => [t, FALLBACK_COLORS[i % FALLBACK_COLORS.length]]),
  );

  const colored = data.map((d) => ({
    ...d,
    fill: TOPIC_COLORS[d.topic] ?? fallbackMap.get(d.topic) ?? FALLBACK_COLORS[0],
  }));

  return (
    <div className="flex flex-col items-center gap-4 sm:flex-row">
      <div className="relative h-56 w-56 shrink-0">
        <ResponsiveContainer>
          <PieChart>
            <Pie
              data={colored}
              dataKey="count"
              nameKey="topic"
              cx="50%"
              cy="50%"
              innerRadius="62%"
              outerRadius="92%"
              paddingAngle={2}
              stroke="rgb(var(--card))"
              strokeWidth={2}
            >
              {colored.map((entry) => (
                <Cell key={entry.topic} fill={entry.fill} />
              ))}
            </Pie>
            <Tooltip
              formatter={(value: number, _name, item) => {
                const pct = ((value / total) * 100).toFixed(0);
                return [`${value} (${pct}%)`, item?.payload?.topic ?? ""];
              }}
              contentStyle={{
                background: "rgb(var(--card))",
                border: "1px solid rgb(var(--border))",
                fontSize: 12,
              }}
            />
          </PieChart>
        </ResponsiveContainer>
        {/* Center label */}
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-3xl font-semibold leading-none">{total}</span>
          <span className="mt-1 text-[10px] uppercase tracking-wide text-muted">
            post totali
          </span>
        </div>
      </div>

      {/* Legend */}
      <ul className="flex w-full flex-col gap-2 text-sm">
        {colored.map((d) => {
          const pct = ((d.count / total) * 100).toFixed(0);
          return (
            <li key={d.topic} className="flex items-center gap-3">
              <span
                className="h-2.5 w-2.5 shrink-0 rounded-sm"
                style={{ background: d.fill }}
                aria-hidden
              />
              <span className="flex-1 truncate">{d.topic}</span>
              <span className="text-muted">
                {d.count}{" "}
                <span className="text-[10px] uppercase tracking-wide">({pct}%)</span>
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
