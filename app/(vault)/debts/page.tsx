import Link from "next/link";
import { ArrowDownRight, ArrowLeftRight, ArrowUpRight, CalendarDays, CheckCircle2 } from "lucide-react";
import { deleteDebt, deleteRepayment, saveRepayment } from "@/app/actions";
import { DebtEditor } from "@/components/debt-editor";
import { ConfirmButton, EmptyState, Flash, PageHeading, StatCard } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { currency, dateLabel, todayKolkata } from "@/lib/format";

type Params = Record<string, string | string[] | undefined>;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v ?? "");

type Debt = {
  id: string;
  direction: "lent" | "borrowed";
  person_name: string;
  principal_paise: string | number;
  transaction_date: string;
  expected_repayment_date: string | null;
  notes: string;
  status: string;
};
type Repayment = {
  id: string;
  debt_id: string;
  amount_paise: string | number;
  repayment_date: string;
  notes: string;
};

function validDate(v: string) {
  return /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : "";
}

export default async function DebtsPage({ searchParams }: { searchParams: Promise<Params> }) {
  const p = await searchParams;
  const { supabase, user } = await requireUser();
  const direction = one(p.direction) === "borrowed" ? "borrowed" : "lent";
  const q = one(p.q).trim().slice(0, 100);
  const from = validDate(one(p.from));
  const to = validDate(one(p.to));

  const [debtQuery, paymentQuery] = await Promise.all([
    supabase.from("debts").select("*").eq("user_id", user.id).order("transaction_date", { ascending: false }),
    supabase.from("debt_repayments").select("*").eq("user_id", user.id).order("repayment_date", { ascending: false }),
  ]);

  const allDebts = (debtQuery.data ?? []) as Debt[];
  const repayments = (paymentQuery.data ?? []) as Repayment[];
  const paid = new Map<string, number>();
  repayments.forEach((r) => paid.set(r.debt_id, (paid.get(r.debt_id) ?? 0) + Number(r.amount_paise)));

  const outstanding = (d: Debt) => Math.max(0, Number(d.principal_paise) - (paid.get(d.id) ?? 0));
  const lent = allDebts.filter((d) => d.direction === "lent");
  const borrowed = allDebts.filter((d) => d.direction === "borrowed");
  const lentOutstanding = lent.reduce((s, d) => s + outstanding(d), 0);
  const borrowedOutstanding = borrowed.reduce((s, d) => s + outstanding(d), 0);
  const received = repayments.filter((r) => lent.some((d) => d.id === r.debt_id)).reduce((s, r) => s + Number(r.amount_paise), 0);
  const made = repayments.filter((r) => borrowed.some((d) => d.id === r.debt_id)).reduce((s, r) => s + Number(r.amount_paise), 0);

  const rows = allDebts.filter(
    (d) =>
      d.direction === direction &&
      (!q || d.person_name.toLowerCase().includes(q.toLowerCase())) &&
      (!from || d.transaction_date >= from) &&
      (!to || d.transaction_date <= to),
  );
  const edit = one(p.edit);
  const editing = allDebts.find((d) => d.id === edit);
  const base = new URLSearchParams();
  if (q) base.set("q", q);
  if (from) base.set("from", from);
  if (to) base.set("to", to);
  const filterQuery = base.toString();
  const returnTo = `/debts?direction=${direction}${filterQuery ? `&${filterQuery}` : ""}`;
  const today = todayKolkata();

  return (
    <>
      <PageHeading
        eyebrow="A separate ledger"
        title="Money owed"
        description="Track money lent and borrowed independently from everyday spending."
        action={<DebtEditor direction={direction} openOnMount={one(p.new) === "1"} />}
      />
      <Flash success={one(p.success)} error={one(p.error) || debtQuery.error?.message || paymentQuery.error?.message} />
      {editing && <DebtEditor debt={editing} openOnMount />}

      <section className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <StatCard label="Lent · outstanding" value={currency(lentOutstanding)} sub={`${lent.length} recorded`} icon={<ArrowUpRight size={15} />} />
        <StatCard
          label="Borrowed · outstanding"
          value={currency(borrowedOutstanding)}
          sub={`${borrowed.length} recorded`}
          icon={<ArrowDownRight size={15} />}
        />
        <StatCard label="Repayments received" value={currency(received)} sub="Against money lent" />
        <StatCard label="Repayments made" value={currency(made)} sub="Against money borrowed" />
      </section>

      <section className="mt-4 rounded-xl border border-[#80e6c1]/10 bg-[#10201b]/65 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="eyebrow mb-1">Net outstanding debt position</p>
            <p className="text-xl font-semibold">{currency(lentOutstanding - borrowedOutstanding)}</p>
            <p className="mt-1 text-[10px] text-[#7f8c86]">Money still owed to you minus money you still owe.</p>
          </div>
          <ArrowLeftRight size={19} className="text-[#84dcb9]" />
        </div>
      </section>

      <div className="mt-5 flex gap-2 border-b border-white/[.07]">
        <Link
          href={`/debts?direction=lent${filterQuery ? `&${filterQuery}` : ""}`}
          className={`border-b-2 px-3 py-3 text-xs font-medium ${
            direction === "lent" ? "border-[#7fe3bf] text-[#a1ebcf]" : "border-transparent text-[#78837f]"
          }`}
        >
          Money lent
        </Link>
        <Link
          href={`/debts?direction=borrowed${filterQuery ? `&${filterQuery}` : ""}`}
          className={`border-b-2 px-3 py-3 text-xs font-medium ${
            direction === "borrowed" ? "border-[#7fe3bf] text-[#a1ebcf]" : "border-transparent text-[#78837f]"
          }`}
        >
          Money borrowed
        </Link>
      </div>

      <form method="get" className="my-4 grid gap-2 sm:grid-cols-[1fr_170px_170px_auto]">
        <input type="hidden" name="direction" value={direction} />
        <input className="field" name="q" placeholder="Search by person" defaultValue={q} />
        <input className="field" name="from" type="date" aria-label="From date" defaultValue={from} />
        <input className="field" name="to" type="date" aria-label="To date" defaultValue={to} />
        <button className="btn btn-primary">
          <CalendarDays size={14} />
          Filter records
        </button>
      </form>

      {!rows.length ? (
        <EmptyState
          title={q || from || to ? "No records match these filters" : `No money ${direction} recorded`}
          description={
            direction === "lent"
              ? "Record money you have given to another person and keep repayments here."
              : "Record money you have received from another person and track what remains."
          }
          href={`/debts?direction=${direction}&new=1`}
          actionLabel={direction === "lent" ? "Record money lent" : "Record money borrowed"}
        />
      ) : (
        <div className="space-y-3">
          {rows.map((debt) => {
            const remaining = outstanding(debt);
            const paidForDebt = repayments.filter((r) => r.debt_id === debt.id);
            const overdue = remaining > 0 && Boolean(debt.expected_repayment_date) && debt.expected_repayment_date! < today;

            return (
              <article key={debt.id} className="panel p-4 sm:p-5">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-sm font-semibold text-[#e8efea]">{debt.person_name}</h2>
                      <span
                        className={`rounded-full border px-2 py-0.5 text-[9px] ${
                          remaining === 0
                            ? "border-[#80e6c1]/20 bg-[#16342a] text-[#a3e8ca]"
                            : overdue
                              ? "border-[#ee948c]/25 bg-[#3b1e1c] text-[#f1a59d]"
                              : "border-white/[.08] bg-white/[.03] text-[#9ba6a1]"
                        }`}
                      >
                        {remaining === 0 ? "Settled" : overdue ? "Overdue" : "Open"}
                      </span>
                    </div>
                    <p className="mt-1.5 text-[10px] text-[#7c8883]">
                      {direction === "lent" ? "Lent" : "Borrowed"} {dateLabel(debt.transaction_date, { day: "numeric", month: "short", year: "numeric" })}
                      {debt.expected_repayment_date
                        ? ` · Due ${dateLabel(debt.expected_repayment_date, { day: "numeric", month: "short", year: "numeric" })}`
                        : " · No due date set"}
                    </p>
                    {debt.notes && <p className="mt-2 max-w-2xl text-xs leading-5 text-[#9ca8a2]">{debt.notes}</p>}
                  </div>

                  <div className="grid grid-cols-3 gap-2 sm:min-w-[360px] sm:gap-3">
                    <Value label="Principal" value={Number(debt.principal_paise)} />
                    <Value label={direction === "lent" ? "Received" : "Paid"} value={paid.get(debt.id) ?? 0} />
                    <Value label="Remaining" value={remaining} highlight />
                  </div>
                </div>

                <div className="mt-4 border-t border-white/[.06] pt-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-3">
                      <Link href={`${returnTo}&edit=${debt.id}`} className="text-[11px] text-[#88e2c0] hover:underline">
                        Edit details
                      </Link>
                      {remaining > 0 && (
                        <form action={saveRepayment}>
                          <input type="hidden" name="debt_id" value={debt.id} />
                          <input type="hidden" name="amount" value={(remaining / 100).toFixed(2)} />
                          <input type="hidden" name="repayment_date" value={today} />
                          <input type="hidden" name="notes" value="Full settlement" />
                          <input type="hidden" name="return_to" value={returnTo} />
                          <ConfirmButton
                            className="inline-flex items-center gap-1 text-[11px] text-[#a5edd1] hover:underline"
                            message={`Mark ${debt.person_name}’s remaining balance of ${currency(remaining)} as settled today?`}
                          >
                            <CheckCircle2 size={12} />
                            Settle full balance
                          </ConfirmButton>
                        </form>
                      )}
                      <form action={deleteDebt}>
                        <input type="hidden" name="id" value={debt.id} />
                        <input type="hidden" name="return_to" value={returnTo} />
                        <ConfirmButton
                          className="text-[11px] text-[#e99a93] hover:underline"
                          message={`Delete the debt record for ${debt.person_name}? Its repayment history will also be deleted.`}
                        >
                          Delete
                        </ConfirmButton>
                      </form>
                    </div>
                  </div>

                  <details className="mt-3">
                    <summary className="cursor-pointer list-none text-[11px] text-[#89dec0]">
                      Repayments ({paidForDebt.length}) <span>⌄</span>
                    </summary>
                    <div className="mt-3 grid gap-3 lg:grid-cols-2">
                      <div className="rounded-xl border border-white/[.06] bg-black/10 p-3">
                        <p className="mb-2 text-[10px] font-semibold uppercase tracking-wider text-[#87938e]">Repayment history</p>
                        {paidForDebt.length ? (
                          <div className="divide-y divide-white/[.05]">
                            {paidForDebt.map((r) => (
                              <div key={r.id} className="py-2.5">
                                <div className="flex items-center justify-between gap-2">
                                  <div className="min-w-0">
                                    <p className="text-xs font-medium text-[#dce5df]">{currency(r.amount_paise)}</p>
                                    <p className="mt-0.5 text-[10px] text-[#74817b]">
                                      {dateLabel(r.repayment_date, { day: "numeric", month: "short", year: "numeric" })}
                                      {r.notes ? ` · ${r.notes}` : ""}
                                    </p>
                                  </div>
                                  <form action={deleteRepayment}>
                                    <input type="hidden" name="id" value={r.id} />
                                    <input type="hidden" name="return_to" value={returnTo} />
                                    <ConfirmButton
                                      className="text-[10px] text-[#e89c94] hover:underline"
                                      message="Delete this repayment record? The outstanding balance will be recalculated."
                                    >
                                      Delete
                                    </ConfirmButton>
                                  </form>
                                </div>
                                <details className="mt-1.5">
                                  <summary className="cursor-pointer text-[10px] text-[#89dec0]">Edit repayment</summary>
                                  <form action={saveRepayment} className="mt-2 grid gap-2 rounded-lg border border-white/[.08] bg-[#0c1114] p-2.5">
                                    <input type="hidden" name="id" value={r.id} />
                                    <input type="hidden" name="debt_id" value={debt.id} />
                                    <input type="hidden" name="return_to" value={returnTo} />
                                    <div className="grid gap-2 sm:grid-cols-2">
                                      <input
                                        className="field !min-h-9 !text-xs"
                                        type="number"
                                        name="amount"
                                        min="0.01"
                                        step="0.01"
                                        defaultValue={Number(r.amount_paise) / 100}
                                        required
                                      />
                                      <input className="field !min-h-9 !text-xs" type="date" name="repayment_date" defaultValue={r.repayment_date} required />
                                    </div>
                                    <input className="field !min-h-9 !text-xs" name="notes" placeholder="Notes" defaultValue={r.notes} />
                                    <button className="btn btn-primary !min-h-9">Save update</button>
                                  </form>
                                </details>
                              </div>
                            ))}
                          </div>
                        ) : (
                          <p className="py-3 text-[10px] text-[#74817b]">No repayments recorded yet.</p>
                        )}
                      </div>

                      {remaining > 0 && (
                        <form action={saveRepayment} className="rounded-xl border border-white/[.06] bg-black/10 p-3">
                          <input type="hidden" name="debt_id" value={debt.id} />
                          <input type="hidden" name="return_to" value={returnTo} />
                          <p className="mb-2 text-[10px] font-semibold uppercase tracking-wider text-[#87938e]">Add repayment</p>
                          <div className="grid gap-2 sm:grid-cols-2">
                            <label>
                              <span className="label">Amount · up to {currency(remaining)}</span>
                              <input
                                className="field !min-h-9"
                                type="number"
                                name="amount"
                                min="0.01"
                                max={remaining / 100}
                                step="0.01"
                                inputMode="decimal"
                                required
                              />
                            </label>
                            <label>
                              <span className="label">Date</span>
                              <input className="field !min-h-9" type="date" name="repayment_date" defaultValue={today} required />
                            </label>
                          </div>
                          <label className="mt-2 block">
                            <span className="label">Notes</span>
                            <input className="field !min-h-9" name="notes" maxLength={1000} />
                          </label>
                          <button className="btn btn-primary mt-3 !min-h-9 w-full">
                            {direction === "lent" ? "Record amount received" : "Record amount paid"}
                          </button>
                        </form>
                      )}
                    </div>
                  </details>
                </div>
              </article>
            );
          })}
        </div>
      )}

      <section className="mt-4 rounded-xl border border-white/[.06] bg-[#101519]/55 p-4">
        <p className="text-xs font-medium text-[#cbd5cf]">Debt calculations</p>
        <p className="mt-1.5 text-[11px] leading-5 text-[#7e8985]">
          Outstanding balance is principal minus repayment history. Money lent, money borrowed, and repayments are kept out of ordinary expense
          and spending analytics totals. Net position equals lent outstanding less borrowed outstanding.
        </p>
      </section>
    </>
  );
}

function Value({ label, value, highlight = false }: { label: string; value: number; highlight?: boolean }) {
  return (
    <div className="min-w-0 rounded-xl border border-white/[.055] bg-black/10 p-2 sm:p-2.5">
      <p className="truncate text-[9px] text-[#73807a]">{label}</p>
      <p className={`mt-1 truncate text-[11px] font-semibold sm:text-xs ${highlight ? "text-[#9ce8ca]" : "text-[#dce5df]"}`}>{currency(value)}</p>
    </div>
  );
}
