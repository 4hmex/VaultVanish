"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useFormStatus } from "react-dom";
import { Check, Loader2, Plus, X } from "lucide-react";
import { quickCreateCategory, saveExpense } from "@/app/actions";

type Category = { id: string; name: string; color: string; is_archived?: boolean };
type Expense = {
  id?: string;
  title?: string;
  amount_paise?: number | string;
  category_id?: string;
  transaction_date?: string;
  transaction_time?: string;
  payment_method?: string;
  description?: string;
};

const QUICK_ICONS = ["circle", "utensils", "train-front", "shopping-bag", "coffee", "car", "gift", "briefcase", "sparkles"];

function SubmitExpenseButton({ isEdit }: { isEdit: boolean }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending} className="btn btn-primary disabled:opacity-70">
      {pending ? (
        <>
          <Loader2 size={15} className="animate-spin" />
          Saving…
        </>
      ) : isEdit ? (
        "Update expense"
      ) : (
        "Save expense"
      )}
    </button>
  );
}

export function ExpenseEditor({
  categories: initialCategories,
  expense,
  openOnMount = false,
  returnTo = "/expenses",
  closeHref,
  hideTrigger = false,
  floatingTrigger = false,
}: {
  categories: Category[];
  expense?: Expense;
  openOnMount?: boolean;
  returnTo?: string;
  closeHref?: string;
  hideTrigger?: boolean;
  floatingTrigger?: boolean;
}) {
  const router = useRouter();
  const dialog = useRef<HTMLDialogElement>(null);
  const [isOpen, setIsOpen] = useState(openOnMount);
  const [createdCategories, setCreatedCategories] = useState<Category[]>([]);
  const [selectedCategoryId, setSelectedCategoryId] = useState<string>(
    expense?.category_id ?? initialCategories.find((c) => !c.is_archived)?.id ?? initialCategories[0]?.id ?? "",
  );
  const [showQuickCat, setShowQuickCat] = useState(false);
  const [newCatName, setNewCatName] = useState("");
  const [newCatColor, setNewCatColor] = useState("#79e4bd");
  const [newCatIcon, setNewCatIcon] = useState("circle");
  const [catError, setCatError] = useState<string | null>(null);
  const [creatingCat, setCreatingCat] = useState(false);

  const categories = [
    ...initialCategories,
    ...createdCategories.filter((extra) => !initialCategories.some((base) => base.id === extra.id)),
  ];

  useEffect(() => {
    const el = dialog.current;
    if (!el) return;
    if (isOpen && !el.open) el.showModal();
    else if (!isOpen && el.open) el.close();
  }, [isOpen]);

  function openModal() {
    setShowQuickCat(false);
    setCatError(null);
    setIsOpen(true);
  }

  function closeModal() {
    setIsOpen(false);
    if (closeHref) router.replace(closeHref);
  }

  async function handleCreateCategory() {
    if (!newCatName.trim()) {
      setCatError("Enter a category name.");
      return;
    }
    setCreatingCat(true);
    setCatError(null);
    const res = await quickCreateCategory({ name: newCatName.trim(), color: newCatColor, icon: newCatIcon });
    setCreatingCat(false);
    if (res.error || !res.category) {
      setCatError(res.error ?? "Could not create category.");
      return;
    }
    setCreatedCategories((prev) => [...prev, res.category!]);
    setSelectedCategoryId(res.category.id);
    setNewCatName("");
    setShowQuickCat(false);
  }

  const amount = expense?.amount_paise ? Number(expense.amount_paise) / 100 : "";
  const date = expense?.transaction_date ?? new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date());
  const time =
    expense?.transaction_time?.slice(0, 5) ??
    new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Kolkata", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(
      new Date(),
    );
  const enabled = categories.filter((c) => !c.is_archived || c.id === expense?.category_id);

  return (
    <>
      {!hideTrigger &&
        (floatingTrigger ? (
          <button
            type="button"
            onClick={openModal}
            aria-label="Quick add expense"
            className="fixed bottom-[calc(4.6rem+env(safe-area-inset-bottom))] right-4 z-30 flex h-14 w-14 items-center justify-center rounded-full bg-[#80e6c1] text-[#08110e] shadow-[0_8px_30px_rgba(91,209,167,.28)] transition hover:scale-105 active:scale-95 lg:bottom-7 lg:right-8"
          >
            <Plus size={24} />
          </button>
        ) : (
          <button type="button" className="btn btn-primary" onClick={openModal}>
            <Plus size={16} />
            {expense ? "Edit expense" : "Add expense"}
          </button>
        ))}

      <dialog
        ref={dialog}
        aria-labelledby="expense-dialog-title"
        onCancel={(event) => {
          event.preventDefault();
          closeModal();
        }}
        onClick={(event) => {
          if (event.target === dialog.current) closeModal();
        }}
        className="m-auto mb-0 w-full max-w-[620px] max-h-[92dvh] overflow-y-auto rounded-t-2xl border border-white/[.1] bg-[#101519] p-0 text-[#f4f6f4] shadow-[0_40px_120px_rgba(0,0,0,.75)] backdrop:bg-black/70 backdrop:backdrop-blur-sm sm:mb-auto sm:w-[min(94vw,620px)] sm:rounded-2xl"
      >
        <div className="sticky top-0 z-10 flex items-start justify-between border-b border-white/[.07] bg-[#101519]/95 px-5 py-4 backdrop-blur sm:px-7">
          <div>
            <p className="eyebrow mb-1">Transaction record</p>
            <h2 id="expense-dialog-title" className="text-lg font-semibold sm:text-xl">
              {expense ? "Edit expense" : "Add an expense"}
            </h2>
          </div>
          <button type="button" className="rounded-lg p-2 text-[#9aa5a2] hover:bg-white/5" onClick={closeModal} aria-label="Close expense form">
            <X size={18} />
          </button>
        </div>

        <form
          action={saveExpense}
          encType="multipart/form-data"
          onSubmit={() => setIsOpen(false)}
          className="space-y-4 p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:p-7"
        >
          {expense?.id && <input type="hidden" name="id" value={expense.id} />}
          <input type="hidden" name="return_to" value={returnTo} />

          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block">
              <span className="label">Amount (INR)</span>
              <div className="relative">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-[#82908b]">₹</span>
                <input
                  className="field pl-8"
                  name="amount"
                  type="number"
                  inputMode="decimal"
                  min="0.01"
                  step="0.01"
                  placeholder="0.00"
                  defaultValue={amount}
                  required
                />
              </div>
            </label>
            <label className="block">
              <span className="label">Transaction title</span>
              <input
                className="field"
                name="title"
                maxLength={120}
                placeholder="e.g. Lunch with team"
                defaultValue={expense?.title}
                required
              />
            </label>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div className="sm:col-span-1">
              <label className="block">
                <span className="label">Category</span>
                <select
                  className="field"
                  name="category_id"
                  value={selectedCategoryId}
                  onChange={(e) => setSelectedCategoryId(e.target.value)}
                  required
                >
                  {enabled.map((category) => (
                    <option key={category.id} value={category.id}>
                      {category.name}
                    </option>
                  ))}
                </select>
              </label>
              <button
                type="button"
                onClick={() => {
                  setShowQuickCat((prev) => !prev);
                  setCatError(null);
                }}
                className="mt-1.5 inline-flex items-center gap-1 text-[11px] text-[#83dfbd] hover:underline"
              >
                <Plus size={12} />
                {showQuickCat ? "Hide category shortcut" : "Quick custom category"}
              </button>
            </div>
            <label className="block">
              <span className="label">Date</span>
              <input className="field" name="transaction_date" type="date" defaultValue={date} required />
            </label>
            <label className="block">
              <span className="label">Time</span>
              <input className="field" name="transaction_time" type="time" defaultValue={time} required />
            </label>
          </div>

          {showQuickCat && (
            <div className="rounded-xl border border-[#80e6c1]/20 bg-[#13221d]/50 p-3.5">
              <p className="mb-2 text-xs font-medium text-[#a5edd1]">New custom category</p>
              {catError && <p className="mb-2 text-[11px] text-[#ffb5ad]">{catError}</p>}
              <div className="grid gap-2 sm:grid-cols-[1fr_72px_130px_auto]">
                <input
                  type="text"
                  className="field !min-h-9 text-xs"
                  placeholder="Category name"
                  maxLength={60}
                  value={newCatName}
                  onChange={(e) => setNewCatName(e.target.value)}
                />
                <input
                  type="color"
                  aria-label="Category colour"
                  className="field !min-h-9 !p-1"
                  value={newCatColor}
                  onChange={(e) => setNewCatColor(e.target.value)}
                />
                <select
                  aria-label="Category icon"
                  className="field !min-h-9 text-xs"
                  value={newCatIcon}
                  onChange={(e) => setNewCatIcon(e.target.value)}
                >
                  {QUICK_ICONS.map((icon) => (
                    <option key={icon} value={icon}>
                      {icon}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  disabled={creatingCat}
                  onClick={handleCreateCategory}
                  className="btn btn-primary !min-h-9 !px-3 !text-xs"
                >
                  {creatingCat ? <Loader2 size={13} className="animate-spin" /> : <Check size={13} />}
                  Add
                </button>
              </div>
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block">
              <span className="label">Payment method</span>
              <select className="field" name="payment_method" defaultValue={expense?.payment_method ?? "UPI"}>
                {["UPI", "Cash", "Credit Card", "Debit Card", "Net Banking", "Wallet", "Other"].map((value) => (
                  <option key={value}>{value}</option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="label">
                Receipt attachment <span className="font-normal text-[#6e7976]">(optional, max 5 MB)</span>
              </span>
              <input
                className="field file:mr-3 file:rounded-lg file:border-0 file:bg-white/[.08] file:px-3 file:py-1.5 file:text-xs"
                type="file"
                name="receipt"
                accept="image/jpeg,image/png,image/webp,application/pdf"
              />
            </label>
          </div>

          <label className="block">
            <span className="label">Notes</span>
            <textarea
              className="field min-h-20 resize-y"
              name="description"
              maxLength={2000}
              placeholder="Add details you’d like to remember"
              defaultValue={expense?.description}
            />
          </label>

          <div className="flex justify-end gap-2 border-t border-white/[.06] pt-4">
            <button type="button" className="btn btn-ghost" onClick={closeModal}>
              Cancel
            </button>
            <SubmitExpenseButton isEdit={Boolean(expense?.id)} />
          </div>
        </form>
      </dialog>
    </>
  );
}
