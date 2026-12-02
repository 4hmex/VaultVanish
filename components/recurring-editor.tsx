"use client";

import { useCallback, useEffect, useRef } from "react";
import { Plus, X } from "lucide-react";
import { saveRecurring } from "@/app/actions";
import { DateField, FormCloseOnSuccess, MoneyInput, SubmitButton } from "@/components/form-fields";

type Category = { id: string; name: string };
type Schedule = {
  id?: string;
  title?: string;
  category_id?: string;
  amount_paise?: number | string;
  frequency?: string;
  next_due_on?: string;
  end_date?: string | null;
  payment_method?: string;
  notes?: string;
  auto_record?: boolean;
};

export function RecurringEditor({
  categories,
  schedule,
  openOnMount = false,
}: {
  categories: Category[];
  schedule?: Schedule;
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
        {schedule ? "Edit schedule" : "Add recurring expense"}
      </button>
      <dialog
        ref={ref}
        aria-labelledby="recurring-title"
        onClick={(e) => {
          if (e.target === ref.current) closeDialog();
        }}
        className="m-auto mb-0 w-full max-w-[590px] max-h-[92dvh] overflow-y-auto rounded-t-2xl border border-white/[.11] bg-[#0e1419] p-0 text-[#f4f6f4] shadow-2xl backdrop:bg-black/75 backdrop:backdrop-blur-sm sm:mb-auto sm:w-[min(94vw,590px)] sm:rounded-2xl"
      >
        <div className="flex items-center justify-between border-b border-white/[.08] px-5 py-4">
          <div>
            <p className="eyebrow mb-1">Scheduled payment</p>
            <h2 id="recurring-title" className="text-lg font-bold tracking-tight">
              {schedule ? "Edit schedule" : "Create recurring expense"}
            </h2>
          </div>
          <button type="button" className="rounded-lg p-2 text-[#9aa5a2] hover:bg-white/5 hover:text-white" aria-label="Close schedule form" onClick={closeDialog}>
            <X size={17} />
          </button>
        </div>
        <form action={saveRecurring} className="space-y-4 p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
          <FormCloseOnSuccess onDone={closeDialog} />
          {schedule?.id && <input type="hidden" name="id" value={schedule.id} />}
          <label className="block">
            <span className="label">Payment title</span>
            <input className="field" name="title" defaultValue={schedule?.title} maxLength={120} required />
          </label>
          <div className="grid gap-4 sm:grid-cols-2">
            <label>
              <span className="label">Amount (INR)</span>
              <MoneyInput
                name="amount"
                min="0.01"
                step="0.01"
                placeholder="0.00"
                defaultValue={schedule?.amount_paise ? Number(schedule.amount_paise) / 100 : ""}
                required
              />
            </label>
            <label>
              <span className="label">Category</span>
              <select className="field" name="category_id" defaultValue={schedule?.category_id ?? categories[0]?.id} required>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              <span className="label">Frequency</span>
              <select className="field" name="frequency" defaultValue={schedule?.frequency ?? "monthly"}>
                {["daily", "weekly", "monthly", "yearly"].map((x) => (
                  <option key={x} value={x}>
                    {x[0].toUpperCase() + x.slice(1)}
                  </option>
                ))}
              </select>
            </label>
            <label>
              <span className="label">Next due date</span>
              <DateField name="next_due_on" defaultValue={schedule?.next_due_on ?? today} aria-label="Next due date" required />
            </label>
            <label>
              <span className="label">End date (optional)</span>
              <DateField name="end_date" defaultValue={schedule?.end_date ?? ""} aria-label="Schedule end date" />
            </label>
            <label>
              <span className="label">Payment method</span>
              <select className="field" name="payment_method" defaultValue={schedule?.payment_method ?? "UPI"}>
                {["UPI", "Cash", "Credit Card", "Debit Card", "Net Banking", "Wallet", "Other"].map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
            </label>
          </div>
          <label className="block">
            <span className="label">Notes</span>
            <textarea className="field min-h-16" name="notes" maxLength={1000} defaultValue={schedule?.notes} />
          </label>
          <input type="hidden" name="auto_record" value="no" />
          <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-[#dfba6c]/20 bg-[#3d321b]/20 p-3">
            <input className="mt-1 h-4 w-4 accent-[#80e6c1]" type="checkbox" name="auto_record" value="yes" defaultChecked={schedule?.auto_record} />
            <span>
              <span className="block text-xs font-semibold text-[#e8d7a8]">Allow automatic expense recording</span>
              <span className="mt-1 block text-[11px] leading-4 text-[#b1a783]">
                When enabled and the scheduled job is configured, this payment may be recorded automatically on its due date. Otherwise, you will confirm each payment yourself.
              </span>
            </span>
          </label>
          <div className="flex justify-end gap-2 border-t border-white/[.07] pt-4">
            <button type="button" className="btn btn-ghost" onClick={closeDialog}>
              Cancel
            </button>
            <SubmitButton pendingText="Saving…">Save schedule</SubmitButton>
          </div>
        </form>
      </dialog>
    </>
  );
}
