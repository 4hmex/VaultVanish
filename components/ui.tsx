"use client";

import Link from "next/link";
import { ArrowDownRight, ArrowUpRight, Inbox, Search } from "lucide-react";
import { MotionSurface } from "@/components/motion-surface";

const ACCENT_MAP = {
  mint: {
    border: "border-[#79e4bd]/18",
    icon: "border-[#79e4bd]/25 bg-[#79e4bd]/12 text-[#8aecc8]",
    glow: "rgba(121, 228, 189, 0.14)",
  },
  sky: {
    border: "border-[#67c6f2]/18",
    icon: "border-[#67c6f2]/25 bg-[#67c6f2]/12 text-[#85d4f7]",
    glow: "rgba(103, 198, 242, 0.14)",
  },
  amber: {
    border: "border-[#f0c26b]/18",
    icon: "border-[#f0c26b]/25 bg-[#f0c26b]/12 text-[#f4cf86]",
    glow: "rgba(240, 194, 107, 0.13)",
  },
  violet: {
    border: "border-[#b49ef7]/18",
    icon: "border-[#b49ef7]/25 bg-[#b49ef7]/12 text-[#c8b7fa]",
    glow: "rgba(180, 158, 247, 0.14)",
  },
  rose: {
    border: "border-[#f2958d]/20",
    icon: "border-[#f2958d]/25 bg-[#f2958d]/12 text-[#f7b1aa]",
    glow: "rgba(242, 149, 141, 0.14)",
  },
} as const;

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
        {eyebrow && (
          <p className="mb-2 inline-flex items-center gap-2 rounded-full border border-[#79e4bd]/20 bg-[#79e4bd]/[.07] px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-[0.16em] text-[#90e8c8]">
            <span className="h-1.5 w-1.5 rounded-full bg-[#79e4bd]" />
            {eyebrow}
          </p>
        )}
        <h1 className="text-[26px] font-bold tracking-[-0.035em] text-[#f4f8f6] sm:text-[34px] sm:leading-[1.12]">{title}</h1>
        {description && <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-[#8d9c98]">{description}</p>}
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
  accent = "mint",
}: {
  label: string;
  value: string;
  sub?: string;
  trend?: number | null;
  icon?: React.ReactNode;
  accent?: keyof typeof ACCENT_MAP;
}) {
  const palette = ACCENT_MAP[accent];
  return (
    <MotionSurface className={`panel stat-glow min-w-0 p-4 sm:p-5 ${palette.border}`}>
      <div style={{ "--stat-glow": palette.glow } as React.CSSProperties}>
        <div className="flex items-start justify-between gap-2">
          <p className="min-w-0 text-[11px] font-semibold uppercase tracking-wider text-[#8e9e9a]">{label}</p>
          {icon && <span className={`shrink-0 rounded-xl border p-1.5 sm:p-2 ${palette.icon}`}>{icon}</span>}
        </div>
        <p className="mt-3 truncate text-lg font-bold tracking-[-0.03em] text-[#f3f8f5] tabular-nums sm:mt-4 sm:text-[26px]">{value}</p>
        <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[11px] leading-snug text-[#83918d]">
          {trend !== undefined && trend !== null && (
            <span
              className={`inline-flex items-center gap-0.5 rounded-full border px-2 py-0.5 text-[10px] font-semibold tabular-nums ${
                trend > 0
                  ? "border-[#ef9a91]/30 bg-[#ef9a91]/12 text-[#f6b1a9]"
                  : "border-[#83dfbc]/30 bg-[#83dfbc]/12 text-[#91ebc7]"
              }`}
            >
              {trend > 0 ? <ArrowUpRight size={11} /> : <ArrowDownRight size={11} />}
              {Math.abs(trend).toFixed(0)}%
            </span>
          )}
          <span className="min-w-0">{sub}</span>
        </div>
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
    <div className="flex min-h-48 flex-col items-center justify-center rounded-2xl border border-dashed border-white/[.14] bg-white/[.02] px-5 py-8 text-center">
      <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-2xl border border-[#79e4bd]/20 bg-[#79e4bd]/10 text-[#8be2c1]">
        <Inbox size={18} />
      </div>
      <p className="text-sm font-semibold text-[#e4ece8]">{title}</p>
      <p className="mt-1 max-w-md text-xs leading-relaxed text-[#82908c]">{description}</p>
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
      className={`mb-5 rounded-xl border px-4 py-3 text-sm font-medium ${
        error ? "border-[#f4877a]/28 bg-[#411d1b]/50 text-[#ffbeb7]" : "border-[#7ee3be]/28 bg-[#15352a]/60 text-[#a9f0d6]"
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
