"use client";

import Link from "next/link";
import { ArrowDownRight, ArrowUpRight, Inbox, Search } from "lucide-react";
import { MotionSurface } from "@/components/motion-surface";

export function PageHeading({
  eyebrow,
  title,
  description,
  action,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="mb-6 flex flex-col gap-4 sm:mb-8 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        {eyebrow && <p className="eyebrow mb-2">{eyebrow}</p>}
        <h1 className="text-[24px] font-semibold tracking-[-.035em] text-[#f1f4f2] sm:text-[32px]">{title}</h1>
        {description && <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-[#86918e]">{description}</p>}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}

export function StatCard({
  label,
  value,
  sub,
  trend,
  icon,
}: {
  label: string;
  value: string;
  sub?: string;
  trend?: number | null;
  icon?: React.ReactNode;
}) {
  return (
    <MotionSurface className="panel stat-glow min-w-0 p-3.5 sm:p-5">
      <div className="flex items-start justify-between gap-2">
        <p className="min-w-0 text-[11px] font-medium leading-snug text-[#929e9b] sm:text-xs">{label}</p>
        {icon && <span className="shrink-0 rounded-lg border border-white/[.07] bg-white/[.025] p-1.5 text-[#80dbbb] sm:p-2">{icon}</span>}
      </div>
      <p className="mt-3 truncate text-lg font-semibold tracking-[-.03em] text-[#f0f4f2] sm:mt-4 sm:text-[25px]">{value}</p>
      <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[10px] leading-snug text-[#7d8885] sm:mt-2 sm:text-[11px]">
        {trend !== undefined && trend !== null && (
          <span className={`inline-flex items-center font-medium ${trend > 0 ? "text-[#ef9a91]" : "text-[#83dfbc]"}`}>
            {trend > 0 ? <ArrowUpRight size={13} /> : <ArrowDownRight size={13} />} {Math.abs(trend).toFixed(0)}%
          </span>
        )}
        <span className="min-w-0">{sub}</span>
      </div>
    </MotionSurface>
  );
}

export function EmptyState({
  title,
  description,
  href,
  actionLabel,
}: {
  title: string;
  description: string;
  href?: string;
  actionLabel?: string;
}) {
  return (
    <div className="flex min-h-48 flex-col items-center justify-center rounded-2xl border border-dashed border-white/[.1] bg-white/[.012] px-5 py-8 text-center">
      <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-full border border-white/[.08] bg-white/[.025] text-[#8ea099]">
        <Inbox size={17} />
      </div>
      <p className="text-sm font-medium text-[#dce4e0]">{title}</p>
      <p className="mt-1 max-w-md text-xs leading-relaxed text-[#7e8986]">{description}</p>
      {href && (
        <Link className="btn btn-primary mt-4" href={href}>
          {actionLabel ?? "Get started"}
        </Link>
      )}
    </div>
  );
}

export function Flash({ success, error }: { success?: string; error?: string }) {
  const message = success ?? error;
  if (!message) return null;
  return (
    <div
      role={error ? "alert" : "status"}
      className={`mb-5 rounded-xl border px-4 py-3 text-sm ${
        error ? "border-[#f4877a]/20 bg-[#411d1b]/35 text-[#ffb9ae]" : "border-[#7ee3be]/20 bg-[#1c3b31]/40 text-[#a7eed4]"
      }`}
    >
      {message}
    </div>
  );
}

export function ConfirmButton({
  children,
  message,
  className = "btn btn-danger",
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { message: string }) {
  return (
    <button
      {...props}
      type={props.type ?? "submit"}
      className={className}
      onClick={(event) => {
        if (!window.confirm(message)) {
          event.preventDefault();
          event.stopPropagation();
        }
        props.onClick?.(event);
      }}
    >
      {children}
    </button>
  );
}

export function FilterSearch({ placeholder = "Search transactions", defaultValue }: { placeholder?: string; defaultValue?: string }) {
  return (
    <label className="relative block">
      <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#74807d]" />
      <input className="field pl-9" type="search" placeholder={placeholder} name="q" defaultValue={defaultValue} />
    </label>
  );
}
