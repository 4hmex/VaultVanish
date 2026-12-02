"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { ArrowDownUp, ExternalLink, LayoutGrid, List, Pencil, Trash2 } from "lucide-react";
import { deleteExpense, updateExpenseViewPreference } from "@/app/actions";
import { CategoryTag, DateTag, PaymentTag } from "@/components/metadata-badges";
import { ConfirmButton, EmptyState } from "@/components/ui";
import { type ExpenseRow } from "@/lib/calculations";
import { currency, dateLabel } from "@/lib/format";

function queryUrl(values: Record<string, string>, patch: Record<string, string>) {
  const q = new URLSearchParams(values);
  Object.entries(patch).forEach(([k, v]) => {
    if (v) q.set(k, v);
    else q.delete(k);
  });
  const s = q.toString();
  return s ? `/expenses?${s}` : "/expenses";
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

export function ExpensesView({
  initialView,
  expenses,
  receiptUrls,
  filtered,
  currentUrl,
  hasFilters,
  count,
  page,
  pages,
  sort,
  order,
}: {
  initialView: "placards" | "list";
  expenses: ExpenseRow[];
  receiptUrls: Record<string, string | null>;
  filtered: Record<string, string>;
  currentUrl: string;
  hasFilters: boolean;
  count: number;
  page: number;
  pages: number;
  sort: "amount_paise" | "transaction_date";
  order: "asc" | "desc";
}) {
  const [view, setView] = useState<"placards" | "list">(initialView);
  const [isPending, startTransition] = useTransition();

  function switchView(nextView: "placards" | "list") {
    if (nextView === view) return;
    setView(nextView);
    startTransition(async () => {
      await updateExpenseViewPreference(nextView);
    });
  }

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/[.08] bg-[#0e1419]/85 p-3.5 shadow-[inset_0_1px_0_rgba(255,255,255,.04)]">
        <div className="flex items-center gap-3">
          <div>
            <p className="text-xs font-semibold text-[#e3ece7]">Expense display</p>
            <p className="mt-0.5 text-[11px] text-[#7c8985]">
              Both views use the same transaction records{isPending ? " · Saving preference…" : "."}
            </p>
          </div>
        </div>
        <div role="group" aria-label="Expense display mode" className="inline-flex gap-1.5 rounded-xl border border-white/[.14] bg-white/[.03] p-1">
          <button
            type="button"
            onClick={() => switchView("placards")}
            aria-pressed={view === "placards"}
            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
              view === "placards"
                ? "border-[#79e4bd]/45 bg-[#79e4bd]/15 text-[#9ef0d1] shadow-[inset_0_1px_0_rgba(255,255,255,.12)]"
                : "border-white/[.12] bg-white/[.03] text-[#98a6a1] hover:border-white/25 hover:bg-white/[.07] hover:text-white"
            }`}
          >
            <LayoutGrid size={13} />
            Placards
          </button>
          <button
            type="button"
            onClick={() => switchView("list")}
            aria-pressed={view === "list"}
            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
              view === "list"
                ? "border-[#79e4bd]/45 bg-[#79e4bd]/15 text-[#9ef0d1] shadow-[inset_0_1px_0_rgba(255,255,255,.12)]"
                : "border-white/[.12] bg-white/[.03] text-[#98a6a1] hover:border-white/25 hover:bg-white/[.07] hover:text-white"
            }`}
          >
            <List size={13} />
            List
          </button>
        </div>
      </div>

      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs font-medium text-[#8e9b97] tabular-nums">
          {count} {count === 1 ? "expense" : "expenses"}
          {hasFilters ? " matching filters" : " recorded"}
        </p>
        <div className="flex items-center gap-2 text-[11px] text-[#75847e] tabular-nums">
          <span>
            Sort: {sort === "amount_paise" ? "amount" : "date"} · {order === "asc" ? "ascending" : "descending"}
          </span>
          {page > 1 && (
            <Link href={queryUrl(filtered, { page: String(page - 1) })} className="btn btn-xs">
              Previous
            </Link>
          )}
          {page < pages && (
            <Link href={queryUrl(filtered, { page: String(page + 1) })} className="btn btn-xs">
              Next
            </Link>
          )}
          <span>
            Page {page} / {pages}
          </span>
        </div>
      </div>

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
        <div className="grid gap-3.5 sm:grid-cols-2 xl:grid-cols-3">
          {expenses.map((expense, index) => (
            <ExpensePlacard
              key={expense.id}
              expense={expense}
              index={index}
              receiptUrl={receiptUrls[expense.id]}
              editHref={queryUrl(filtered, { edit: expense.id })}
              returnTo={currentUrl}
            />
          ))}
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
                <th>Date & time</th>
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
                  <td className="font-semibold text-[#e9f0ec]">
                    {expense.title}
                    {expense.description && (
                      <p className="mt-1 max-w-[240px] truncate text-[11px] font-normal text-[#77857f]">{expense.description}</p>
                    )}
                  </td>
                  <td>
                    <CategoryTag name={expense.categories?.name ?? "Other"} color={expense.categories?.color ?? "#9aa"} />
                  </td>
                  <td>
                    <DateTag
                      label={dateLabel(expense.transaction_date, { day: "numeric", month: "short", year: "numeric" })}
                      time={expense.transaction_time?.slice(0, 5)}
                    />
                  </td>
                  <td>
                    <PaymentTag method={expense.payment_method} />
                  </td>
                  <td className="font-semibold text-[#f1f6f3] tabular-nums">{currency(expense.amount_paise)}</td>
                  <td>
                    <div className="flex items-center gap-2">
                      <Link className="btn btn-xs" href={queryUrl(filtered, { edit: expense.id })}>
                        <Pencil size={11} />
                        Edit
                      </Link>
                      <form action={deleteExpense}>
                        <input type="hidden" name="id" value={expense.id} />
                        <input type="hidden" name="return_to" value={currentUrl} />
                        <ConfirmButton
                          className="btn btn-danger btn-xs"
                          message={`Delete “${expense.title}”? This cannot be undone.`}
                        >
                          <Trash2 size={11} />
                          Delete
                        </ConfirmButton>
                      </form>
                      {receiptUrls[expense.id] && (
                        <a
                          className="btn btn-ghost btn-xs"
                          href={receiptUrls[expense.id]!}
                          target="_blank"
                          rel="noreferrer"
                        >
                          <ExternalLink size={11} />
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

      {expenses.length > 0 && pages > 1 && (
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
  const accent = expense.categories?.color ?? colors[index % colors.length];
  return (
    <article
      className="placard group flex flex-col justify-between p-4 hover:-translate-y-0.5"
      style={{ "--placard-accent": accent } as React.CSSProperties}
    >
      <div>
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="truncate text-[15px] font-semibold tracking-tight text-[#eef4f1]">{expense.title}</p>
            <div className="mt-2">
              <CategoryTag name={expense.categories?.name ?? "Other"} color={accent} />
            </div>
          </div>
          <p className="shrink-0 text-lg font-semibold tracking-tight text-[#f4f8f6] tabular-nums">{currency(expense.amount_paise)}</p>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-white/[.06] pt-3">
          <DateTag
            label={dateLabel(expense.transaction_date, { day: "numeric", month: "short", year: "numeric" })}
            time={expense.transaction_time?.slice(0, 5)}
          />
          <PaymentTag method={expense.payment_method} />
        </div>
      </div>

      {expense.description && (
        <p className="mt-3 line-clamp-2 rounded-xl border border-white/[.05] bg-black/20 px-3 py-2 text-xs leading-relaxed text-[#9ca8a3]">
          {expense.description}
        </p>
      )}

      <div className="mt-3 flex items-center justify-between gap-2 border-t border-white/[.06] pt-3">
        <div className="flex items-center gap-2">
          <Link href={editHref} className="btn btn-xs">
            <Pencil size={11} />
            Edit
          </Link>
          <form action={deleteExpense}>
            <input type="hidden" name="id" value={expense.id} />
            <input type="hidden" name="return_to" value={returnTo} />
            <ConfirmButton
              className="btn btn-danger btn-xs"
              message={`Delete “${expense.title}”? This cannot be undone.`}
            >
              <Trash2 size={11} />
              Delete
            </ConfirmButton>
          </form>
        </div>
        {receiptUrl && (
          <a
            href={receiptUrl}
            target="_blank"
            rel="noreferrer"
            className="btn btn-ghost btn-xs"
          >
            <ExternalLink size={11} />
            Receipt
          </a>
        )}
      </div>
    </article>
  );
}
