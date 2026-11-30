"use client";

import { useEffect, useRef, useState } from "react";
import { Plus, X } from "lucide-react";
import { saveBudget } from "@/app/actions";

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
          if (e.target === ref.current) ref.current?.close();
        }}
        className="m-auto mb-0 w-full max-w-[560px] max-h-[92dvh] overflow-y-auto rounded-t-2xl border border-white/10 bg-[#101519] p-0 text-[#f4f6f4] shadow-2xl backdrop:bg-black/70 backdrop:backdrop-blur-sm sm:mb-auto sm:w-[min(94vw,560px)] sm:rounded-2xl"
      >
        <div className="flex items-center justify-between border-b border-white/[.07] px-5 py-4">
          <div>
            <p className="eyebrow mb-1">Spending limit</p>
            <h2 id="budget-title" className="text-lg font-semibold">
              {budget ? "Edit budget" : "Create a budget"}
            </h2>
          </div>
          <button type="button" className="rounded-lg p-2 text-[#9aa5a2]" aria-label="Close budget form" onClick={() => ref.current?.close()}>
            <X size={17} />
          </button>
        </div>
        <form action={saveBudget} className="space-y-4 p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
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
              <input type="date" className="field" name="start_date" value={startDate} onChange={(e) => setStartDate(e.target.value)} required />
            </label>
            <label>
              <span className="label">Ends</span>
              <input type="date" className="field" name="end_date" value={endDate} onChange={(e) => setEndDate(e.target.value)} required />
            </label>
          </div>
          <label className="block">
            <span className="label">Target amount (INR)</span>
            <input
              className="field"
              type="number"
              inputMode="decimal"
              name="amount"
              min="0.01"
              step="0.01"
              defaultValue={budget?.target_paise ? Number(budget.target_paise) / 100 : ""}
              required
            />
          </label>
          <div className="flex justify-end gap-2">
            <button type="button" className="btn btn-ghost" onClick={() => ref.current?.close()}>
              Cancel
            </button>
            <button className="btn btn-primary">Save budget</button>
          </div>
        </form>
      </dialog>
    </>
  );
}
