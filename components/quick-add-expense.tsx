"use client";

import dynamic from "next/dynamic";
import { useState } from "react";
import { Plus } from "lucide-react";

const ExpenseEditor = dynamic(
  () => import("@/components/expense-editor").then((module) => module.ExpenseEditor),
  { ssr: false },
);

type Category = { id: string; name: string; color: string; is_archived?: boolean };

export function QuickAddExpense({ categories, returnTo }: { categories: Category[]; returnTo: string }) {
  const [opened, setOpened] = useState(false);

  return (
    <>
      {!opened ? (
        <button
          type="button"
          onClick={() => setOpened(true)}
          aria-label="Quick add expense"
          className="fixed bottom-[calc(4.6rem+env(safe-area-inset-bottom))] right-4 z-30 flex h-14 w-14 items-center justify-center rounded-full bg-gradient-to-br from-[#89edc8] to-[#63d7ac] text-[#07130e] shadow-[0_12px_32px_rgba(91,209,167,.35)] transition hover:scale-105 active:scale-95 lg:bottom-7 lg:right-8"
        >
          <Plus size={24} />
        </button>
      ) : (
        <ExpenseEditor categories={categories} returnTo={returnTo} openOnMount hideTrigger />
      )}
    </>
  );
}
