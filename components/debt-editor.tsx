"use client";

import { useCallback, useEffect, useRef } from "react";
import { Plus, X } from "lucide-react";
import { saveDebt } from "@/app/actions";
import { DateField, FormCloseOnSuccess, MoneyInput, SubmitButton } from "@/components/form-fields";

type Debt = {
  id?: string;
  direction?: "lent" | "borrowed";
  person_name?: string;
  principal_paise?: number | string;
  transaction_date?: string;
  expected_repayment_date?: string | null;
  notes?: string;
};

export function DebtEditor({
  debt,
  direction = "lent",
  openOnMount = false,
}: {
  debt?: Debt;
  direction?: "lent" | "borrowed";
  openOnMount?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (openOnMount) ref.current?.showModal();
  }, [openOnMount]);
  const closeDialog = useCallback(() => ref.current?.close(), []);
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date());

  return (
    <>
      <button type="button" className="btn btn-primary" onClick={() => ref.current?.showModal()}>
        <Plus size={15} />
        {debt ? "Edit record" : direction === "lent" ? "Record money lent" : "Record money borrowed"}
      </button>
      <dialog
        ref={ref}
        aria-labelledby="debt-editor-title"
        onClick={(e) => {
          if (e.target === ref.current) closeDialog();
        }}
        className="m-auto mb-0 w-full max-w-[560px] max-h-[92dvh] overflow-y-auto rounded-t-2xl border border-white/[.11] bg-[#0e1419] p-0 text-[#f4f6f4] shadow-2xl backdrop:bg-black/75 backdrop:backdrop-blur-sm sm:mb-auto sm:w-[min(94vw,560px)] sm:rounded-2xl"
      >
        <div className="flex items-start justify-between border-b border-white/[.08] px-5 py-4">
          <div>
            <p className="eyebrow mb-1">Separate debt ledger</p>
            <h2 id="debt-editor-title" className="text-lg font-bold tracking-tight">
              {debt ? "Edit debt record" : direction === "lent" ? "Money lent" : "Money borrowed"}
            </h2>
          </div>
          <button type="button" className="rounded-lg p-2 text-[#9aa5a2] hover:bg-white/5 hover:text-white" onClick={closeDialog} aria-label="Close debt form">
            <X size={17} />
          </button>
        </div>
        <form action={saveDebt} className="space-y-4 p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
          <FormCloseOnSuccess onDone={closeDialog} />
          {debt?.id && <input type="hidden" name="id" value={debt.id} />}
          <input type="hidden" name="direction" value={debt?.direction ?? direction} />
          <div className="grid gap-4 sm:grid-cols-2">
            <label>
              <span className="label">Person</span>
              <input className="field" name="person_name" defaultValue={debt?.person_name} maxLength={120} placeholder="Name" required />
            </label>
            <label>
              <span className="label">Principal (INR)</span>
              <MoneyInput
                name="principal"
                min="0.01"
                step="0.01"
                placeholder="0.00"
                defaultValue={debt?.principal_paise ? Number(debt.principal_paise) / 100 : ""}
                required
              />
            </label>
            <label>
              <span className="label">Date</span>
              <DateField name="transaction_date" defaultValue={debt?.transaction_date ?? today} aria-label="Debt date" required />
            </label>
            <label>
              <span className="label">Expected repayment</span>
              <DateField name="expected_repayment_date" defaultValue={debt?.expected_repayment_date ?? ""} aria-label="Expected repayment date" />
            </label>
          </div>
          <label className="block">
            <span className="label">Notes</span>
            <textarea className="field min-h-20" name="notes" maxLength={2000} defaultValue={debt?.notes} />
          </label>
          <div className="flex justify-end gap-2 border-t border-white/[.07] pt-4">
            <button type="button" className="btn btn-ghost" onClick={closeDialog}>
              Cancel
            </button>
            <SubmitButton pendingText="Saving…">Save debt record</SubmitButton>
          </div>
        </form>
      </dialog>
    </>
  );
}
