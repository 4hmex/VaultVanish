"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Plus, X } from "lucide-react";
import { saveBudget } from "@/app/actions";
import { DateField, FormCloseOnSuccess, MoneyInput, SubmitButton } from "@/components/form-fields";

type Category = { id: string; name: string };
type Budget = {
  id?: string;
  category_id?: string | null;
  label?: string;
  period?: string;
  start_date?: string;
  end_date?: string;
  target_paise?: number | string;
};

function getBounds(period: string) {
  const date = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date());
  if (period === "daily") return { start: date, end: date };
  const d = new Date(`${date}T12:00:00Z`);
  if (period === "weekly") {
    const monday = (d.getUTCDay() + 6) % 7;
    const start = new Date(d);
    start.setUTCDate(d.getUTCDate() - monday);
    const end = new Date(start);
    end.setUTCDate(start.getUTCDate() + 6);
    return { start: start.toISOString().slice(0, 10), end: end.toISOString().slice(0, 10) };
  }
  const [y, m] = date.split("-").map(Number);
  return {
    start: `${y}-${String(m).padStart(2, "0")}-01`,
    end: `${y}-${String(m).padStart(2, "0")}-${new Date(Date.UTC(y, m, 0)).getUTCDate()}`,
  };
}

export function BudgetEditor({
  categories,
  budget,
  openOnMount = false,
  defaultCategoryId = "",
}: {
  categories: Category[];
  budget?: Budget;
  openOnMount?: boolean;
  defaultCategoryId?: string;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const initialPeriod = budget?.period ?? "monthly";
  const initialCategory = budget?.category_id ?? defaultCategoryId;
  const initialBounds = getBounds(initialPeriod);

  const [period, setPeriod] = useState(initialPeriod);
  const [categoryId, setCategoryId] = useState(initialCategory);
  const [startDate, setStartDate] = useState(budget?.start_date ?? initialBounds.start);
  const [endDate, setEndDate] = useState(budget?.end_date ?? initialBounds.end);
  const [label, setLabel] = useState(() => {
    if (budget?.label) return budget.label;
    const catName = categories.find((c) => c.id === initialCategory)?.name;
    return catName ? `${catName} budget` : "Overall budget";
  });
  const [labelEdited, setLabelEdited] = useState(Boolean(budget?.label));

  useEffect(() => {
    if (openOnMount) ref.current?.showModal();
  }, [openOnMount]);

  const closeDialog = useCallback(() => ref.current?.close(), []);

  function handlePeriodChange(nextPeriod: string) {
    setPeriod(nextPeriod);
    if (!budget?.id) {
      const bounds = getBounds(nextPeriod);
      setStartDate(bounds.start);
      setEndDate(bounds.end);
    }
  }

  function handleCategoryChange(nextCategoryId: string) {
    setCategoryId(nextCategoryId);
    if (!labelEdited) {
      const catName = categories.find((c) => c.id === nextCategoryId)?.name;
      setLabel(catName ? `${catName} budget` : "Overall budget");
    }
  }

  return (
    <>
      <button type="button" className="btn btn-primary" onClick={() => ref.current?.showModal()}>
        <Plus size={15} />
        {budget ? "Edit budget" : "Create budget"}
      </button>
      <dialog
        ref={ref}
        aria-labelledby="budget-title"
        onClick={(e) => {
          if (e.target === ref.current) closeDialog();
        }}
        className="m-auto mb-0 w-full max-w-[560px] max-h-[92dvh] overflow-y-auto rounded-t-2xl border border-white/[.11] bg-[#0e1419] p-0 text-[#f4f6f4] shadow-2xl backdrop:bg-black/75 backdrop:backdrop-blur-sm sm:mb-auto sm:w-[min(94vw,560px)] sm:rounded-2xl"
      >
        <div className="flex items-center justify-between border-b border-white/[.08] px-5 py-4">
          <div>
            <p className="eyebrow mb-1">Spending limit</p>
            <h2 id="budget-title" className="text-lg font-bold tracking-tight">
              {budget ? "Edit budget" : "Create a budget"}
            </h2>
          </div>
          <button type="button" className="rounded-lg p-2 text-[#9aa5a2] hover:bg-white/5 hover:text-white" aria-label="Close budget form" onClick={closeDialog}>
            <X size={17} />
          </button>
        </div>
        <form action={saveBudget} className="space-y-4 p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
          <FormCloseOnSuccess onDone={closeDialog} />
          {budget?.id && <input type="hidden" name="id" value={budget.id} />}
          <label className="block">
            <span className="label">Budget name</span>
            <input
              className="field"
              name="label"
              value={label}
              onChange={(e) => {
                setLabel(e.target.value);
                setLabelEdited(true);
              }}
              maxLength={80}
              required
            />
          </label>
          <div className="grid gap-4 sm:grid-cols-2">
            <label>
              <span className="label">Budget scope</span>
              <select name="category_id" className="field" value={categoryId} onChange={(e) => handleCategoryChange(e.target.value)}>
                <option value="">Overall spending</option>
                {categories.map((c) => (
                  <option value={c.id} key={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              <span className="label">Frequency</span>
              <select name="period" className="field" value={period} onChange={(e) => handlePeriodChange(e.target.value)}>
                {["daily", "weekly", "monthly"].map((x) => (
                  <option key={x} value={x}>
                    {x[0].toUpperCase() + x.slice(1)}
                  </option>
                ))}
              </select>
            </label>
            <label>
              <span className="label">Starts</span>
              <DateField name="start_date" value={startDate} onChange={(e) => setStartDate(e.target.value)} aria-label="Budget start date" required />
            </label>
            <label>
              <span className="label">Ends</span>
              <DateField name="end_date" value={endDate} onChange={(e) => setEndDate(e.target.value)} aria-label="Budget end date" required />
            </label>
          </div>
          <label className="block">
            <span className="label">Target amount (INR)</span>
            <MoneyInput
              name="amount"
              min="0.01"
              step="0.01"
              placeholder="0.00"
              defaultValue={budget?.target_paise ? Number(budget.target_paise) / 100 : ""}
              required
            />
          </label>
          <div className="flex justify-end gap-2 border-t border-white/[.07] pt-4">
            <button type="button" className="btn btn-ghost" onClick={closeDialog}>
              Cancel
            </button>
            <SubmitButton pendingText="Saving…">Save budget</SubmitButton>
          </div>
        </form>
      </dialog>
    </>
  );
}
