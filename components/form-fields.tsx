"use client";

import { useEffect, useRef, useState } from "react";
import { useFormStatus } from "react-dom";
import { CalendarDays, Clock3, Loader2 } from "lucide-react";

export function MoneyInput({
  className = "",
  shellClassName = "",
  ...props
}: React.InputHTMLAttributes<HTMLInputElement> & { shellClassName?: string }) {
  return (
    <div className={`input-shell ${shellClassName}`}>
      <span
        aria-hidden="true"
        className="flex shrink-0 select-none items-center justify-center border-r border-white/[.09] bg-white/[.04] px-3 text-xs font-semibold text-[#84e4c0]"
      >
        ₹
      </span>
      <input
        {...props}
        type="number"
        inputMode="decimal"
        className={`input-shell-input tabular-nums ${className}`}
      />
    </div>
  );
}

export function DateField({
  className = "",
  shellClassName = "",
  ...props
}: React.InputHTMLAttributes<HTMLInputElement> & { shellClassName?: string }) {
  const ref = useRef<HTMLInputElement>(null);
  const [hasDate, setHasDate] = useState(Boolean(props.value || props.defaultValue));
  const isEmpty = props.value !== undefined ? !props.value : !hasDate;

  function openPicker() {
    const el = ref.current;
    if (!el) return;
    el.focus();
    try {
      (el as HTMLInputElement & { showPicker?: () => void }).showPicker?.();
    } catch {
      /* ignore if browser disallows showPicker */
    }
  }

  return (
    <div className={`input-shell date-input-shell ${shellClassName}`}>
      <input
        ref={ref}
        {...props}
        onChange={(event) => {
          setHasDate(Boolean(event.currentTarget.value));
          props.onChange?.(event);
        }}
        onClick={(event) => {
          props.onClick?.(event);
          openPicker();
        }}
        type="date"
        className={`input-shell-input picker-input tabular-nums ${isEmpty ? "date-empty" : ""} ${className}`}
      />
      {isEmpty && <span aria-hidden="true" className="date-placeholder">Choose a date</span>}
      <button
        type="button"
        onClick={openPicker}
        tabIndex={-1}
        aria-label={props["aria-label"] ? `Open calendar for ${props["aria-label"]}` : "Open calendar"}
        className="flex w-10 shrink-0 cursor-pointer items-center justify-center border-l border-white/[.09] bg-white/[.04] text-[#83e3be] transition hover:bg-[#79e4bd]/15 hover:text-[#aef5db]"
      >
        <CalendarDays size={15} />
      </button>
    </div>
  );
}

export function MonthField({
  className = "",
  shellClassName = "",
  ...props
}: React.InputHTMLAttributes<HTMLInputElement> & { shellClassName?: string }) {
  const ref = useRef<HTMLInputElement>(null);

  function openPicker() {
    const el = ref.current;
    if (!el) return;
    el.focus();
    try {
      (el as HTMLInputElement & { showPicker?: () => void }).showPicker?.();
    } catch {
      /* ignore */
    }
  }

  return (
    <div className={`input-shell ${shellClassName}`}>
      <input
        ref={ref}
        {...props}
        type="month"
        className={`input-shell-input picker-input tabular-nums ${className}`}
      />
      <button
        type="button"
        onClick={openPicker}
        tabIndex={-1}
        aria-label="Open month picker"
        className="flex w-10 shrink-0 cursor-pointer items-center justify-center border-l border-white/[.09] bg-white/[.04] text-[#83e3be] transition hover:bg-[#79e4bd]/15 hover:text-[#aef5db]"
      >
        <CalendarDays size={15} />
      </button>
    </div>
  );
}

export function TimeField({
  className = "",
  shellClassName = "",
  ...props
}: React.InputHTMLAttributes<HTMLInputElement> & { shellClassName?: string }) {
  const ref = useRef<HTMLInputElement>(null);

  function openPicker() {
    const el = ref.current;
    if (!el) return;
    el.focus();
    try {
      (el as HTMLInputElement & { showPicker?: () => void }).showPicker?.();
    } catch {
      /* ignore */
    }
  }

  return (
    <div className={`input-shell ${shellClassName}`}>
      <input
        ref={ref}
        {...props}
        type="time"
        className={`input-shell-input picker-input tabular-nums ${className}`}
      />
      <button
        type="button"
        onClick={openPicker}
        tabIndex={-1}
        aria-label="Open time picker"
        className="flex w-10 shrink-0 cursor-pointer items-center justify-center border-l border-white/[.09] bg-white/[.04] text-[#83e3be] transition hover:bg-[#79e4bd]/15 hover:text-[#aef5db]"
      >
        <Clock3 size={15} />
      </button>
    </div>
  );
}

export function SubmitButton({
  children,
  pendingText = "Saving…",
  className = "btn btn-primary",
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { pendingText?: string }) {
  const { pending } = useFormStatus();
  return (
    <button {...props} type={props.type ?? "submit"} disabled={pending || props.disabled} className={className}>
      {pending ? (
        <>
          <Loader2 size={14} className="animate-spin" />
          {pendingText}
        </>
      ) : (
        children
      )}
    </button>
  );
}

export function FormCloseOnSuccess({ onDone }: { onDone: () => void }) {
  const { pending } = useFormStatus();
  const wasPending = useRef(false);

  useEffect(() => {
    if (pending) {
      wasPending.current = true;
    } else if (wasPending.current) {
      wasPending.current = false;
      onDone();
    }
  }, [pending, onDone]);

  return null;
}
