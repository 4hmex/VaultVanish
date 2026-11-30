export const TZ = "Asia/Kolkata";
const rupees = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", minimumFractionDigits: 0, maximumFractionDigits: 2 });
export function currency(paise: number | string | bigint | null | undefined) {
  const n = typeof paise === "bigint" ? Number(paise) : Number(paise ?? 0);
  return rupees.format(n / 100);
}
export function paiseValue(value: FormDataEntryValue | null): number | null {
  if (typeof value !== "string" || !/^\d{1,12}(?:\.\d{1,2})?$/.test(value.trim())) return null;
  const [whole, fraction = ""] = value.trim().split(".");
  const result = Number(whole) * 100 + Number((fraction + "00").slice(0, 2));
  return Number.isSafeInteger(result) && result > 0 ? result : null;
}
export function todayKolkata() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
}
export function dateLabel(value: string | Date, options: Intl.DateTimeFormatOptions = { day: "numeric", month: "short", year: "numeric" }) {
  return new Intl.DateTimeFormat("en-IN", { ...options, timeZone: TZ }).format(new Date(`${typeof value === "string" && value.length === 10 ? `${value}T12:00:00+05:30` : value}`));
}
export function monthRange(date = todayKolkata()) {
  const [year, month] = date.split("-").map(Number);
  const last = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return { start: `${year}-${String(month).padStart(2,"0")}-01`, end: `${year}-${String(month).padStart(2,"0")}-${last}`, days: last };
}
export function addDays(date: string, amount: number) {
  const d = new Date(`${date}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + amount); return d.toISOString().slice(0,10);
}
export function periodBounds(period: "daily" | "weekly" | "monthly", date = todayKolkata()) {
  if (period === "monthly") return monthRange(date);
  const base = new Date(`${date}T12:00:00Z`);
  if (period === "daily") return { start: date, end: date, days: 1 };
  const weekday = (base.getUTCDay() + 6) % 7;
  const start = addDays(date, -weekday);
  return { start, end: addDays(start, 6), days: 7 };
}
export function localDateTime(date: string, time: string) { return `${date}T${time}:00+05:30`; }
