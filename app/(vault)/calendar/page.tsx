import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { MonthField } from "@/components/form-fields";
import { CategoryTag } from "@/components/metadata-badges";
import { EmptyState, Flash, PageHeading } from "@/components/ui";
import { requireAuth } from "@/lib/auth";
import { sumPaise } from "@/lib/calculations";
import { currency, dateLabel, monthRange, todayKolkata } from "@/lib/format";

type Params = Record<string, string | string[] | undefined>;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v ?? "");

function shiftMonth(month: string, delta: number) {
  const [y, m] = month.split("-").map(Number);
  const d = new Date(Date.UTC(y, m - 1 + delta, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
}

function dateFor(month: string, day: number) {
  return `${month}-${String(day).padStart(2, "0")}`;
}

export default async function CalendarPage({ searchParams }: { searchParams: Promise<Params> }) {
  const p = await searchParams;
  const { supabase, user } = await requireAuth();
  const today = todayKolkata();
  const chosen = /^\d{4}-\d{2}$/.test(one(p.month)) ? one(p.month) : today.slice(0, 7);
  const monthBounds = monthRange(`${chosen}-01`);
  const selected = one(p.date);

  const { data: rawRows } = await supabase
    .from("expenses")
    .select("id,title,amount_paise,transaction_date,transaction_time,categories(name,color)")
    .eq("user_id", user.id)
    .gte("transaction_date", monthBounds.start)
    .lte("transaction_date", monthBounds.end)
    .order("transaction_date")
    .order("transaction_time");

  const rows = (rawRows ?? []).map((row) => ({ ...row, categories: Array.isArray(row.categories) ? row.categories[0] ?? null : row.categories }));
  const totals = new Map<string, number>();
  rows.forEach((row) => totals.set(row.transaction_date, (totals.get(row.transaction_date) ?? 0) + Number(row.amount_paise)));

  const days = monthBounds.days;
  const weekday = new Date(`${monthBounds.start}T12:00:00Z`).getUTCDay();
  const cells: Array<{ day: number } | null> = Array.from({ length: weekday }, () => null);
  for (let day = 1; day <= days; day++) cells.push({ day });
  while (cells.length % 7) cells.push(null);

  const max = Math.max(0, ...totals.values());
  const monthTotal = sumPaise(rows);
  const chosenDate = /^\d{4}-\d{2}-\d{2}$/.test(selected) && selected.startsWith(chosen) ? selected : today.startsWith(chosen) ? today : "";
  const chosenRows = chosenDate ? rows.filter((row) => row.transaction_date === chosenDate) : [];
  const prev = shiftMonth(chosen, -1);
  const next = shiftMonth(chosen, 1);
  const monthTitle = dateLabel(monthBounds.start, { month: "long", year: "numeric" });

  return (
    <>
      <PageHeading
        eyebrow="Every day, accounted for"
        title="Spending calendar"
        description="See daily totals, including days when you spent nothing."
        action={
          <form method="get" className="flex gap-2">
            <MonthField name="month" className="w-auto" defaultValue={chosen} aria-label="Choose month" />
            <button className="btn">Go to month</button>
          </form>
        }
      />
      <Flash success={one(p.success)} error={one(p.error)} />

      <section className="panel p-3 sm:p-6">
        <div className="mb-4 flex items-center justify-between sm:mb-5">
          <Link href={`/calendar?month=${prev}`} aria-label="Previous month" className="btn !min-h-9 !px-3">
            <ChevronLeft size={16} />
          </Link>
          <div className="text-center">
            <p className="eyebrow">Calendar view</p>
            <h2 className="mt-1 text-base font-semibold sm:text-lg">{monthTitle}</h2>
            <p className="mt-1 text-[10px] text-[#78847f]">Month total · {currency(monthTotal)}</p>
          </div>
          <Link href={`/calendar?month=${next}`} aria-label="Next month" className="btn !min-h-9 !px-3">
            <ChevronRight size={16} />
          </Link>
        </div>

        <div className="grid grid-cols-7 gap-1 sm:gap-2">
          {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((day) => (
            <div key={day} className="pb-1.5 text-center text-[9px] font-semibold uppercase tracking-[.1em] text-[#71807a] sm:pb-2 sm:text-[10px]">
              {day}
            </div>
          ))}
          {cells.map((cell, index) => {
            if (!cell) return <div key={`empty-${index}`} className="min-h-[62px] sm:min-h-[96px]" />;
            const date = dateFor(chosen, cell.day);
            const value = totals.get(date) ?? 0;
            const isSelected = date === chosenDate;
            const todayMark = date === today;
            const strength = value > 0 ? 0.055 + (0.15 * Math.log1p(value)) / Math.log1p(Math.max(max, 1)) : 0;
            return (
              <Link
                href={`/calendar?month=${chosen}&date=${date}`}
                key={date}
                aria-label={`${dateLabel(date, { weekday: "long", day: "numeric", month: "long" })}: ${currency(value)}`}
                aria-current={isSelected ? "date" : undefined}
                className={`min-h-[62px] min-w-0 rounded-xl border p-1.5 transition sm:min-h-[96px] sm:p-3 ${
                  isSelected ? "border-[#81e3bf]/45 ring-1 ring-[#81e3bf]/15" : "border-white/[.055] hover:border-white/[.15]"
                } ${todayMark && !isSelected ? "border-[#80e6c1]/25" : ""}`}
                style={{ backgroundColor: value ? `rgba(92,205,160,${strength})` : `rgba(255,255,255,.012)` }}
              >
                <div className="flex items-center justify-between">
                  <span className={`text-[10px] sm:text-[11px] ${todayMark ? "font-bold text-[#92e8c8]" : "text-[#c3cdca]"}`}>{cell.day}</span>
                  {value > 0 && <i className="h-1.5 w-1.5 rounded-full bg-[#80e6c1]" />}
                </div>
                <p className={`mt-2.5 truncate text-[8.5px] sm:mt-4 sm:text-[11px] ${value ? "font-medium text-[#dff5e9]" : "text-[#64716c]"}`}>
                  {currency(value)}
                </p>
              </Link>
            );
          })}
        </div>

        <div className="mt-4 flex items-center justify-between text-[10px] text-[#73807b]">
          <span>Days without a marker have no recorded expenses.</span>
          <Link href={`/calendar?month=${today.slice(0, 7)}&date=${today}`} className="btn btn-xs">
            Today
          </Link>
        </div>
      </section>

      {chosenDate && (
        <section className="panel mt-4 p-4 sm:p-5">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="eyebrow mb-1">Selected date</p>
              <h2 className="text-sm font-semibold">{dateLabel(chosenDate, { weekday: "long", day: "numeric", month: "long", year: "numeric" })}</h2>
            </div>
            <Link href={`/expenses?from=${chosenDate}&to=${chosenDate}`} className="btn btn-xs">
              Open this day in expenses
            </Link>
          </div>
          {chosenRows.length ? (
            <div className="space-y-1">
              {chosenRows.map((row) => (
                <div key={row.id} className="flex items-center justify-between gap-3 border-t border-white/[.05] py-3">
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold text-[#e5ede8]">{row.title}</p>
                    <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                      <CategoryTag name={row.categories?.name ?? "Other"} color={row.categories?.color ?? "#80e6c1"} />
                      <span className="font-mono text-[10px] text-[#7a8984]">{row.transaction_time.slice(0, 5)}</span>
                    </div>
                  </div>
                  <span className="shrink-0 text-xs font-bold text-[#eef4f1] tabular-nums">{currency(row.amount_paise)}</span>
                </div>
              ))}
            </div>
          ) : (
            <EmptyState
              title="No spending recorded for this date"
              description="This is a zero-spending day in your ledger."
              href="/expenses?new=1"
              actionLabel="Add an expense"
            />
          )}
        </section>
      )}
      <p className="mt-4 text-center text-[10px] text-[#66726d]">Daily totals follow the Asia/Kolkata transaction date.</p>
    </>
  );
}
