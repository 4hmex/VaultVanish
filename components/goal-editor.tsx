"use client";

import { useCallback, useEffect, useRef } from "react";
import { Plus, X } from "lucide-react";
import { saveGoal } from "@/app/actions";
import { DateField, FormCloseOnSuccess, MoneyInput, SubmitButton } from "@/components/form-fields";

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
  const closeDialog = useCallback(() => ref.current?.close(), []);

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
          if (e.target === ref.current) closeDialog();
        }}
        className="m-auto mb-0 w-full max-w-[540px] max-h-[92dvh] overflow-y-auto rounded-t-2xl border border-white/[.11] bg-[#0e1419] p-0 text-[#f4f6f4] shadow-2xl backdrop:bg-black/75 backdrop:backdrop-blur-sm sm:mb-auto sm:w-[min(94vw,540px)] sm:rounded-2xl"
      >
        <div className="flex items-center justify-between border-b border-white/[.08] px-5 py-4">
          <div>
            <p className="eyebrow mb-1">Money set aside</p>
            <h2 id="goal-title" className="text-lg font-bold tracking-tight">
              {goal ? "Edit savings goal" : "Create a savings goal"}
            </h2>
          </div>
          <button type="button" className="rounded-lg p-2 text-[#9aa5a2] hover:bg-white/5 hover:text-white" aria-label="Close goal form" onClick={closeDialog}>
            <X size={17} />
          </button>
        </div>
        <form action={saveGoal} className="space-y-4 p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
          <FormCloseOnSuccess onDone={closeDialog} />
          {goal?.id && <input type="hidden" name="id" value={goal.id} />}
          <label className="block">
            <span className="label">Goal name</span>
            <input className="field" name="name" defaultValue={goal?.name} maxLength={100} placeholder="e.g. Emergency fund" required />
          </label>
          <div className="grid gap-4 sm:grid-cols-2">
            <label>
              <span className="label">Target amount (INR)</span>
              <MoneyInput
                name="target"
                min="0.01"
                step="0.01"
                placeholder="0.00"
                defaultValue={goal?.target_paise ? Number(goal.target_paise) / 100 : ""}
                required
              />
            </label>
            <label>
              <span className="label">Currently saved (INR)</span>
              <MoneyInput
                name="current"
                min="0"
                step="0.01"
                placeholder="0.00"
                defaultValue={goal?.current_paise ? Number(goal.current_paise) / 100 : 0}
                required
              />
            </label>
            <label className="sm:col-span-2">
              <span className="label">Target date</span>
              <DateField name="target_date" defaultValue={goal?.target_date ?? ""} aria-label="Goal target date" />
            </label>
          </div>
          <label className="block">
            <span className="label">Description</span>
            <textarea className="field min-h-20" name="description" maxLength={2000} defaultValue={goal?.description} />
          </label>
          <div className="flex justify-end gap-2 border-t border-white/[.07] pt-4">
            <button type="button" className="btn btn-ghost" onClick={closeDialog}>
              Cancel
            </button>
            <SubmitButton pendingText="Saving…">Save goal</SubmitButton>
          </div>
        </form>
      </dialog>
    </>
  );
}
