import Link from "next/link";
import { AlertTriangle, CalendarRange, CircleDollarSign, Pencil } from "lucide-react";
import { deleteBudget } from "@/app/actions";
import { BudgetEditor } from "@/components/budget-editor";
import { BudgetCompareChart } from "@/components/charts";
import { CategoryTag, DateTag } from "@/components/metadata-badges";
import { ConfirmButton, EmptyState, Flash, PageHeading, StatCard } from "@/components/ui";
import { requireAuth } from "@/lib/auth";
import { amount, type ExpenseRow } from "@/lib/calculations";
import { currency, dateLabel, todayKolkata } from "@/lib/format";

type Params = Record<string, string | string[] | undefined>;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v ?? "");

type Budget = {
  id: string;
  category_id: string | null;
  label: string;
  period: string;
  start_date: string;
  end_date: string;
  target_paise: string | number;
  categories?: { name: string; color: string } | null;
};

export default async function BudgetsPage({ searchParams }: { searchParams: Promise<Params> }) {
  const p = await searchParams;
  const { supabase, user } = await requireAuth();
  const today = todayKolkata();
  const defaultCategoryId = one(p.category);

  const [budgetQuery, categoryQuery, expenseQuery, notificationQuery] = await Promise.all([
    supabase.from("budgets").select("*,categories(name,color)").eq("user_id", user.id).order("start_date", { ascending: false }),
    supabase.from("categories").select("id,name,color").eq("user_id", user.id).eq("is_archived", false).order("name"),
    supabase.from("expenses").select("id,user_id,category_id,amount_paise,transaction_date").eq("user_id", user.id).order("transaction_date"),
    supabase
      .from("notifications")
      .select("id,title,body,created_at,read_at,related_id")
      .eq("user_id", user.id)
      .eq("kind", "budget_alert")
      .order("created_at", { ascending: false })
      .limit(12),
  ]);

  const budgets = (budgetQuery.data ?? []) as Budget[];
  const categories = categoryQuery.data ?? [];
  const expenses = (expenseQuery.data ?? []) as unknown as ExpenseRow[];
  const editId = one(p.edit);
  const editing = budgets.find((b) => b.id === editId);

  const actual = (b: Budget) =>
    expenses
      .filter((e) => e.transaction_date >= b.start_date && e.transaction_date <= b.end_date && (!b.category_id || e.category_id === b.category_id))
      .reduce((s, e) => s + amount(e.amount_paise), 0);

  const active = budgets.filter((b) => b.start_date <= today && b.end_date >= today);
  const monthly = active.filter((b) => b.period === "monthly");
  const monthlyOverall = monthly.find((b) => !b.category_id);
  const monthlyByCategory = monthly.filter((b) => b.category_id);
  const totalTarget = monthlyOverall
    ? Number(monthlyOverall.target_paise)
    : monthlyByCategory.reduce((s, b) => s + Number(b.target_paise), 0);
  const totalActual = monthlyOverall ? actual(monthlyOverall) : monthlyByCategory.reduce((s, b) => s + actual(b), 0);
  const over = active.filter((b) => actual(b) > Number(b.target_paise)).length;

  const grouped = new Map<string, { label: string; budget: number; actual: number; start_date: string }>();
  for (const b of budgets) {
    const scope = b.category_id ?? "overall";
    const key = `${scope}:${b.period}`;
    const old = grouped.get(key);
    if (!old || b.start_date > old.start_date) {
      grouped.set(key, {
        label: b.categories?.name ?? (b.category_id ? categories.find((c) => c.id === b.category_id)?.name : "Overall") ?? "Overall",
        budget: Number(b.target_paise),
        actual: actual(b),
        start_date: b.start_date,
      });
    }
  }
  const comparison = [...grouped.values()].map(({ label, budget, actual }) => ({ label, budget, actual }));

  return (
    <>
      <PageHeading
        eyebrow="Set a pace that feels right"
        title="Budgets"
        description="Track daily, weekly, monthly, and category-specific spending limits."
        action={<BudgetEditor categories={categories} openOnMount={one(p.new) === "1"} defaultCategoryId={defaultCategoryId} />}
      />
      <Flash success={one(p.success)} error={one(p.error) || budgetQuery.error?.message || expenseQuery.error?.message} />
      {editing && <BudgetEditor categories={categories} budget={editing} openOnMount />}

      <section className="grid grid-cols-2 gap-3 xl:grid-cols-3">
        <StatCard
          label="Active monthly target"
          value={totalTarget ? currency(totalTarget) : "Not set"}
          sub={`${active.length} budget${active.length === 1 ? "" : "s"} active today`}
          icon={<CircleDollarSign size={15} />}
        />
        <StatCard
          label="Spent against monthly targets"
          value={currency(totalActual)}
          sub={monthly.length ? "Overall, or category totals if no overall target" : "No active monthly budget"}
        />
        <StatCard
          label="Budgets over target"
          value={String(over)}
          sub={over ? "Review categories above their limit" : "No active budgets over target"}
          icon={<AlertTriangle size={15} />}
        />
      </section>

      <section className="panel mt-4 p-4 sm:p-5">
        <div className="mb-4">
          <p className="eyebrow mb-1">Historical comparison</p>
          <h2 className="text-sm font-semibold">Latest budget by scope</h2>
          <p className="mt-1 text-[11px] text-[#76827e]">
            Actual totals are recalculated from expenses within each budget’s saved date range.
          </p>
        </div>
        {comparison.length ? (
          <BudgetCompareChart data={comparison} />
        ) : (
          <p className="py-14 text-center text-xs text-[#77837e]">Create budgets to compare targets with actual spending.</p>
        )}
      </section>

      <section className="mt-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="eyebrow mb-1">Your limits</p>
            <h2 className="text-sm font-semibold">Budgets and usage</h2>
          </div>
          <Link className="btn btn-xs" href="/settings#notifications">
            Manage alerts
          </Link>
        </div>

        {!budgets.length ? (
          <EmptyState
            title="No budgets set yet"
            description="Create an overall or category budget and VaultVanish will compare it with expenses in the selected period."
            href="/budgets?new=1"
            actionLabel="Create your first budget"
          />
        ) : (
          <div className="grid gap-3 xl:grid-cols-2">
            {budgets.map((b) => {
              const spend = actual(b);
              const target = Number(b.target_paise);
              const percent = target ? (spend / target) * 100 : 0;
              const remaining = target - spend;
              const state = percent >= 100 ? "Over budget" : percent >= 90 ? "90% used" : percent >= 75 ? "75% used" : "On track";
              const color = percent >= 100 ? "#ee9088" : percent >= 90 ? "#e8bc73" : percent >= 75 ? "#cbcb7c" : "#7be1bc";
              const catName = b.categories?.name ?? (b.category_id ? categories.find((c) => c.id === b.category_id)?.name : "All spending") ?? "All spending";
              const catColor = b.categories?.color ?? "#7be1bc";
              return (
                <article key={b.id} className="panel p-4 sm:p-5">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h3 className="text-sm font-bold text-[#e7eeea]">{b.label}</h3>
                      <div className="mt-2 flex flex-wrap items-center gap-1.5">
                        <CategoryTag name={`${catName} · ${b.period}`} color={catColor} />
                        <DateTag
                          label={`${dateLabel(b.start_date, { day: "numeric", month: "short" })} – ${dateLabel(b.end_date, { day: "numeric", month: "short", year: "numeric" })}`}
                        />
                      </div>
                    </div>
                    <span className="shrink-0 rounded-full border px-2.5 py-1 text-[10px] font-semibold" style={{ borderColor: `${color}40`, color, background: `${color}12` }}>
                      {state}
                    </span>
                  </div>
                  <div className="mt-5 flex items-end justify-between gap-3">
                    <div>
                      <p className="text-[10px] font-medium text-[#7b8783]">Actual spending</p>
                      <p className="mt-1 text-lg font-bold tabular-nums">{currency(spend)}</p>
                    </div>
                    <div className="text-right">
                      <p className="text-[10px] font-medium text-[#7b8783]">Target</p>
                      <p className="mt-1 text-sm font-semibold text-[#bdc8c2] tabular-nums">{currency(target)}</p>
                    </div>
                  </div>
                  <div className="mt-3 h-2 overflow-hidden rounded-full bg-[#252d31]">
                    <div className="h-full rounded-full transition-all" style={{ width: `${Math.min(100, percent)}%`, background: color }} />
                  </div>
                  <div className="mt-2 flex justify-between gap-3 text-[11px] tabular-nums">
                    <span className={remaining < 0 ? "text-[#eda39a]" : "text-[#8b9691]"}>
                      {currency(Math.abs(remaining))} {remaining < 0 ? "over" : "remaining"}
                    </span>
                    <span className="text-[#84908a]">{percent.toFixed(1)}% used</span>
                  </div>
                  <div className="mt-4 flex items-center justify-between border-t border-white/[.06] pt-3">
                    <p className="text-[10px] text-[#71807b]">Alerts at 75%, 90%, and 100% usage</p>
                    <div className="flex items-center gap-2">
                      <Link href={`/budgets?edit=${b.id}`} className="btn btn-xs">
                        <Pencil size={11} />
                        Edit
                      </Link>
                      <form action={deleteBudget}>
                        <input type="hidden" name="id" value={b.id} />
                        <ConfirmButton className="btn btn-danger btn-xs" message={`Delete the ${b.label} budget?`}>
                          Delete
                        </ConfirmButton>
                      </form>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      <section className="panel mt-4 p-4">
        <div className="flex items-start gap-3">
          <CalendarRange size={16} className="mt-0.5 shrink-0 text-[#83dbb9]" />
          <div>
            <p className="text-xs font-semibold text-[#ced8d2]">Budget alerts</p>
            <p className="mt-1 text-[11px] leading-5 text-[#7c8982]">
              A personal notification is recorded when a transaction brings a budget to 75%, 90%, or 100% of its target. You can review unread and past
              alerts in profile settings.
            </p>
          </div>
        </div>
        {(notificationQuery.data ?? []).length > 0 && (
          <div className="mt-3 space-y-2 border-t border-white/[.06] pt-3">
            {notificationQuery.data?.slice(0, 4).map((n) => (
              <div key={n.id} className="flex justify-between gap-2 text-[11px]">
                <span className="text-[#aeb9b2]">
                  {n.title} · {n.body}
                </span>
                <span className="shrink-0 text-[#71807b]">{dateLabel(n.created_at, { day: "numeric", month: "short" })}</span>
              </div>
            ))}
            <Link href="/settings#notifications" className="btn btn-xs inline-flex">
              View all notifications
            </Link>
          </div>
        )}
      </section>
    </>
  );
}
