import Link from "next/link";
import { ArrowRight, CalendarClock, ChartNoAxesCombined, ReceiptText, Sparkles } from "lucide-react";
import { CategoryPieChart, DailyTrendChart } from "@/components/charts";
import { EmptyState, Flash, PageHeading, StatCard } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { amount, categoryStats, dailySeries, predictionData, sumPaise, type ExpenseRow } from "@/lib/calculations";
import { addDays, currency, dateLabel, monthRange, todayKolkata } from "@/lib/format";

type Params = Record<string, string | string[] | undefined>;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v ?? "");

export default async function DashboardPage({ searchParams }: { searchParams: Promise<Params> }) {
  const p = await searchParams;
  const { supabase, user } = await requireUser();
  await supabase.rpc("refresh_personal_notifications");
  const today = todayKolkata();
  const month = monthRange(today);
  const yesterday = addDays(today, -1);
  const previous = monthRange(addDays(month.start, -1));
  const historyStart = addDays(today, -30);
  const chartStart = addDays(today, -13);

  const [monthQuery, previousQuery, historyQuery, categoryQuery, budgetQuery, todayQuery, debtQuery, repaymentQuery, profileQuery] =
    await Promise.all([
      supabase
        .from("expenses")
        .select("*, categories(id,name,color)")
        .eq("user_id", user.id)
        .gte("transaction_date", month.start)
        .lte("transaction_date", today)
        .order("transaction_date", { ascending: false })
        .order("transaction_time", { ascending: false }),
      supabase
        .from("expenses")
        .select("amount_paise,transaction_date")
        .eq("user_id", user.id)
        .gte("transaction_date", previous.start)
        .lte("transaction_date", previous.end),
      supabase
        .from("expenses")
        .select("*, categories(id,name,color)")
        .eq("user_id", user.id)
        .gte("transaction_date", historyStart)
        .lte("transaction_date", yesterday),
      supabase.from("categories").select("id,name,color,is_archived").eq("user_id", user.id).order("name"),
      supabase.from("budgets").select("*").eq("user_id", user.id).lte("start_date", today).gte("end_date", today),
      supabase.from("expenses").select("amount_paise").eq("user_id", user.id).eq("transaction_date", today),
      supabase.from("debts").select("id,direction,principal_paise,status").eq("user_id", user.id).eq("status", "open"),
      supabase.from("debt_repayments").select("debt_id,amount_paise").eq("user_id", user.id),
      supabase.from("profiles").select("display_name").eq("id", user.id).maybeSingle(),
    ]);

  const expenses = (monthQuery.data ?? []) as unknown as ExpenseRow[];
  const history = (historyQuery.data ?? []) as unknown as ExpenseRow[];
  const previousRows = previousQuery.data ?? [];
  const allCategories = categoryQuery.data ?? [];
  const budgets = budgetQuery.data ?? [];

  const total = sumPaise(expenses);
  const todayTotal = sumPaise(todayQuery.data ?? []);
  const daysSoFar = Number(today.slice(-2));
  const dailyAverage = total / Math.max(1, daysSoFar);
  const transactionAverage = expenses.length ? total / expenses.length : 0;
  const maxExpense = expenses.reduce((max, row) => Math.max(max, amount(row.amount_paise)), 0);

  const previousComparable = previousRows.filter((row) => Number(row.transaction_date.slice(-2)) <= daysSoFar);
  const previousTotal = sumPaise(previousComparable);
  const comparison = previousTotal > 0 ? ((total - previousTotal) / previousTotal) * 100 : null;

  const stats = categoryStats(expenses, daysSoFar);
  const byCategoryId = new Map<string, (typeof stats)[number]>();
  for (const row of expenses) {
    if (!byCategoryId.has(row.category_id)) {
      const matched = stats.find((s) => s.name === (row.categories?.name ?? "Other"));
      if (matched) byCategoryId.set(row.category_id, matched);
    }
  }

  const categoryData = allCategories
    .filter((category) => !category.is_archived || byCategoryId.has(category.id))
    .map((category) => {
      const row = byCategoryId.get(category.id);
      return {
        id: category.id,
        name: category.name,
        color: category.color,
        total: row?.total ?? 0,
        count: row?.count ?? 0,
        averageDaily: row?.averageDaily ?? 0,
        averageTransaction: row?.averageTransaction ?? 0,
        max: row?.max ?? 0,
        share: row?.share ?? 0,
      };
    });

  const allBudgets = budgets.filter((b) => b.period === "monthly");
  const overallBudget = allBudgets.find((b) => !b.category_id);
  const monthlyBudget = overallBudget
    ? Number(overallBudget.target_paise)
    : allBudgets.filter((b) => b.category_id).reduce((s, b) => s + Number(b.target_paise), 0);
  const remaining = monthlyBudget - total;

  const dailyBudget = budgets.find((b) => b.period === "daily" && !b.category_id);
  const dailyRemaining = dailyBudget ? Number(dailyBudget.target_paise) - todayTotal : null;
  const highestCategory = stats.slice().sort((a, b) => b.total - a.total)[0] ?? null;

  const forecast = predictionData(expenses, history, today);
  const recent = dailySeries([...history.filter((row) => row.transaction_date < month.start), ...expenses], chartStart, today);

  const repaymentTotals = new Map<string, number>();
  (repaymentQuery.data ?? []).forEach((row) => repaymentTotals.set(row.debt_id, (repaymentTotals.get(row.debt_id) ?? 0) + Number(row.amount_paise)));
  const openLent = (debtQuery.data ?? [])
    .filter((d) => d.direction === "lent")
    .reduce((s, d) => s + Math.max(0, Number(d.principal_paise) - (repaymentTotals.get(d.id) ?? 0)), 0);
  const openBorrowed = (debtQuery.data ?? [])
    .filter((d) => d.direction === "borrowed")
    .reduce((s, d) => s + Math.max(0, Number(d.principal_paise) - (repaymentTotals.get(d.id) ?? 0)), 0);

  const firstName = (profileQuery.data?.display_name ?? "").trim().split(/\s+/)[0] || "there";

  return (
    <>
      <PageHeading
        eyebrow="Your overview"
        title={`Good ${greeting()}, ${firstName}`}
        description="A calm, current view of the money you’ve tracked."
        action={
          <Link href="/expenses" className="btn btn-primary w-full sm:w-auto">
            <ReceiptText size={15} />
            Review expenses
          </Link>
        }
      />
      <Flash success={one(p.success)} error={one(p.error)} />

      <section aria-label="Monthly spending summary" className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <StatCard
          label="Spent this month"
          value={currency(total)}
          sub={comparison === null ? "No comparable spending last month" : "vs same dates last month"}
          trend={comparison}
        />
        <StatCard
          label="Daily average"
          value={currency(dailyAverage)}
          sub={`Across ${daysSoFar} calendar ${daysSoFar === 1 ? "day" : "days"}`}
          icon={<CalendarClock size={16} />}
        />
        <StatCard
          label="Average transaction"
          value={currency(transactionAverage)}
          sub={`${expenses.length} recorded ${expenses.length === 1 ? "expense" : "expenses"}`}
          icon={<ReceiptText size={16} />}
        />
        <StatCard
          label="Largest expense"
          value={currency(maxExpense)}
          sub={expenses.length ? expenses.reduce((a, b) => (amount(a.amount_paise) > amount(b.amount_paise) ? a : b)).title : "No expenses recorded"}
          icon={<ChartNoAxesCombined size={16} />}
        />
      </section>

      <section aria-label="Monthly category and budget summary" className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-5">
        <StatCard
          label="Highest spending category"
          value={highestCategory?.name ?? "No spending yet"}
          sub={highestCategory ? currency(highestCategory.total) : "Category totals appear after expenses"}
        />
        <StatCard label="Number of transactions" value={String(expenses.length)} sub="Recorded this month" />
        <StatCard label="Monthly budget" value={monthlyBudget ? currency(monthlyBudget) : "Not set"} sub="Active monthly target" />
        <StatCard
          label="Budget remaining"
          value={monthlyBudget ? currency(remaining) : "Not set"}
          sub={monthlyBudget ? "Target minus actual spending" : "Set an overall or category budget"}
        />
        <StatCard
          label="Projected month end"
          value={forecast.projectedMonth === null ? "Not enough data" : currency(forecast.projectedMonth)}
          sub="Historical projection"
        />
      </section>

      <section className="mt-4 grid gap-4 xl:grid-cols-[1.55fr_.85fr]">
        <div className="panel min-w-0 p-4 sm:p-5">
          <div className="mb-3 flex items-center justify-between gap-2">
            <div>
              <p className="eyebrow mb-1">Daily spending</p>
              <h2 className="text-sm font-semibold">Last 14 calendar days</h2>
            </div>
            <Link className="inline-flex shrink-0 items-center gap-1 text-[11px] text-[#8ce3c2] hover:text-white" href="/analytics?period=monthly">
              Full analytics <ArrowRight size={13} />
            </Link>
          </div>
          <DailyTrendChart data={recent} height={250} />
        </div>

        <div className="panel flex min-w-0 flex-col p-4 sm:p-5">
          <div>
            <p className="eyebrow mb-1">Today · {dateLabel(today, { weekday: "long", day: "numeric", month: "short" })}</p>
            <h2 className="text-sm font-semibold">Daily spending overview</h2>
          </div>
          <div className="mt-4 rounded-xl border border-white/[.06] bg-black/10 p-4">
            <p className="text-xs text-[#87928e]">Spent today</p>
            <p className="mt-1 text-2xl font-semibold tracking-tight">{currency(todayTotal)}</p>
            {dailyRemaining !== null ? (
              <p className={`mt-2 text-[11px] ${dailyRemaining < 0 ? "text-[#f2a39a]" : "text-[#83dfbc]"}`}>
                {currency(Math.abs(dailyRemaining))} {dailyRemaining < 0 ? "over" : "remaining"} on daily budget
              </p>
            ) : (
              <Link href="/budgets" className="mt-2 inline-block text-[11px] text-[#8ce3c2] hover:underline">
                Set a daily budget to track remaining
              </Link>
            )}
          </div>
          <div className="mt-3 grid grid-cols-2 gap-3">
            <div className="rounded-xl border border-white/[.06] bg-black/10 p-3">
              <p className="text-[10px] text-[#82908a]">Monthly budget remaining</p>
              <p className={`mt-1 truncate text-base font-semibold ${monthlyBudget && remaining < 0 ? "text-[#efa096]" : "text-[#e8f0eb]"}`}>
                {monthlyBudget ? currency(remaining) : "Not set"}
              </p>
            </div>
            <div className="rounded-xl border border-white/[.06] bg-black/10 p-3">
              <p className="text-[10px] text-[#82908a]">Projected month end</p>
              <p className="mt-1 truncate text-base font-semibold text-[#e8f0eb]">
                {forecast.projectedMonth === null ? "Not enough data" : currency(forecast.projectedMonth)}
              </p>
            </div>
          </div>
          <div className="mt-auto grid grid-cols-2 gap-2 pt-4">
            <Link className="btn btn-ghost !text-xs" href={`/expenses?from=${yesterday}&to=${yesterday}`}>
              Yesterday
            </Link>
            <Link className="btn btn-ghost !text-xs" href="/calendar">
              <CalendarClock size={14} />
              Calendar
            </Link>
          </div>
        </div>
      </section>

      <section className="mt-4 grid gap-4 xl:grid-cols-2">
        <div className="panel min-w-0 p-4 sm:p-5">
          <div className="mb-2 flex items-center justify-between">
            <div>
              <p className="eyebrow mb-1">Category overview</p>
              <h2 className="text-sm font-semibold">Where your spending goes</h2>
            </div>
            <Link href="/analytics" className="text-[11px] text-[#8ce3c2]">
              Explore <ArrowRight size={12} className="inline" />
            </Link>
          </div>
          {stats.length ? (
            <CategoryPieChart data={stats.map((s) => ({ name: s.name, color: s.color, total: s.total, share: s.share }))} />
          ) : (
            <EmptyState
              title="No spending to break down"
              description="Add an expense and your category totals will appear here."
              href="/expenses?new=1"
              actionLabel="Add your first expense"
            />
          )}
        </div>

        <div className="panel min-w-0 p-4 sm:p-5">
          <div className="mb-3 flex items-center justify-between">
            <div>
              <p className="eyebrow mb-1">Recent activity</p>
              <h2 className="text-sm font-semibold">Latest expenses</h2>
            </div>
            <Link href="/expenses" className="text-[11px] text-[#8ce3c2]">
              All expenses <ArrowRight size={12} className="inline" />
            </Link>
          </div>
          {expenses.length ? (
            <div className="space-y-1">
              {expenses.slice(0, 5).map((row) => (
                <div key={row.id} className="flex items-center justify-between gap-3 rounded-xl px-2 py-3 hover:bg-white/[.025]">
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: row.categories?.color ?? "#9aa" }} />
                    <div className="min-w-0">
                      <p className="truncate text-xs font-medium text-[#e4eae7]">{row.title}</p>
                      <p className="mt-1 truncate text-[10px] text-[#7d8985]">
                        {row.categories?.name ?? "Other"} · {dateLabel(row.transaction_date, { day: "numeric", month: "short" })}
                      </p>
                    </div>
                  </div>
                  <p className="shrink-0 text-xs font-semibold text-[#edf2ef]">{currency(row.amount_paise)}</p>
                </div>
              ))}
            </div>
          ) : (
            <EmptyState
              title="Your ledger starts here"
              description="Record your first expense to start seeing a clear picture of your spending."
              href="/expenses?new=1"
              actionLabel="Add an expense"
            />
          )}
        </div>
      </section>

      <section className="panel mt-4 p-4 sm:p-5">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <p className="eyebrow mb-1">Category performance</p>
            <h2 className="text-sm font-semibold">This month’s category details</h2>
          </div>
          <span className="hidden text-[10px] text-[#75817d] sm:block">
            Daily averages include zero-spend days across {daysSoFar} elapsed calendar days.
          </span>
        </div>
        {categoryData.length === 0 ? (
          <p className="py-6 text-center text-xs text-[#7d8985]">Your categories will appear here after setup.</p>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Category</th>
                  <th>Total</th>
                  <th>Daily avg.</th>
                  <th>Avg. expense</th>
                  <th>Largest</th>
                  <th>Count</th>
                  <th>Share</th>
                  <th>Budget</th>
                </tr>
              </thead>
              <tbody>
                {categoryData.map((item) => {
                  const budget = allBudgets.find((b) => b.category_id === item.id);
                  const usage = budget ? Math.min(100, (item.total / Number(budget.target_paise)) * 100) : null;
                  return (
                    <tr key={item.id}>
                      <td>
                        <span className="flex items-center gap-2">
                          <i className="h-2 w-2 rounded-full" style={{ background: item.color }} />
                          {item.name}
                        </span>
                      </td>
                      <td>{currency(item.total)}</td>
                      <td>{currency(item.averageDaily)}</td>
                      <td>{currency(item.averageTransaction)}</td>
                      <td>{currency(item.max)}</td>
                      <td>{item.count}</td>
                      <td>{item.share.toFixed(1)}%</td>
                      <td>
                        {usage === null ? (
                          <span className="text-[#717d79]">—</span>
                        ) : (
                          <span className={usage >= 100 ? "text-[#f0a098]" : "text-[#b9c6c0]"}>{usage.toFixed(0)}%</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-white/[.06] pt-4">
          <p className="text-xs text-[#84908c]">
            All categories · {expenses.length} expenses · {currency(total)} total
          </p>
          <Link href="/budgets" className="text-xs text-[#8ce3c2]">
            Manage budgets <ArrowRight size={13} className="inline" />
          </Link>
        </div>
      </section>

      <section className="mt-4 grid gap-4 sm:grid-cols-2">
        <Link href="/debts" className="panel flex items-center justify-between gap-4 p-4 transition hover:border-white/15">
          <div className="min-w-0">
            <p className="eyebrow mb-1">Money owed</p>
            <p className="truncate text-sm text-[#dce5e0]">
              Lent {currency(openLent)} <span className="mx-1 text-[#62706c]">·</span> Borrowed {currency(openBorrowed)}
            </p>
            <p className="mt-1 text-[10px] text-[#788580]">Tracked separately from everyday expenses</p>
          </div>
          <ArrowRight size={16} className="shrink-0 text-[#86dcb9]" />
        </Link>
        <Link href="/predictions" className="panel flex items-center justify-between gap-4 p-4 transition hover:border-white/15">
          <div className="min-w-0">
            <p className="eyebrow mb-1">Historical outlook</p>
            <p className="truncate text-sm text-[#dce5e0]">
              {forecast.next7 === null ? "Build a little history first" : `7-day estimate · ${currency(forecast.next7)}`}
            </p>
            <p className="mt-1 text-[10px] text-[#788580]">Only your recorded transactions are used</p>
          </div>
          <Sparkles size={17} className="shrink-0 text-[#86dcb9]" />
        </Link>
      </section>
    </>
  );
}

function greeting() {
  const hour = Number(new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Kolkata", hour: "2-digit", hourCycle: "h23" }).format(new Date()));
  return hour < 12 ? "morning" : hour < 17 ? "afternoon" : "evening";
}
