import Link from "next/link";
import { ArrowDownUp, Download, FileSpreadsheet, List, SlidersHorizontal, Sparkles } from "lucide-react";
import { deleteExpense, saveExpenseView } from "@/app/actions";
import { ExpenseEditor } from "@/components/expense-editor";
import { ConfirmButton, EmptyState, Flash, PageHeading } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { type ExpenseRow } from "@/lib/calculations";
import { currency, dateLabel, todayKolkata } from "@/lib/format";

type Params = Record<string, string | string[] | undefined>;
const one = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value ?? "");

function queryUrl(values: Record<string, string>, patch: Record<string, string>) {
  const q = new URLSearchParams(values);
  Object.entries(patch).forEach(([k, v]) => {
    if (v) q.set(k, v);
    else q.delete(k);
  });
  const s = q.toString();
  return s ? `/expenses?${s}` : "/expenses";
}

export default async function ExpensesPage({ searchParams }: { searchParams: Promise<Params> }) {
  const p = await searchParams;
  const { supabase, user } = await requireUser();
  const page = Math.max(1, Math.min(100000, Number(one(p.page) || 1) || 1));
  const pageSize = 40;
  const q = one(p.q).trim().slice(0, 100);
  const category = one(p.category);
  const from = validDate(one(p.from));
  const to = validDate(one(p.to));
  const payment = one(p.payment);
  const sort = one(p.sort) === "amount" ? "amount_paise" : "transaction_date";
  const order = one(p.order) === "asc" ? "asc" : "desc";
  const min = decimalPaise(one(p.min));
  const max = decimalPaise(one(p.max));

  const [catQuery, profileQuery] = await Promise.all([
    supabase.from("categories").select("id,name,color,icon,is_archived").eq("user_id", user.id).order("name"),
    supabase.from("profiles").select("expense_view").eq("id", user.id).maybeSingle(),
  ]);
  const categories = catQuery.data ?? [];

  let query = supabase.from("expenses").select("*,categories(id,name,color,icon)", { count: "exact" }).eq("user_id", user.id);
  if (q) {
    const safe = q.replace(/[%,()]/g, "");
    query = query.or(`title.ilike.%${safe}%,description.ilike.%${safe}%`);
  }
  if (category) query = query.eq("category_id", category);
  if (from) query = query.gte("transaction_date", from);
  if (to) query = query.lte("transaction_date", to);
  if (payment) query = query.eq("payment_method", payment);
  if (min !== null) query = query.gte("amount_paise", min);
  if (max !== null) query = query.lte("amount_paise", max);

  const { data: rows, count, error } = await query
    .order(sort, { ascending: order === "asc" })
    .order("transaction_date", { ascending: false })
    .order("transaction_time", { ascending: false })
    .range((page - 1) * pageSize, page * pageSize - 1);

  const editId = one(p.edit);
  let editing: ExpenseRow | undefined;
  if (editId) {
    const { data } = await supabase
      .from("expenses")
      .select("*,categories(id,name,color,icon)")
      .eq("id", editId)
      .eq("user_id", user.id)
      .maybeSingle();
    editing = data as unknown as ExpenseRow | undefined;
  }

  const expenses = (rows ?? []) as unknown as ExpenseRow[];
  const view = profileQuery.data?.expense_view === "list" ? "list" : "placards";
  const pages = Math.max(1, Math.ceil((count ?? 0) / pageSize));
  const filtered: Record<string, string> = {};
  if (q) filtered.q = q;
  if (category) filtered.category = category;
  if (from) filtered.from = from;
  if (to) filtered.to = to;
  if (payment) filtered.payment = payment;
  if (one(p.min)) filtered.min = one(p.min);
  if (one(p.max)) filtered.max = one(p.max);
  if (one(p.sort)) filtered.sort = one(p.sort);
  if (one(p.order)) filtered.order = one(p.order);
  if (page > 1) filtered.page = String(page);

  const currentUrl = queryUrl(filtered, {});
  const hasFilters = Boolean(q || category || from || to || payment || min !== null || max !== null);
  const signed = await Promise.all(
    expenses.map(async (row) => {
      if (!row.receipt_path) return { id: row.id, url: null as string | null };
      const { data } = await supabase.storage.from("receipts").createSignedUrl(row.receipt_path, 300);
      return { id: row.id, url: data?.signedUrl ?? null };
    }),
  );
  const receiptUrls = new Map(signed.map((item) => [item.id, item.url]));

  return (
    <>
      <PageHeading
        eyebrow="Your ledger"
        title="Expenses"
        description="Everyday spending, organized and easy to understand."
        action={
          <div className="flex flex-wrap items-center gap-2">
            <details className="relative">
              <summary className="btn cursor-pointer list-none">
                <Download size={14} />
                Export
              </summary>
              <div className="absolute right-0 z-20 mt-2 flex w-56 flex-col rounded-xl border border-white/10 bg-[#11171a] p-1.5 shadow-2xl">
                <Link
                  href={`/api/export?format=csv${from ? `&from=${from}` : ""}${to ? `&to=${to}` : ""}`}
                  className="flex items-center gap-2 rounded-lg px-3 py-2 text-xs text-[#d6dfda] hover:bg-white/5"
                >
                  <Download size={13} />
                  Expenses CSV
                </Link>
                <Link
                  href={`/api/export?format=xls${from ? `&from=${from}` : ""}${to ? `&to=${to}` : ""}`}
                  className="flex items-center gap-2 rounded-lg px-3 py-2 text-xs text-[#d6dfda] hover:bg-white/5"
                >
                  <FileSpreadsheet size={13} />
                  Expenses Excel
                </Link>
                <Link
                  href={`/api/export?format=csv&summary=monthly&month=${todayKolkata().slice(0, 7)}`}
                  className="flex items-center gap-2 rounded-lg px-3 py-2 text-xs text-[#d6dfda] hover:bg-white/5"
                >
                  <Download size={13} />
                  Monthly summary CSV
                </Link>
                <Link
                  href={`/api/export?format=xls&summary=monthly&month=${todayKolkata().slice(0, 7)}`}
                  className="flex items-center gap-2 rounded-lg px-3 py-2 text-xs text-[#d6dfda] hover:bg-white/5"
                >
                  <FileSpreadsheet size={13} />
                  Monthly summary Excel
                </Link>
              </div>
            </details>
            <ExpenseEditor categories={categories} openOnMount={one(p.new) === "1"} returnTo={currentUrl} closeHref={currentUrl} />
          </div>
        }
      />

      <Flash success={one(p.success)} error={one(p.error) || error?.message} />
      {editing && (
        <ExpenseEditor
          categories={categories}
          expense={editing}
          openOnMount
          hideTrigger
          returnTo={currentUrl}
          closeHref={queryUrl(filtered, { edit: "" })}
        />
      )}

      <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/[.06] bg-[#101519]/70 p-3.5">
        <div>
          <p className="text-xs font-medium text-[#dbe4df]">Expense display</p>
          <p className="mt-0.5 text-[10px] text-[#798580]">Both views use the same transaction records.</p>
        </div>
        <form action={saveExpenseView} className="flex gap-2">
          <input type="hidden" name="return_to" value={currentUrl} />
          <button
            name="expense_view"
            value="placards"
            className={`btn !min-h-9 !px-3 !text-[11px] ${
              view === "placards" ? "!border-[#80e6c1]/35 !bg-[#163128] !text-[#9ae9cc]" : ""
            }`}
          >
            <Sparkles size={13} />
            Placards
          </button>
          <button
            name="expense_view"
            value="list"
            className={`btn !min-h-9 !px-3 !text-[11px] ${
              view === "list" ? "!border-[#80e6c1]/35 !bg-[#163128] !text-[#9ae9cc]" : ""
            }`}
          >
            <List size={13} />
            List
          </button>
        </form>
      </div>

      <section className="panel mb-4 p-3.5 sm:p-4">
        <form method="get" className="space-y-3">
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-8">
            <input className="field sm:col-span-2 xl:col-span-2" type="search" name="q" placeholder="Search title or notes" defaultValue={q} />
            <select className="field" name="category" defaultValue={category} aria-label="Filter by category">
              <option value="">All categories</option>
              {categories.map((c) => (
                <option value={c.id} key={c.id}>
                  {c.name}
                  {c.is_archived ? " · archived" : ""}
                </option>
              ))}
            </select>
            <select className="field" name="payment" defaultValue={payment} aria-label="Filter by payment method">
              <option value="">All payment methods</option>
              {["UPI", "Cash", "Credit Card", "Debit Card", "Net Banking", "Wallet", "Other"].map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
            <div className="grid grid-cols-2 gap-2 sm:col-span-2 lg:col-span-2 xl:col-span-2">
              <input id="from-date" className="field text-xs" name="from" type="date" aria-label="From date" defaultValue={from} />
              <input id="to-date" className="field text-xs" name="to" type="date" aria-label="To date" defaultValue={to} />
            </div>
            <div className="grid grid-cols-2 gap-2 sm:col-span-2 lg:col-span-2 xl:col-span-2">
              <input
                className="field"
                name="min"
                type="number"
                min="0"
                step="0.01"
                inputMode="decimal"
                placeholder="Min ₹"
                defaultValue={one(p.min)}
              />
              <input
                className="field"
                name="max"
                type="number"
                min="0"
                step="0.01"
                inputMode="decimal"
                placeholder="Max ₹"
                defaultValue={one(p.max)}
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
            <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#75817d]">
              <SlidersHorizontal size={13} className="text-[#80e6c1]" />
              <span>Sort</span>
              <select name="sort" defaultValue={sort === "amount_paise" ? "amount" : "date"} className="field !min-h-9 !w-auto !py-1.5 text-xs">
                <option value="date">Date</option>
                <option value="amount">Amount</option>
              </select>
              <select name="order" defaultValue={order} className="field !min-h-9 !w-auto !py-1.5 text-xs">
                <option value="desc">Newest / highest</option>
                <option value="asc">Oldest / lowest</option>
              </select>
            </div>
            <div className="flex items-center gap-2">
              <button className="btn btn-primary !min-h-9">
                <ArrowDownUp size={14} />
                Apply
              </button>
              {hasFilters && (
                <Link href="/expenses" className="btn !min-h-9">
                  Clear
                </Link>
              )}
            </div>
          </div>
        </form>
      </section>

      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-[#8c9793]">
          {count ?? 0} {count === 1 ? "expense" : "expenses"}
          {hasFilters ? " matching filters" : " recorded"}
        </p>
        <div className="flex items-center gap-3 text-[10px] text-[#71807a]">
          <span>
            Sort: {sort === "amount_paise" ? "amount" : "date"} · {order === "asc" ? "ascending" : "descending"}
          </span>
          {page > 1 && (
            <Link href={queryUrl(filtered, { page: String(page - 1) })} className="text-[#8fe2c2]">
              Previous
            </Link>
          )}
          {page < pages && (
            <Link href={queryUrl(filtered, { page: String(page + 1) })} className="text-[#8fe2c2]">
              Next
            </Link>
          )}
          <span>
            Page {page} / {pages}
          </span>
        </div>
      </div>

      {error && !rows && (
        <div role="alert" className="panel p-5 text-sm text-[#ffb9ae]">
          Could not load expenses. Check the Supabase schema and connection.
        </div>
      )}

      {!expenses.length ? (
        <EmptyState
          title={hasFilters ? "No expenses match these filters" : "No expenses recorded yet"}
          description={
            hasFilters
              ? "Try widening the date range or clearing a filter."
              : "Add your first transaction and your dashboard will begin reflecting your real spending."
          }
          href="/expenses?new=1"
          actionLabel="Add an expense"
        />
      ) : view === "placards" ? (
        <div className="max-h-[72vh] overflow-y-auto pr-1">
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {expenses.map((expense, index) => (
              <ExpensePlacard
                key={expense.id}
                expense={expense}
                index={index}
                receiptUrl={receiptUrls.get(expense.id)}
                editHref={queryUrl(filtered, { edit: expense.id })}
                returnTo={currentUrl}
              />
            ))}
          </div>
        </div>
      ) : (
        <div className="panel table-wrap">
          <table>
            <thead>
              <tr>
                <th>
                  <SortLink values={filtered} sort="date">
                    Transaction
                  </SortLink>
                </th>
                <th>Category</th>
                <th>Date</th>
                <th>Payment</th>
                <th>
                  <SortLink values={filtered} sort="amount">
                    Amount
                  </SortLink>
                </th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {expenses.map((expense) => (
                <tr key={expense.id}>
                  <td className="font-medium text-[#e3ebe7]">
                    {expense.title}
                    {expense.description && <p className="mt-1 max-w-[240px] truncate text-[10px] font-normal text-[#71807a]">{expense.description}</p>}
                  </td>
                  <td>
                    <span className="inline-flex items-center gap-2">
                      <i className="h-2 w-2 rounded-full" style={{ background: expense.categories?.color ?? "#9aa" }} />
                      {expense.categories?.name ?? "Other"}
                    </span>
                  </td>
                  <td>
                    {dateLabel(expense.transaction_date, { day: "numeric", month: "short", year: "numeric" })}{" "}
                    <span className="text-[10px] text-[#788580]">{expense.transaction_time?.slice(0, 5)}</span>
                  </td>
                  <td>{expense.payment_method}</td>
                  <td className="font-semibold text-[#edf4f0]">{currency(expense.amount_paise)}</td>
                  <td>
                    <div className="flex gap-2">
                      <Link className="text-xs text-[#8ce3c2] hover:underline" href={queryUrl(filtered, { edit: expense.id })}>
                        Edit
                      </Link>
                      <form action={deleteExpense}>
                        <input type="hidden" name="id" value={expense.id} />
                        <input type="hidden" name="return_to" value={currentUrl} />
                        <ConfirmButton className="text-xs text-[#e99b94] hover:underline" message={`Delete “${expense.title}”? This cannot be undone.`}>
                          Delete
                        </ConfirmButton>
                      </form>
                      {receiptUrls.get(expense.id) && (
                        <a className="text-xs text-[#9ca8a3] hover:underline" href={receiptUrls.get(expense.id)!} target="_blank" rel="noreferrer">
                          Receipt
                        </a>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {expenses.length > 0 && (
        <div className="mt-4 flex justify-end gap-2">
          {page > 1 && (
            <Link className="btn" href={queryUrl(filtered, { page: String(page - 1) })}>
              Previous
            </Link>
          )}
          {page < pages && (
            <Link className="btn" href={queryUrl(filtered, { page: String(page + 1) })}>
              Next
            </Link>
          )}
        </div>
      )}

      <p className="mt-6 text-center text-[10px] text-[#65716d]">
        Amounts are in Indian rupees. Receipts are stored privately and can only be opened from your signed-in account.
      </p>
    </>
  );
}

function ExpensePlacard({
  expense,
  index,
  receiptUrl,
  editHref,
  returnTo,
}: {
  expense: ExpenseRow;
  index: number;
  receiptUrl?: string | null;
  editHref: string;
  returnTo: string;
}) {
  const colors = ["#7be1bc", "#7dc4ef", "#c0a5ff", "#f1a77b", "#e998bd", "#8ed0a8", "#e2cf7e"];
  return (
    <article
      className="placard group flex flex-col justify-between p-4 transition duration-200 hover:-translate-y-0.5 hover:bg-[#121a1f]"
      style={{ "--placard-accent": colors[index % colors.length] } as React.CSSProperties}
    >
      <div>
        <div className="relative flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-[#e9efec]">{expense.title}</p>
            <p className="mt-1.5 flex items-center gap-1.5 text-[11px] text-[#8b9791]">
              <i className="h-1.5 w-1.5 shrink-0 rounded-full" style={{ background: expense.categories?.color ?? colors[index % colors.length] }} />
              <span className="truncate">{expense.categories?.name ?? "Other"}</span>
            </p>
          </div>
          <p className="shrink-0 text-base font-semibold tracking-tight text-[#edf5f0]">{currency(expense.amount_paise)}</p>
        </div>
        <div className="relative mt-4 grid grid-cols-2 gap-2 border-t border-white/[.06] pt-3 text-[11px] text-[#8b9691]">
          <span>{dateLabel(expense.transaction_date, { day: "numeric", month: "short", year: "numeric" })}</span>
          <span className="text-right">{expense.payment_method}</span>
        </div>
      </div>

      <details className="relative mt-3">
        <summary className="flex cursor-pointer list-none items-center justify-between text-[11px] text-[#7fdcba] marker:hidden">
          <span>Details & actions</span>
          <span className="text-[10px] text-[#7a8984] transition group-hover:text-[#9ee8cb]">
            {expense.transaction_time?.slice(0, 5)} ⌄
          </span>
        </summary>
        <div className="mt-2 rounded-lg bg-black/25 p-2.5 text-[11px] leading-5 text-[#9ca8a3]">
          <p>
            Time: {expense.transaction_time?.slice(0, 5)} · {expense.payment_method}
          </p>
          {expense.description && <p className="mt-1 text-[#cbd4cf]">{expense.description}</p>}
          {receiptUrl && (
            <a href={receiptUrl} target="_blank" rel="noreferrer" className="mt-1 inline-block text-[#88e2c0] underline">
              View receipt
            </a>
          )}
          <div className="mt-2 flex items-center gap-4 border-t border-white/[.06] pt-2">
            <Link href={editHref} className="text-[#88e2c0] hover:underline">
              Edit
            </Link>
            <form action={deleteExpense}>
              <input type="hidden" name="id" value={expense.id} />
              <input type="hidden" name="return_to" value={returnTo} />
              <ConfirmButton className="text-[#eda49b] hover:underline" message={`Delete “${expense.title}”? This cannot be undone.`}>
                Delete
              </ConfirmButton>
            </form>
          </div>
        </div>
      </details>
    </article>
  );
}

function SortLink({ values, sort, children }: { values: Record<string, string>; sort: string; children: React.ReactNode }) {
  const next = values.sort === sort && values.order === "desc" ? "asc" : "desc";
  return (
    <Link href={queryUrl(values, { sort, order: next, page: "1" })} className="inline-flex items-center gap-1 hover:text-[#9be9ce]">
      {children}
      <ArrowDownUp size={11} />
    </Link>
  );
}

function validDate(value: string) {
  return /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : "";
}

function decimalPaise(value: string): number | null {
  if (!value) return null;
  const number = Number(value);
  return Number.isFinite(number) && number >= 0 && Number.isSafeInteger(Math.round(number * 100)) ? Math.round(number * 100) : null;
}
