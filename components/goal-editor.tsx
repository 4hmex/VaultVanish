"use client";

import { useEffect, useRef } from "react";
import { Plus, X } from "lucide-react";
import { saveGoal } from "@/app/actions";

type Goal = {
  id?: string;
  name?: string;
  target_paise?: number | string;
  current_paise?: number | string;
  target_date?: string | null;
  description?: string;
};

export function GoalEditor({ goal, openOnMount = false }: { goal?: Goal; openOnMount?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (openOnMount) ref.current?.showModal();
  }, [openOnMount]);

  return (
    <>
      <button type="button" className="btn btn-primary" onClick={() => ref.current?.showModal()}>
        <Plus size={15} />
        {goal ? "Edit goal" : "Create savings goal"}
      </button>
      <dialog
        ref={ref}
        aria-labelledby="goal-title"
        onClick={(e) => {
          if (e.target === ref.current) ref.current?.close();
        }}
        className="m-auto mb-0 w-full max-w-[540px] max-h-[92dvh] overflow-y-auto rounded-t-2xl border border-white/10 bg-[#101519] p-0 text-[#f4f6f4] shadow-2xl backdrop:bg-black/70 backdrop:backdrop-blur-sm sm:mb-auto sm:w-[min(94vw,540px)] sm:rounded-2xl"
      >
        <div className="flex items-center justify-between border-b border-white/[.07] px-5 py-4">
          <div>
            <p className="eyebrow mb-1">Money set aside</p>
            <h2 id="goal-title" className="text-lg font-semibold">
              {goal ? "Edit savings goal" : "Create a savings goal"}
            </h2>
          </div>
          <button type="button" className="rounded-lg p-2 text-[#9aa5a2]" aria-label="Close goal form" onClick={() => ref.current?.close()}>
            <X size={17} />
          </button>
        </div>
        <form action={saveGoal} className="space-y-4 p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
          {goal?.id && <input type="hidden" name="id" value={goal.id} />}
          <label className="block">
            <span className="label">Goal name</span>
            <input className="field" name="name" defaultValue={goal?.name} maxLength={100} placeholder="e.g. Emergency fund" required />
          </label>
          <div className="grid gap-4 sm:grid-cols-2">
            <label>
              <span className="label">Target amount (INR)</span>
              <input
                className="field"
                type="number"
                name="target"
                min="0.01"
                step="0.01"
                inputMode="decimal"
                defaultValue={goal?.target_paise ? Number(goal.target_paise) / 100 : ""}
                required
              />
            </label>
            <label>
              <span className="label">Currently saved (INR)</span>
              <input
                className="field"
                type="number"
                name="current"
                min="0"
                step="0.01"
                inputMode="decimal"
                defaultValue={goal?.current_paise ? Number(goal.current_paise) / 100 : 0}
                required
              />
            </label>
            <label>
              <span className="label">Target date</span>
              <input className="field" type="date" name="target_date" defaultValue={goal?.target_date ?? ""} />
            </label>
          </div>
          <label className="block">
            <span className="label">Description</span>
            <textarea className="field min-h-20" name="description" maxLength={2000} defaultValue={goal?.description} />
          </label>
          <div className="flex justify-end gap-2">
            <button type="button" className="btn btn-ghost" onClick={() => ref.current?.close()}>
              Cancel
            </button>
            <button className="btn btn-primary">Save goal</button>
          </div>
        </form>
      </dialog>
    </>
  );
}
