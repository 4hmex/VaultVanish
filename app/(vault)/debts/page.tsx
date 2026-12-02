import Link from "next/link";
import { ArrowDownRight, ArrowLeftRight, ArrowUpRight, CalendarDays, CheckCircle2 } from "lucide-react";
import { deleteDebt, deleteRepayment, saveRepayment } from "@/app/actions";
import { DebtEditor } from "@/components/debt-editor";
import { DateField, MoneyInput, SubmitButton } from "@/components/form-fields";
import { DateTag } from "@/components/metadata-badges";
import { ConfirmButton, EmptyState, Flash, PageHeading, StatCard } from "@/components/ui";
import { requireAuth } from "@/lib/auth";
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
  const { supabase, user } = await requireAuth();
  const direction = one(p.direction) === "borrowed" ? "borrowed" : "lent";
  const q = one(p.q).trim().slice(0, 100);
  const from = validDate(one(p.from));
  const to = validDate(one(p.to));

  const [debtQuery, paymentQuery] = await Promise.all([
    supabase.from("debts").select("id,direction,person_name,principal_paise,transaction_date,expected_repayment_date,notes,status").eq("user_id", user.id).order("transaction_date", { ascending: false }),
    supabase.from("debt_repayments").select("id,debt_id,amount_paise,repayment_date,notes").eq("user_id", user.id).order("repayment_date", { ascending: false }),
  ]);

  const allDebts = (debtQuery.data ?? []) as Debt[];
  const repayments = (paymentQuery.data ?? []) as Repayment[];
  const paid = new Map<string, number>();
  const repaymentsByDebt = new Map<string, Repayment[]>();
  repayments.forEach((r) => {
    paid.set(r.debt_id, (paid.get(r.debt_id) ?? 0) + Number(r.amount_paise));
    const history = repaymentsByDebt.get(r.debt_id);
    if (history) history.push(r);
    else repaymentsByDebt.set(r.debt_id, [r]);
  });

  const outstanding = (d: Debt) => Math.max(0, Number(d.principal_paise) - (paid.get(d.id) ?? 0));
  const lent = allDebts.filter((d) => d.direction === "lent");
  const borrowed = allDebts.filter((d) => d.direction === "borrowed");
  const lentOutstanding = lent.reduce((s, d) => s + outstanding(d), 0);
  const borrowedOutstanding = borrowed.reduce((s, d) => s + outstanding(d), 0);
  const lentIds = new Set(lent.map((d) => d.id));
  const borrowedIds = new Set(borrowed.map((d) => d.id));
  let received = 0;
  let made = 0;
  repayments.forEach((r) => {
    if (lentIds.has(r.debt_id)) received += Number(r.amount_paise);
    if (borrowedIds.has(r.debt_id)) made += Number(r.amount_paise);
  });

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
      {(debtQuery.error || paymentQuery.error) && (
        <div role="alert" className="panel mb-4 border-[#f2958d]/25 p-4 text-sm text-[#f5aaa2]">
          Some debt records could not be loaded. Refresh the page to try again.
        </div>
      )}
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

      <section className="mt-4 rounded-2xl border border-[#80e6c1]/15 bg-[#0f211c]/70 p-4 shadow-[inset_0_1px_0_rgba(255,255,255,.04)]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="eyebrow mb-1">Net outstanding debt position</p>
            <p className="text-xl font-bold tracking-tight tabular-nums">{currency(lentOutstanding - borrowedOutstanding)}</p>
            <p className="mt-1 text-[11px] text-[#7f8c86]">Money still owed to you minus money you still owe.</p>
          </div>
          <ArrowLeftRight size={19} className="text-[#84dcb9]" />
        </div>
      </section>

      <div className="mt-5 flex gap-2 border-b border-white/[.08]">
        <Link
          href={`/debts?direction=lent${filterQuery ? `&${filterQuery}` : ""}`}
          prefetch={direction !== "lent"}
          className={`border-b-2 px-3 py-3 text-xs font-semibold transition ${
            direction === "lent" ? "border-[#7fe3bf] text-[#a1ebcf]" : "border-transparent text-[#78837f] hover:text-white"
          }`}
        >
          Money lent
        </Link>
        <Link
          href={`/debts?direction=borrowed${filterQuery ? `&${filterQuery}` : ""}`}
          prefetch={direction !== "borrowed"}
          className={`border-b-2 px-3 py-3 text-xs font-semibold transition ${
            direction === "borrowed" ? "border-[#7fe3bf] text-[#a1ebcf]" : "border-transparent text-[#78837f] hover:text-white"
          }`}
        >
          Money borrowed
        </Link>
      </div>

      <section className="panel my-4 p-4">
        <form method="get" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_auto] lg:items-end">
          <input type="hidden" name="direction" value={direction} />
          <label className="block">
            <span className="label">Person</span>
            <input className="field" name="q" placeholder="Search by person" defaultValue={q} />
          </label>
          <label className="block">
            <span className="label">From date</span>
            <DateField name="from" aria-label="From date" defaultValue={from} />
          </label>
          <label className="block">
            <span className="label">To date</span>
            <DateField name="to" aria-label="To date" defaultValue={to} />
          </label>
          <div className="flex items-center gap-2">
            {(q || from || to) && (
              <Link href={`/debts?direction=${direction}`} className="btn btn-ghost">
                Clear
              </Link>
            )}
            <button className="btn btn-primary">
              <CalendarDays size={14} />
              Filter records
            </button>
          </div>
        </form>
      </section>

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
            const paidForDebt = repaymentsByDebt.get(debt.id) ?? [];
            const overdue = remaining > 0 && Boolean(debt.expected_repayment_date) && debt.expected_repayment_date! < today;

            return (
              <article key={debt.id} className="panel p-4 sm:p-5">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-base font-bold tracking-tight text-[#e8efea]">{debt.person_name}</h2>
                      <span
                        className={`rounded-full border px-2.5 py-0.5 text-[10px] font-semibold ${
                          remaining === 0
                            ? "border-[#80e6c1]/25 bg-[#16342a] text-[#a3e8ca]"
                            : overdue
                              ? "border-[#ee948c]/30 bg-[#3b1e1c] text-[#f1a59d]"
                              : "border-white/[.09] bg-white/[.04] text-[#9ba6a1]"
                        }`}
                      >
                        {remaining === 0 ? "Settled" : overdue ? "Overdue" : "Open"}
                      </span>
                    </div>
                    <div className="mt-2.5 flex flex-wrap items-center gap-2">
                      <DateTag
                        prefix={direction === "lent" ? "Lent" : "Borrowed"}
                        label={dateLabel(debt.transaction_date, { day: "numeric", month: "short", year: "numeric" })}
                      />
                      {debt.expected_repayment_date && (
                        <DateTag
                          prefix="Due"
                          tone={overdue ? "danger" : "accent"}
                          label={dateLabel(debt.expected_repayment_date, { day: "numeric", month: "short", year: "numeric" })}
                        />
                      )}
                    </div>
                    {debt.notes && <p className="mt-2.5 max-w-2xl text-xs leading-5 text-[#9ca8a2]">{debt.notes}</p>}
                  </div>

                  <div className="grid grid-cols-3 gap-2 sm:min-w-[360px] sm:gap-3">
                    <Value label="Principal" value={Number(debt.principal_paise)} />
                    <Value label={direction === "lent" ? "Received" : "Paid"} value={paid.get(debt.id) ?? 0} />
                    <Value label="Remaining" value={remaining} highlight />
                  </div>
                </div>

                <div className="mt-4 border-t border-white/[.06] pt-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <Link href={`${returnTo}&edit=${debt.id}`} className="btn btn-xs">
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
                            className="btn btn-xs border-[#79e4bd]/30 bg-[#79e4bd]/12 text-[#a5edd1]"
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
                          className="btn btn-danger btn-xs"
                          message={`Delete the debt record for ${debt.person_name}? Its repayment history will also be deleted.`}
                        >
                          Delete
                        </ConfirmButton>
                      </form>
                    </div>
                  </div>

                  <details className="mt-3">
                    <summary className="btn btn-ghost btn-xs inline-flex list-none">
                      Repayments ({paidForDebt.length}) <span>⌄</span>
                    </summary>
                    <div className="mt-3 grid gap-3 lg:grid-cols-2">
                      <div className="rounded-xl border border-white/[.06] bg-black/15 p-3.5">
                        <p className="mb-2 text-[10px] font-bold uppercase tracking-wider text-[#87938e]">Repayment history</p>
                        {paidForDebt.length ? (
                          <div className="divide-y divide-white/[.05]">
                            {paidForDebt.map((r) => (
                              <div key={r.id} className="py-2.5">
                                <div className="flex items-center justify-between gap-2">
                                  <div className="min-w-0">
                                    <p className="text-sm font-semibold text-[#e6eeea] tabular-nums">{currency(r.amount_paise)}</p>
                                    <div className="mt-1 flex flex-wrap items-center gap-2">
                                      <DateTag label={dateLabel(r.repayment_date, { day: "numeric", month: "short", year: "numeric" })} />
                                      {r.notes && <span className="text-[11px] text-[#83918b]">{r.notes}</span>}
                                    </div>
                                  </div>
                                  <form action={deleteRepayment}>
                                    <input type="hidden" name="id" value={r.id} />
                                    <input type="hidden" name="return_to" value={returnTo} />
                                    <ConfirmButton
                                      className="btn btn-danger btn-xs"
                                      message="Delete this repayment record? The outstanding balance will be recalculated."
                                    >
                                      Delete
                                    </ConfirmButton>
                                  </form>
                                </div>
                                <details className="mt-2">
                                  <summary className="btn btn-ghost btn-xs inline-flex list-none">Edit repayment</summary>
                                  <form action={saveRepayment} className="mt-2 grid gap-2.5 rounded-xl border border-white/[.08] bg-[#0b1014] p-3">
                                    <input type="hidden" name="id" value={r.id} />
                                    <input type="hidden" name="debt_id" value={debt.id} />
                                    <input type="hidden" name="return_to" value={returnTo} />
                                    <div className="grid gap-2 sm:grid-cols-2">
                                      <MoneyInput
                                        className="text-xs"
                                        shellClassName="min-h-9"
                                        name="amount"
                                        min="0.01"
                                        step="0.01"
                                        defaultValue={Number(r.amount_paise) / 100}
                                        required
                                      />
                                      <DateField
                                        className="text-xs"
                                        shellClassName="min-h-9"
                                        name="repayment_date"
                                        defaultValue={r.repayment_date}
                                        aria-label="Edit repayment date"
                                        required
                                      />
                                    </div>
                                    <input className="field min-h-9 text-xs" name="notes" placeholder="Notes" defaultValue={r.notes} />
                                    <SubmitButton pendingText="Updating…" className="btn btn-primary min-h-9">
                                      Save update
                                    </SubmitButton>
                                  </form>
                                </details>
                              </div>
                            ))}
                          </div>
                        ) : (
                          <p className="py-3 text-xs text-[#74817b]">No repayments recorded yet.</p>
                        )}
                      </div>

                      {remaining > 0 && (
                        <form action={saveRepayment} className="rounded-xl border border-white/[.06] bg-black/15 p-3.5">
                          <input type="hidden" name="debt_id" value={debt.id} />
                          <input type="hidden" name="return_to" value={returnTo} />
                          <p className="mb-2.5 text-[10px] font-bold uppercase tracking-wider text-[#87938e]">Add repayment</p>
                          <div className="grid gap-2.5 sm:grid-cols-2">
                            <label>
                              <span className="label">Amount · up to {currency(remaining)}</span>
                              <MoneyInput
                                name="amount"
                                min="0.01"
                                max={remaining / 100}
                                step="0.01"
                                placeholder="0.00"
                                required
                              />
                            </label>
                            <label>
                              <span className="label">Date</span>
                              <DateField name="repayment_date" defaultValue={today} aria-label="Repayment date" required />
                            </label>
                          </div>
                          <label className="mt-2.5 block">
                            <span className="label">Notes</span>
                            <input className="field" name="notes" maxLength={1000} placeholder="Optional note" />
                          </label>
                          <SubmitButton pendingText="Recording…" className="btn btn-primary mt-3 w-full">
                            {direction === "lent" ? "Record amount received" : "Record amount paid"}
                          </SubmitButton>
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
        <p className="text-xs font-semibold text-[#cbd5cf]">Debt calculations</p>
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
    <div className="min-w-0 rounded-xl border border-white/[.06] bg-black/20 p-2.5">
      <p className="truncate text-[10px] font-medium text-[#73807a]">{label}</p>
      <p className={`mt-1 truncate text-xs font-bold tabular-nums sm:text-sm ${highlight ? "text-[#9ce8ca]" : "text-[#dce5df]"}`}>{currency(value)}</p>
    </div>
  );
}
