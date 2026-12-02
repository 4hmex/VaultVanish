import Link from "next/link";
import { ArrowDownUp, Download, FileSpreadsheet, SlidersHorizontal } from "lucide-react";
import { ExpenseEditor } from "@/components/expense-editor";
import { ExpensesView } from "@/components/expenses-view";
import { DateField, MoneyInput } from "@/components/form-fields";
import { Flash, PageHeading } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { type ExpenseRow } from "@/lib/calculations";
import { todayKolkata } from "@/lib/format";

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
  const { supabase, user, profile } = await requireUser();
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

  const editId = one(p.edit);

  const [catQuery, expenseQuery, editQuery] = await Promise.all([
    supabase.from("categories").select("id,name,color,icon,is_archived").eq("user_id", user.id).order("name"),
    query
      .order(sort, { ascending: order === "asc" })
      .order("transaction_date", { ascending: false })
      .order("transaction_time", { ascending: false })
      .range((page - 1) * pageSize, page * pageSize - 1),
    editId
      ? supabase.from("expenses").select("*,categories(id,name,color,icon)").eq("id", editId).eq("user_id", user.id).maybeSingle()
      : Promise.resolve({ data: null }),
  ]);

  const categories = catQuery.data ?? [];
  const { data: rows, count, error } = expenseQuery;
  const editing = (editQuery.data ?? undefined) as unknown as ExpenseRow | undefined;

  const expenses = (rows ?? []) as unknown as ExpenseRow[];
  const view: "placards" | "list" = profile?.expense_view === "list" ? "list" : "placards";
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

  const withReceipts = expenses.filter((row) => Boolean(row.receipt_path));
  const signed = withReceipts.length
    ? await Promise.all(
        withReceipts.map(async (row) => {
          const { data } = await supabase.storage.from("receipts").createSignedUrl(row.receipt_path!, 300);
          return [row.id, data?.signedUrl ?? null] as const;
        }),
      )
    : [];
  const receiptUrls: Record<string, string | null> = Object.fromEntries(signed);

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

      <section className="panel mb-4 p-4 sm:p-5">
        <form method="get" className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <label className="block sm:col-span-2">
              <span className="label">Search</span>
              <input className="field" type="search" name="q" placeholder="Search title or notes…" defaultValue={q} />
            </label>
            <label className="block">
              <span className="label">Category</span>
              <select className="field" name="category" defaultValue={category} aria-label="Filter by category">
                <option value="">All categories</option>
                {categories.map((c) => (
                  <option value={c.id} key={c.id}>
                    {c.name}
                    {c.is_archived ? " · archived" : ""}
                  </option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="label">Payment method</span>
              <select className="field" name="payment" defaultValue={payment} aria-label="Filter by payment method">
                <option value="">All payment methods</option>
                {["UPI", "Cash", "Credit Card", "Debit Card", "Net Banking", "Wallet", "Other"].map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
            </label>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <label className="block">
              <span className="label">From date</span>
              <DateField id="from-date" name="from" aria-label="From date" defaultValue={from} />
            </label>
            <label className="block">
              <span className="label">To date</span>
              <DateField id="to-date" name="to" aria-label="To date" defaultValue={to} />
            </label>
            <label className="block">
              <span className="label">Min amount</span>
              <MoneyInput name="min" min="0" step="0.01" placeholder="0.00" defaultValue={one(p.min)} />
            </label>
            <label className="block">
              <span className="label">Max amount</span>
              <MoneyInput name="max" min="0" step="0.01" placeholder="0.00" defaultValue={one(p.max)} />
            </label>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/[.07] pt-3.5">
            <div className="flex flex-wrap items-center gap-2.5 text-xs text-[#889692]">
              <span className="inline-flex items-center gap-1.5 font-semibold text-[#9aa8a3]">
                <SlidersHorizontal size={13} className="text-[#80e6c1]" />
                Sort
              </span>
              <select name="sort" defaultValue={sort === "amount_paise" ? "amount" : "date"} className="field min-h-9 w-auto py-1.5 text-xs">
                <option value="date">Date</option>
                <option value="amount">Amount</option>
              </select>
              <select name="order" defaultValue={order} className="field min-h-9 w-auto py-1.5 text-xs">
                <option value="desc">Newest / highest</option>
                <option value="asc">Oldest / lowest</option>
              </select>
            </div>
            <div className="flex items-center gap-2">
              {hasFilters && (
                <Link href="/expenses" className="btn btn-ghost min-h-9">
                  Clear
                </Link>
              )}
              <button className="btn btn-primary min-h-9">
                <ArrowDownUp size={14} />
                Apply filters
              </button>
            </div>
          </div>
        </form>
      </section>

      {error && !rows && (
        <div role="alert" className="panel mb-4 p-5 text-sm text-[#ffb9ae]">
          Could not load expenses. Check the Supabase schema and connection.
        </div>
      )}

      <ExpensesView
        initialView={view}
        expenses={expenses}
        receiptUrls={receiptUrls}
        filtered={filtered}
        currentUrl={currentUrl}
        hasFilters={hasFilters}
        count={count ?? 0}
        page={page}
        pages={pages}
        sort={sort}
        order={order}
      />

      <p className="mt-6 text-center text-[11px] text-[#65716d]">
        Amounts are in Indian rupees. Receipts are stored privately and can only be opened from your signed-in account.
      </p>
    </>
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
