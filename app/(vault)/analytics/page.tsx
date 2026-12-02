import Link from "next/link";
import { ArrowLeft, ArrowRight, ChartNoAxesCombined } from "lucide-react";
import { CategoryBarChart, CategoryPieChart, DailyTrendChart } from "@/components/charts";
import { DateField } from "@/components/form-fields";
import { CategoryTag } from "@/components/metadata-badges";
import { EmptyState, PageHeading, StatCard } from "@/components/ui";
import { requireAuth } from "@/lib/auth";
import { categoryStats, dailySeries, sumPaise, type ExpenseRow } from "@/lib/calculations";
import { addDays, currency, dateLabel, monthRange, periodBounds, todayKolkata } from "@/lib/format";

type Params = Record<string, string | string[] | undefined>;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v ?? "");

function range(period: string, date: string, from: string, to: string) {
  if (period === "custom") {
    const start = valid(from) ? from : monthRange(date).start;
    const end = valid(to) && to >= start ? to : monthRange(date).end;
    return { start, end, days: daysBetween(start, end) + 1 };
  }
  if (period === "daily") return periodBounds("daily", date);
  if (period === "weekly") return periodBounds("weekly", date);
  if (period === "yearly") {
    const year = Number(date.slice(0, 4));
    const leap = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
    return { start: `${year}-01-01`, end: `${year}-12-31`, days: leap ? 366 : 365 };
  }
  return periodBounds("monthly", date);
}

function daysBetween(a: string, b: string) {
  return Math.round((new Date(`${b}T12:00:00Z`).getTime() - new Date(`${a}T12:00:00Z`).getTime()) / 86400000);
}

function valid(s: string) {
  return /^\d{4}-\d{2}-\d{2}$/.test(s);
}

function shift(date: string, period: string, dir: number, days: number) {
  const d = new Date(`${date}T12:00:00Z`);
  if (period === "yearly") d.setUTCFullYear(d.getUTCFullYear() + dir);
  else if (period === "monthly") d.setUTCMonth(d.getUTCMonth() + dir);
  else d.setUTCDate(d.getUTCDate() + (period === "daily" ? 1 : period === "weekly" ? 7 : days) * dir);
  return d.toISOString().slice(0, 10);
}

function url(period: string, date: string, category: string, from: string, to: string, dir: number, days: number) {
  const next = shift(date, period, dir, days);
  const params = new URLSearchParams({ period, date: next });
  if (category) params.set("category", category);
  if (period === "custom") {
    params.set("from", addDays(from, days * dir));
    params.set("to", addDays(to, days * dir));
  }
  return `/analytics?${params.toString()}`;
}

export default async function AnalyticsPage({ searchParams }: { searchParams: Promise<Params> }) {
  const p = await searchParams;
  const { supabase, user } = await requireAuth();
  const period = ["daily", "weekly", "monthly", "yearly", "custom"].includes(one(p.period)) ? one(p.period) : "monthly";
  const date = valid(one(p.date)) ? one(p.date) : todayKolkata();
  const selectedCategory = one(p.category);
  const selectedRange = range(period, date, one(p.from), one(p.to));
  const previousEnd = addDays(selectedRange.start, -1);
  const previousStart = addDays(previousEnd, -selectedRange.days + 1);

  const [currentQuery, previousQuery, categoriesQuery] = await Promise.all([
    supabase
      .from("expenses")
      .select("*,categories(id,name,color)")
      .eq("user_id", user.id)
      .gte("transaction_date", selectedRange.start)
      .lte("transaction_date", selectedRange.end)
      .order("transaction_date"),
    supabase
      .from("expenses")
      .select("*,categories(id,name,color)")
      .eq("user_id", user.id)
      .gte("transaction_date", previousStart)
      .lte("transaction_date", previousEnd),
    supabase.from("categories").select("id,name,color").eq("user_id", user.id).eq("is_archived", false).order("name"),
  ]);

  const categories = categoriesQuery.data ?? [];
  let current = (currentQuery.data ?? []) as unknown as ExpenseRow[];
  let previous = (previousQuery.data ?? []) as unknown as ExpenseRow[];
  if (selectedCategory) {
    current = current.filter((row) => row.category_id === selectedCategory);
    previous = previous.filter((row) => row.category_id === selectedCategory);
  }

  const currentTotal = sumPaise(current);
  const previousTotal = sumPaise(previous);
  const change = previousTotal > 0 ? ((currentTotal - previousTotal) / previousTotal) * 100 : null;
  const currentDaily = dailySeries(current, selectedRange.start, selectedRange.end);
  const stats = categoryStats(current, selectedRange.days);
  const prevStats = categoryStats(previous, selectedRange.days);
  const statsWithChange = stats.map((item) => {
    const earlier = prevStats.find((p) => p.name === item.name);
    return { ...item, change: earlier && earlier.total > 0 ? ((item.total - earlier.total) / earlier.total) * 100 : null };
  });

  const title =
    period === "daily"
      ? dateLabel(selectedRange.start, { weekday: "long", day: "numeric", month: "long", year: "numeric" })
      : `${dateLabel(selectedRange.start, { day: "numeric", month: "short", year: "numeric" })} – ${dateLabel(selectedRange.end, {
          day: "numeric",
          month: "short",
          year: "numeric",
        })}`;

  const prevHref = url(period, date, selectedCategory, selectedRange.start, selectedRange.end, -1, selectedRange.days);
  const nextHref = url(period, date, selectedCategory, selectedRange.start, selectedRange.end, 1, selectedRange.days);

  return (
    <>
      <PageHeading
        eyebrow="Spending patterns"
        title="Analytics"
        description="Explore real transaction totals across your chosen dates."
        action={
          <div className="flex gap-2">
            <Link href={prevHref} className="btn" aria-label="Previous period">
              <ArrowLeft size={15} />
              <span className="hidden sm:inline">Previous</span>
            </Link>
            <Link href={nextHref} className="btn" aria-label="Next period">
              <span className="hidden sm:inline">Next</span>
              <ArrowRight size={15} />
            </Link>
          </div>
        }
      />

      <div className="mb-3 flex flex-wrap gap-2">
        {["daily", "weekly", "monthly", "yearly", "custom"].map((item) => {
          const qs = new URLSearchParams({ period: item, date });
          if (selectedCategory) qs.set("category", selectedCategory);
          return (
            <Link
              key={item}
              href={`/analytics?${qs.toString()}`}
              className={`btn btn-sm ${
                period === item
                  ? "border-[#79e4bd]/45 bg-[#79e4bd]/15 text-[#9ef0d1]"
                  : "btn-ghost"
              }`}
            >
              {item[0].toUpperCase() + item.slice(1)}
            </Link>
          );
        })}
      </div>

      <section className="panel mb-4 p-4 sm:p-5">
        <form method="get" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <label className="block">
            <span className="label">Period</span>
            <select className="field" name="period" defaultValue={period}>
              {["daily", "weekly", "monthly", "yearly", "custom"].map((x) => (
                <option key={x} value={x}>
                  {x[0].toUpperCase() + x.slice(1)}
                </option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="label">Anchor date</span>
            <DateField name="date" defaultValue={date} aria-label="Anchor date" />
          </label>
          <label className="block">
            <span className="label">Category</span>
            <select className="field" name="category" defaultValue={selectedCategory}>
              <option value="">All categories</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="label">From (custom)</span>
            <DateField name="from" defaultValue={period === "custom" ? selectedRange.start : ""} aria-label="From date" />
          </label>
          <label className="block">
            <span className="label">To (custom)</span>
            <DateField name="to" defaultValue={period === "custom" ? selectedRange.end : ""} aria-label="To date" />
          </label>
          <div className="flex items-end">
            <button className="btn btn-primary w-full">
              <ChartNoAxesCombined size={14} />
              Update charts
            </button>
          </div>
        </form>
        <p className="mt-3 text-[10px] text-[#77837e]">
          Showing {title}. Earlier comparison: {dateLabel(previousStart, { day: "numeric", month: "short" })} –{" "}
          {dateLabel(previousEnd, { day: "numeric", month: "short", year: "numeric" })}. Dates use Asia/Kolkata.
        </p>
      </section>

      <section className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-3">
        <StatCard
          label="Total in period"
          value={currency(currentTotal)}
          sub={`${current.length} ${current.length === 1 ? "expense" : "expenses"}`}
        />
        <StatCard
          label="Average per calendar day"
          value={currency(currentTotal / Math.max(selectedRange.days, 1))}
          sub={`Including all ${selectedRange.days} days, even zero-spend days`}
        />
        <StatCard
          label="Change vs previous period"
          value={change === null ? (currentTotal ? "New activity" : "No change data") : `${change > 0 ? "+" : ""}${change.toFixed(1)}%`}
          sub={change === null ? "No prior-period spend to compare" : change > 0 ? "Spending increased" : "Spending decreased or stayed level"}
          trend={change}
        />
      </section>

      <section className="grid gap-4 xl:grid-cols-[1.4fr_.9fr]">
        <div className="panel min-w-0 p-4 sm:p-5">
          <p className="eyebrow mb-1">Daily expense graph</p>
          <h2 className="text-sm font-semibold">Every date in the interval is included</h2>
          <p className="mt-1 text-[10px] text-[#71807a]">Dates without transactions are shown as ₹0.</p>
          <div className="mt-4">
            <DailyTrendChart data={currentDaily} height={290} />
          </div>
        </div>
        <div className="panel min-w-0 p-4 sm:p-5">
          <p className="eyebrow mb-1">Expense distribution</p>
          <h2 className="text-sm font-semibold">Share by category</h2>
          {stats.length ? (
            <div className="mt-3">
              <CategoryPieChart data={stats.map((s) => ({ name: s.name, color: s.color, total: s.total, share: s.share }))} />
            </div>
          ) : (
            <div className="mt-5">
              <EmptyState
                title="No recorded spending in this period"
                description="Choose a wider date range or add an expense."
                href="/expenses?new=1"
                actionLabel="Add an expense"
              />
            </div>
          )}
        </div>
      </section>

      <section className="mt-4 grid gap-4 xl:grid-cols-[1fr_1.25fr]">
        <div className="panel min-w-0 p-4 sm:p-5">
          <p className="eyebrow mb-1">Category comparison</p>
          <h2 className="text-sm font-semibold">Total by category</h2>
          {stats.length ? (
            <div className="mt-4">
              <CategoryBarChart data={stats} />
            </div>
          ) : (
            <p className="py-12 text-center text-xs text-[#7b8783]">No category totals for this period.</p>
          )}
        </div>
        <div className="panel min-w-0 p-4 sm:p-5">
          <p className="eyebrow mb-1">Spending trends</p>
          <h2 className="text-sm font-semibold">What changed since the prior interval</h2>
          {statsWithChange.length ? (
            <div className="table-wrap mt-3">
              <table>
                <thead>
                  <tr>
                    <th>Category</th>
                    <th>Current</th>
                    <th>Previous</th>
                    <th>Change</th>
                    <th>Daily avg.</th>
                  </tr>
                </thead>
                <tbody>
                  {statsWithChange.map((item) => {
                    const old = prevStats.find((x) => x.name === item.name);
                    return (
                      <tr key={item.name}>
                        <td>
                          <CategoryTag name={item.name} color={item.color} />
                        </td>
                        <td className="font-semibold tabular-nums">{currency(item.total)}</td>
                        <td className="tabular-nums">{currency(old?.total ?? 0)}</td>
                        <td className="tabular-nums">
                          {item.change === null ? (
                            <span className="text-[#71807a]">No prior activity</span>
                          ) : (
                            <span className={item.change > 0 ? "text-[#eaa59b]" : "text-[#8cddb9]"}>
                              {item.change > 0 ? "+" : ""}
                              {item.change.toFixed(1)}%
                            </span>
                          )}
                        </td>
                        <td className="tabular-nums">{currency(item.averageDaily)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="py-12 text-center text-xs text-[#7b8783]">Category comparisons will appear after you record spending.</p>
          )}
        </div>
      </section>

      <section className="mt-4 rounded-xl border border-white/[.06] bg-[#101519]/60 p-4">
        <p className="text-xs font-medium text-[#cbd5cf]">Calculation notes</p>
        <p className="mt-1.5 text-[11px] leading-5 text-[#7e8985]">
          Daily averages divide the period total by every calendar day in the selected interval. Category shares divide each category total by
          the filtered period total. Previous-period comparisons use an adjacent interval with the same number of calendar days. No records are
          extrapolated.
        </p>
      </section>
    </>
  );
}
