"use client";

import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { currency, dateLabel } from "@/lib/format";

const grid = "rgba(188, 214, 210, 0.08)";
const tick = "#82918e";

function MoneyTooltip({
  active,
  payload,
  label,
}: {
  active?: boolean;
  payload?: { value?: number; name?: string; color?: string; payload?: { date?: string; name?: string; share?: number; color?: string } }[];
  label?: string;
}) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-xl border border-white/12 bg-[#0b1014]/95 px-3.5 py-2.5 shadow-2xl backdrop-blur-md">
      <p className="mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-[#859490]">
        {label ? (/^\d{4}-\d{2}-\d{2}$/.test(label) ? dateLabel(label) : label) : payload[0]?.payload?.name}
      </p>
      {payload.map((item, i) => (
        <div key={i} className="flex items-center justify-between gap-5 text-xs">
          <span className="flex items-center gap-1.5 font-medium" style={{ color: item.color ?? item.payload?.color ?? "#89edc8" }}>
            <i className="h-1.5 w-1.5 rounded-full" style={{ background: item.color ?? item.payload?.color ?? "#89edc8" }} />
            {item.name ?? "Spending"}
          </span>
          <span className="font-semibold text-[#f1f6f3] tabular-nums">
            {currency(item.value ?? 0)}
            {typeof item.payload?.share === "number" ? ` (${item.payload.share.toFixed(1)}%)` : ""}
          </span>
        </div>
      ))}
    </div>
  );
}

export type DailyPoint = { date: string; amount_paise: number };

export function DailyTrendChart({ data, height = 260 }: { data: DailyPoint[]; height?: number }) {
  const rows = data.map((row) => ({ date: row.date, amount_paise: row.amount_paise }));
  return (
    <div style={{ height }} aria-label="Daily expenditure chart">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={rows} margin={{ top: 10, right: 10, bottom: 0, left: 0 }}>
          <defs>
            <linearGradient id="dailySpendStroke" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#7be1bc" />
              <stop offset="100%" stopColor="#67c6f2" />
            </linearGradient>
            <linearGradient id="dailySpendFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#7be1bc" stopOpacity={0.32} />
              <stop offset="55%" stopColor="#67c6f2" stopOpacity={0.09} />
              <stop offset="95%" stopColor="#7be1bc" stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid stroke={grid} strokeDasharray="3 5" vertical={false} />
          <XAxis
            dataKey="date"
            tickFormatter={(value) =>
              new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", day: "numeric", month: "short" }).format(
                new Date(`${value}T12:00:00+05:30`),
              )
            }
            tick={{ fill: tick, fontSize: 10 }}
            tickLine={false}
            axisLine={false}
            minTickGap={22}
          />
          <YAxis
            tickFormatter={(value) => {
              const r = value / 100;
              return r >= 10000000 ? `₹${(r / 10000000).toFixed(1)}Cr` : r >= 100000 ? `₹${(r / 100000).toFixed(0)}L` : r >= 1000 ? `₹${(r / 1000).toFixed(0)}k` : `₹${Math.round(r)}`;
            }}
            tick={{ fill: tick, fontSize: 10 }}
            tickLine={false}
            axisLine={false}
            width={50}
          />
          <Tooltip content={<MoneyTooltip />} cursor={{ stroke: "rgba(121, 228, 189, 0.45)", strokeDasharray: "4 4" }} />
          <Area
            type="monotone"
            dataKey="amount_paise"
            name="Daily spend"
            stroke="url(#dailySpendStroke)"
            strokeWidth={2.5}
            fill="url(#dailySpendFill)"
            dot={false}
            activeDot={{ r: 5, fill: "#8cf0cb", stroke: "#0c1115", strokeWidth: 2 }}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

export type CategoryPoint = {
  name: string;
  color: string;
  total: number;
  count?: number;
  share?: number;
  averageDaily?: number;
  averageTransaction?: number;
  max?: number;
};

export function CategoryPieChart({ data }: { data: CategoryPoint[] }) {
  const sum = data.reduce((s, d) => s + d.total, 0);
  const enriched = data.map((item) => ({ ...item, share: item.share ?? (sum ? (item.total / sum) * 100 : 0) }));
  return (
    <div className="grid items-center gap-3 md:grid-cols-[1fr_1fr]">
      <div className="h-[220px]">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie data={enriched} dataKey="total" nameKey="name" innerRadius={58} outerRadius={88} paddingAngle={3} stroke="none">
              {enriched.map((entry, i) => (
                <Cell key={i} fill={entry.color} />
              ))}
            </Pie>
            <Tooltip content={<MoneyTooltip />} />
          </PieChart>
        </ResponsiveContainer>
      </div>
      <div className="space-y-2.5">
        {enriched.slice(0, 6).map((item, i) => (
          <div key={i} className="flex items-center justify-between gap-3">
            <span className="flex min-w-0 items-center gap-2 truncate text-xs text-[#b7c4bf]">
              <i className="h-2 w-2 shrink-0 rounded-full" style={{ background: item.color }} />
              <span className="truncate">{item.name}</span>
            </span>
            <span className="shrink-0 text-xs font-semibold text-[#eaf1ed] tabular-nums">
              {currency(item.total)} <span className="text-[10px] font-normal text-[#7f8d88]">({item.share.toFixed(0)}%)</span>
            </span>
          </div>
        ))}
        {enriched.length > 6 && <p className="text-[10px] text-[#6f7b77]">+ {enriched.length - 6} more categories</p>}
      </div>
    </div>
  );
}

export function CategoryBarChart({ data }: { data: CategoryPoint[] }) {
  return (
    <div className="h-[280px]">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 5, right: 4, bottom: 34, left: 0 }}>
          <CartesianGrid stroke={grid} strokeDasharray="3 5" vertical={false} />
          <XAxis dataKey="name" angle={-24} textAnchor="end" interval={0} tick={{ fill: tick, fontSize: 9 }} tickLine={false} axisLine={false} />
          <YAxis
            tickFormatter={(value) => {
              const r = value / 100;
              return r >= 100000 ? `₹${(r / 100000).toFixed(0)}L` : r >= 1000 ? `₹${(r / 1000).toFixed(0)}k` : `₹${Math.round(r)}`;
            }}
            tick={{ fill: tick, fontSize: 10 }}
            tickLine={false}
            axisLine={false}
            width={48}
          />
          <Tooltip content={<MoneyTooltip />} cursor={{ fill: "rgba(121, 228, 189, 0.06)", radius: 8 }} />
          <Bar dataKey="total" name="Total spend" radius={[6, 6, 0, 0]} activeBar={{ fillOpacity: 0.9, stroke: "rgba(255,255,255,0.24)", strokeWidth: 1 }}>
            {data.map((item, i) => (
              <Cell key={i} fill={item.color} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function BudgetCompareChart({ data }: { data: { label: string; budget: number; actual: number }[] }) {
  return (
    <div className="h-[280px]">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 6, right: 8, bottom: 25, left: 0 }}>
          <CartesianGrid stroke={grid} strokeDasharray="3 5" vertical={false} />
          <XAxis dataKey="label" tick={{ fill: tick, fontSize: 10 }} tickLine={false} axisLine={false} />
          <YAxis
            tickFormatter={(v) => {
              const r = v / 100;
              return r >= 100000 ? `₹${(r / 100000).toFixed(0)}L` : r >= 1000 ? `₹${(r / 1000).toFixed(0)}k` : `₹${Math.round(r)}`;
            }}
            tick={{ fill: tick, fontSize: 9 }}
            tickLine={false}
            axisLine={false}
            width={48}
          />
          <Tooltip content={<MoneyTooltip />} cursor={{ fill: "rgba(121, 228, 189, 0.06)", radius: 8 }} />
          <Legend wrapperStyle={{ fontSize: 10, color: tick }} />
          <Bar dataKey="budget" name="Budget" fill="#46535c" radius={[5, 5, 0, 0]} />
          <Bar dataKey="actual" name="Actual" fill="#7be1bc" radius={[5, 5, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
