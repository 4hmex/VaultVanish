import { Banknote, CalendarDays, CircleDot, Clock3, CreditCard, Landmark, Smartphone, Wallet } from "lucide-react";

const PAYMENT_STYLES: Record<string, { icon: typeof Smartphone; tone: string }> = {
  UPI: { icon: Smartphone, tone: "border-[#79e4bd]/22 bg-[#79e4bd]/[.08] text-[#9ae9cc]" },
  Cash: { icon: Banknote, tone: "border-[#e6c675]/22 bg-[#e6c675]/[.08] text-[#edd596]" },
  "Credit Card": { icon: CreditCard, tone: "border-[#7dc4ef]/22 bg-[#7dc4ef]/[.08] text-[#9bd4f6]" },
  "Debit Card": { icon: CreditCard, tone: "border-[#73d3d9]/22 bg-[#73d3d9]/[.08] text-[#96e3e8]" },
  "Net Banking": { icon: Landmark, tone: "border-[#b49ef7]/22 bg-[#b49ef7]/[.08] text-[#cbbbfa]" },
  Wallet: { icon: Wallet, tone: "border-[#f1a77b]/22 bg-[#f1a77b]/[.08] text-[#f6be9c]" },
};

export function DateTag({
  label,
  time,
  prefix,
  tone = "neutral",
}: {
  label: string;
  time?: string;
  prefix?: string;
  tone?: "neutral" | "accent" | "danger";
}) {
  const colors =
    tone === "danger"
      ? "border-[#ee948c]/25 bg-[#3b1e1c]/60 text-[#f3b1aa]"
      : tone === "accent"
        ? "border-[#79e4bd]/22 bg-[#79e4bd]/[.08] text-[#a3ebd0]"
        : "border-white/[.08] bg-white/[.03] text-[#c3cfca]";
  const iconColor = tone === "danger" ? "text-[#f09b92]" : "text-[#7de2bd]";

  return (
    <span className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] font-medium tabular-nums ${colors}`}>
      <CalendarDays size={12} className={`shrink-0 ${iconColor}`} />
      <span>
        {prefix ? <span className="mr-1 text-[#82908b]">{prefix}</span> : null}
        {label}
      </span>
      {time && (
        <span className="inline-flex items-center gap-1 border-l border-white/10 pl-1.5 font-mono text-[10px] text-[#8b9993]">
          <Clock3 size={10} />
          {time}
        </span>
      )}
    </span>
  );
}

export function PaymentTag({ method }: { method: string }) {
  const entry = PAYMENT_STYLES[method] ?? { icon: CircleDot, tone: "border-white/[.09] bg-white/[.03] text-[#b4c0bb]" };
  const Icon = entry.icon;
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] font-medium ${entry.tone}`}>
      <Icon size={12} className="shrink-0" />
      <span>{method}</span>
    </span>
  );
}

export function CategoryTag({ name, color }: { name: string; color: string }) {
  return (
    <span
      className="inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] font-medium text-[#dde7e3]"
      style={{
        borderColor: `${color}35`,
        backgroundColor: `${color}12`,
      }}
    >
      <i className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: color }} />
      <span className="truncate">{name}</span>
    </span>
  );
}
