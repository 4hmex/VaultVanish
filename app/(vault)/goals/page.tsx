import Link from "next/link";
import { CalendarClock, PiggyBank, Repeat2, Target } from "lucide-react";
import { cancelRecurring, deleteGoal, recordRecurringPayment } from "@/app/actions";
import { GoalEditor } from "@/components/goal-editor";
import { CategoryTag, DateTag, PaymentTag } from "@/components/metadata-badges";
import { RecurringEditor } from "@/components/recurring-editor";
import { ConfirmButton, EmptyState, Flash, PageHeading, StatCard } from "@/components/ui";
import { requireAuth } from "@/lib/auth";
import { addDays, currency, dateLabel, todayKolkata } from "@/lib/format";

type Params = Record<string, string | string[] | undefined>;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v ?? "");

type Goal = {
  id: string;
  name: string;
  target_paise: number | string;
  current_paise: number | string;
  target_date: string | null;
  description: string;
};
type Schedule = {
  id: string;
  title: string;
  category_id: string;
  amount_paise: number | string;
  frequency: string;
  next_due_on: string;
  end_date: string | null;
  payment_method: string;
  notes: string;
  auto_record: boolean;
  is_active: boolean;
  last_recorded_on: string | null;
  categories?: { name: string; color: string } | null;
};
type Update = { goal_id: string; current_paise: number | string; recorded_at: string };

export default async function GoalsPage({ searchParams }: { searchParams: Promise<Params> }) {
  const p = await searchParams;
  const tab = one(p.tab) === "recurring" ? "recurring" : "savings";
  const { supabase, user } = await requireAuth();

  const [goalsQuery, historyQuery, recurringQuery, categoryQuery] = await Promise.all([
    supabase.from("savings_goals").select("*").eq("user_id", user.id).order("target_date", { ascending: true, nullsFirst: false }),
    supabase.from("savings_goal_updates").select("goal_id,current_paise,recorded_at").eq("user_id", user.id).order("recorded_at"),
    supabase.from("recurring_expenses").select("*,categories(name,color)").eq("user_id", user.id).order("is_active", { ascending: false }).order("next_due_on"),
    supabase.from("categories").select("id,name").eq("user_id", user.id).eq("is_archived", false).order("name"),
    supabase.rpc("refresh_personal_notifications"),
  ]);

  const goals = (goalsQuery.data ?? []) as Goal[];
  const history = (historyQuery.data ?? []) as Update[];
  const schedules = (recurringQuery.data ?? []) as Schedule[];
  const categories = categoryQuery.data ?? [];
  const edit = one(p.edit);
  const editingGoal = goals.find((g) => g.id === edit);
  const editingSchedule = schedules.find((s) => s.id === edit);
  const today = todayKolkata();

  const saved = goals.reduce((s, g) => s + Number(g.current_paise), 0);
  const target = goals.reduce((s, g) => s + Number(g.target_paise), 0);
  const progress = target ? (saved / target) * 100 : 0;
  const activeSchedules = schedules.filter((s) => s.is_active);
  const upcoming = activeSchedules.filter((s) => s.next_due_on >= today).slice(0, 4);

  return (
    <>
      <PageHeading
        eyebrow="Plan for what matters"
        title={tab === "savings" ? "Savings goals" : "Recurring expenses"}
        description={
          tab === "savings"
            ? "Keep targets visible and savings progress separate from expenses."
            : "Keep regular payments in view and decide when each one is recorded."
        }
        action={
          tab === "savings" ? (
            <GoalEditor openOnMount={one(p.new) === "1"} />
          ) : (
            <RecurringEditor categories={categories} openOnMount={one(p.new) === "1"} />
          )
        }
      />
      <Flash success={one(p.success)} error={one(p.error) || goalsQuery.error?.message || recurringQuery.error?.message} />
      {editingGoal && <GoalEditor goal={editingGoal} openOnMount />}
      {editingSchedule && <RecurringEditor categories={categories} schedule={editingSchedule} openOnMount />}

      <div className="mb-4 flex gap-2 border-b border-white/[.08]">
        <Link
          href="/goals?tab=savings"
          className={`border-b-2 px-3 py-3 text-xs font-semibold transition ${
            tab === "savings" ? "border-[#7fe3bf] text-[#a1ebcf]" : "border-transparent text-[#78837f] hover:text-white"
          }`}
        >
          <Target size={13} className="mr-1.5 inline" />
          Savings goals
        </Link>
        <Link
          href="/goals?tab=recurring"
          className={`border-b-2 px-3 py-3 text-xs font-semibold transition ${
            tab === "recurring" ? "border-[#7fe3bf] text-[#a1ebcf]" : "border-transparent text-[#78837f] hover:text-white"
          }`}
        >
          <Repeat2 size={13} className="mr-1.5 inline" />
          Recurring expenses
        </Link>
      </div>

      {tab === "savings" ? (
        <>
          <section className="grid grid-cols-2 gap-3 xl:grid-cols-3">
            <StatCard
              label="Goals in progress"
              value={String(goals.length)}
              sub={`${goals.filter((g) => Number(g.current_paise) >= Number(g.target_paise)).length} complete`}
              icon={<Target size={15} />}
            />
            <StatCard label="Saved so far" value={currency(saved)} sub="Current amounts set in your goals" icon={<PiggyBank size={15} />} />
            <StatCard
              label="Combined targets"
              value={currency(target)}
              sub={target ? `${progress.toFixed(1)}% funded across all goals` : "Create your first target"}
            />
          </section>

          {!goals.length ? (
            <div className="mt-4">
              <EmptyState
                title="No savings goals yet"
                description="Create a target, enter what you have saved so far, and track how it moves over time."
                href="/goals?new=1"
                actionLabel="Create a savings goal"
              />
            </div>
          ) : (
            <section className="mt-4 grid gap-3 xl:grid-cols-2">
              {goals.map((goal) => {
                const current = Number(goal.current_paise);
                const goalTarget = Number(goal.target_paise);
                const remaining = Math.max(0, goalTarget - current);
                const percent = goalTarget ? Math.min(100, (current / goalTarget) * 100) : 0;
                const snapshots = history.filter((h) => h.goal_id === goal.id);
                const first = snapshots[0];
                const last = snapshots[snapshots.length - 1];
                let estimate: string | null = null;
                if (first && last && first !== last) {
                  const elapsed = Math.floor((new Date(last.recorded_at).getTime() - new Date(first.recorded_at).getTime()) / 86400000);
                  const growth = Number(last.current_paise) - Number(first.current_paise);
                  if (elapsed >= 7 && growth > 0 && remaining > 0) {
                    const eta = Math.ceil(remaining / (growth / elapsed));
                    estimate = addDays(today, eta);
                  }
                }
                const completed = remaining === 0;
                return (
                  <article key={goal.id} className="panel p-4 sm:p-5">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <div className="flex items-center gap-2.5">
                          <span className="flex h-8 w-8 items-center justify-center rounded-xl border border-[#80e6c1]/20 bg-[#80e6c1]/[.08] text-[#83dfbd]">
                            <Target size={15} />
                          </span>
                          <h2 className="text-sm font-bold text-[#e5ede8]">{goal.name}</h2>
                        </div>
                        {goal.description && <p className="mt-2 max-w-lg text-xs leading-5 text-[#89958f]">{goal.description}</p>}
                      </div>
                      <span
                        className={`rounded-full border px-2.5 py-1 text-[10px] font-semibold ${
                          completed ? "border-[#80e6c1]/25 bg-[#16342a] text-[#a2e9cb]" : "border-white/[.08] bg-white/[.03] text-[#9aa69f]"
                        }`}
                      >
                        {completed ? "Complete" : "In progress"}
                      </span>
                    </div>
                    <div className="mt-5 flex items-end justify-between gap-3">
                      <div>
                        <p className="text-[10px] font-medium text-[#7d8984]">Saved</p>
                        <p className="mt-1 text-xl font-bold tabular-nums">{currency(current)}</p>
                      </div>
                      <div className="text-right">
                        <p className="text-[10px] font-medium text-[#7d8984]">Target</p>
                        <p className="mt-1 text-sm font-semibold text-[#bdc8c1] tabular-nums">{currency(goalTarget)}</p>
                      </div>
                    </div>
                    <div className="mt-3 h-2 overflow-hidden rounded-full bg-[#252d31]">
                      <div className="h-full rounded-full bg-gradient-to-r from-[#58bc98] to-[#9ae9cb]" style={{ width: `${percent}%` }} />
                    </div>
                    <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-[11px] tabular-nums">
                      <span className="text-[#8c9892]">
                        {percent.toFixed(1)}% · {currency(remaining)} remaining
                      </span>
                      {goal.target_date && (
                        <DateTag prefix="Target" label={dateLabel(goal.target_date, { day: "numeric", month: "short", year: "numeric" })} />
                      )}
                    </div>
                    {estimate && (
                      <p className="mt-2 inline-flex items-center gap-1.5 text-[11px] text-[#8ce0be]">
                        <CalendarClock size={12} />
                        At your observed pace, around {dateLabel(estimate, { day: "numeric", month: "short", year: "numeric" })}
                      </p>
                    )}
                    <div className="mt-4 flex items-center justify-between border-t border-white/[.06] pt-3">
                      <p className="text-[10px] text-[#71807b]">Progress rate uses recorded balance updates.</p>
                      <div className="flex items-center gap-2">
                        <Link className="btn btn-xs" href={`/goals?edit=${goal.id}`}>
                          Edit
                        </Link>
                        <form action={deleteGoal}>
                          <input type="hidden" name="id" value={goal.id} />
                          <ConfirmButton
                            className="btn btn-danger btn-xs"
                            message={`Delete the savings goal “${goal.name}”?`}
                          >
                            Delete
                          </ConfirmButton>
                        </form>
                      </div>
                    </div>
                  </article>
                );
              })}
            </section>
          )}

          <section className="mt-4 rounded-xl border border-white/[.06] bg-[#101519]/55 p-4">
            <p className="text-xs font-semibold text-[#cbd5cf]">Goal progress estimates</p>
            <p className="mt-1.5 text-[11px] leading-5 text-[#7e8985]">
              An estimated completion date appears only after at least seven days between saved progress updates with a positive balance increase. It
              uses that observed pace and is an estimate, not a promise. Goal amounts do not change expense totals.
            </p>
          </section>
        </>
      ) : (
        <>
          <section className="grid grid-cols-2 gap-3 xl:grid-cols-3">
            <StatCard
              label="Active schedules"
              value={String(activeSchedules.length)}
              sub={`${activeSchedules.filter((s) => s.auto_record).length} allow automatic recording`}
              icon={<Repeat2 size={15} />}
            />
            <StatCard
              label="Next upcoming payment"
              value={upcoming[0] ? currency(upcoming[0].amount_paise) : "None scheduled"}
              sub={
                upcoming[0]
                  ? `${upcoming[0].title} · ${dateLabel(upcoming[0].next_due_on, { day: "numeric", month: "short" })}`
                  : "Add a schedule to see what’s next"
              }
            />
            <StatCard
              label="Needs confirmation"
              value={String(activeSchedules.filter((s) => !s.auto_record && s.next_due_on <= today).length)}
              sub="Due schedules you will record manually"
            />
          </section>

          {!schedules.length ? (
            <div className="mt-4">
              <EmptyState
                title="No recurring payments scheduled"
                description="Add regular bills and subscriptions. VaultVanish will show what’s due without creating expenses until you confirm a payment or enable automatic recording."
                href="/goals?tab=recurring&new=1"
                actionLabel="Add a schedule"
              />
            </div>
          ) : (
            <section className="mt-4 space-y-3">
              {schedules.map((schedule) => {
                const pastDue = schedule.next_due_on < today;
                const dueToday = schedule.next_due_on === today;
                const catName = schedule.categories?.name ?? categories.find((c) => c.id === schedule.category_id)?.name ?? "Other";
                const catColor = schedule.categories?.color ?? "#7be1bc";
                return (
                  <article key={schedule.id} className={`panel p-4 sm:p-5 ${!schedule.is_active ? "opacity-60" : ""}`}>
                    <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <h2 className="text-sm font-bold text-[#e5ede8]">{schedule.title}</h2>
                          <span
                            className={`rounded-full border px-2.5 py-0.5 text-[10px] font-semibold ${
                              !schedule.is_active
                                ? "border-white/[.08] text-[#7a8580]"
                                : pastDue
                                  ? "border-[#ed968e]/25 bg-[#3b1d1b] text-[#efa79f]"
                                  : dueToday
                                    ? "border-[#e9c275]/25 bg-[#3d341d] text-[#e9d18f]"
                                    : "border-white/[.08] text-[#9ca7a1]"
                            }`}
                          >
                            {!schedule.is_active ? "Cancelled" : pastDue ? "Past due" : dueToday ? "Due today" : "Upcoming"}
                          </span>
                        </div>
                        <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                          <CategoryTag name={`${catName} · ${schedule.frequency}`} color={catColor} />
                          <DateTag
                            prefix="Next"
                            tone={pastDue ? "danger" : dueToday ? "accent" : "neutral"}
                            label={dateLabel(schedule.next_due_on, { day: "numeric", month: "short", year: "numeric" })}
                          />
                          <PaymentTag method={schedule.payment_method} />
                        </div>
                        {schedule.notes && <p className="mt-2 text-xs text-[#89958e]">{schedule.notes}</p>}
                        <p className="mt-2 text-[11px] text-[#77837d]">
                          {schedule.auto_record ? "Automatic recording enabled" : "Manual confirmation required"}
                          {schedule.last_recorded_on ? ` · Last recorded ${dateLabel(schedule.last_recorded_on, { day: "numeric", month: "short" })}` : ""}
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="mr-1 text-lg font-bold tabular-nums">{currency(schedule.amount_paise)}</p>
                        <Link href={`/goals?tab=recurring&edit=${schedule.id}`} className="btn btn-xs">
                          Edit
                        </Link>
                        {schedule.is_active && (
                          <>
                            <form hidden={schedule.next_due_on > today} action={recordRecurringPayment}>
                              <input type="hidden" name="id" value={schedule.id} />
                              <ConfirmButton
                                className="btn btn-primary btn-sm"
                                message={`Record ${schedule.title} as paid today? This adds an expense dated today and advances the schedule.`}
                              >
                                Record payment
                              </ConfirmButton>
                            </form>
                            <form action={cancelRecurring}>
                              <input type="hidden" name="id" value={schedule.id} />
                              <ConfirmButton
                                className="btn btn-danger btn-xs"
                                message={`Cancel the recurring schedule “${schedule.title}”?`}
                              >
                                Cancel schedule
                              </ConfirmButton>
                            </form>
                          </>
                        )}
                      </div>
                    </div>
                  </article>
                );
              })}
            </section>
          )}

          <section className="mt-4 rounded-xl border border-white/[.06] bg-[#101519]/55 p-4">
            <p className="text-xs font-semibold text-[#cbd5cf]">No payment is recorded until you decide.</p>
            <p className="mt-1.5 text-[11px] leading-5 text-[#7e8985]">
              Use “Record payment” after confirming a payment. That creates one real expense dated today and advances the schedule. For opted-in
              schedules, configure the protected Vercel cron route described in the README.
            </p>
          </section>
        </>
      )}
    </>
  );
}
