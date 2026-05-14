"use client";

import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
} from "recharts";

interface MonthBucket {
  month: string; // YYYY-MM
  count: number;
}

export function MonthlyHistogram({ data }: { data: MonthBucket[] }) {
  const allZero = data.every((d) => d.count === 0);
  if (allZero) {
    return (
      <div className="flex h-72 items-center justify-center text-sm text-muted">
        Nessun post pubblicato negli ultimi mesi.
      </div>
    );
  }

  return (
    <div className="h-72 w-full">
      <ResponsiveContainer>
        <BarChart data={data} margin={{ top: 10, right: 16, left: 0, bottom: 0 }}>
          <CartesianGrid strokeOpacity={0.15} vertical={false} />
          <XAxis dataKey="month" tick={{ fontSize: 11 }} tickFormatter={formatMonthShort} />
          <YAxis tick={{ fontSize: 11 }} allowDecimals={false} />
          <Tooltip
            labelFormatter={formatMonthLong}
            contentStyle={{
              background: "rgb(var(--card))",
              border: "1px solid rgb(var(--border))",
              fontSize: 12,
            }}
            cursor={{ fill: "rgb(var(--muted) / 0.08)" }}
          />
          <Bar
            dataKey="count"
            name="Post pubblicati"
            fill="rgb(var(--accent))"
            radius={[6, 6, 0, 0]}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

function formatMonthShort(yyyymm: string): string {
  const [y, m] = yyyymm.split("-");
  const d = new Date(Number(y), Number(m) - 1, 1);
  return new Intl.DateTimeFormat("it-IT", { month: "short" }).format(d).replace(".", "");
}

function formatMonthLong(yyyymm: string): string {
  const [y, m] = yyyymm.split("-");
  const d = new Date(Number(y), Number(m) - 1, 1);
  return new Intl.DateTimeFormat("it-IT", { month: "long", year: "numeric" }).format(d);
}
