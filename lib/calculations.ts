import { addDays, monthRange, todayKolkata } from "@/lib/format";

export type ExpenseRow = { id: string; title: string; amount_paise: number | string; transaction_date: string; transaction_time: string; category_id: string; payment_method: string; description?: string; receipt_path?: string | null; categories?: { name: string; color: string } | null };
export const amount = (value: number | string | bigint | null | undefined) => Number(value ?? 0);
export function sumPaise(rows: { amount_paise: number | string }[]) { return rows.reduce((sum, row) => sum + amount(row.amount_paise), 0); }
export function dailySeries(rows: ExpenseRow[], start: string, end: string) {
  const totals = new Map<string, number>();
  rows.forEach(row => totals.set(row.transaction_date, (totals.get(row.transaction_date) ?? 0) + amount(row.amount_paise)));
  const series: { date: string; amount_paise: number }[] = [];
  for (let date = start; date <= end; date = addDays(date, 1)) series.push({ date, amount_paise: totals.get(date) ?? 0 });
  return series;
}
export function categoryStats(rows: ExpenseRow[], days: number) {
  const byCategory = new Map<string, { name: string; color: string; total: number; count: number; max: number }>();
  rows.forEach(row => {
    const id = row.category_id;
    const current = byCategory.get(id) ?? { name: row.categories?.name ?? "Other", color: row.categories?.color ?? "#aab4c1", total: 0, count: 0, max: 0 };
    const value = amount(row.amount_paise); current.total += value; current.count++; current.max = Math.max(current.max, value); byCategory.set(id, current);
  });
  const overall = sumPaise(rows);
  return [...byCategory.values()].map(item => ({ ...item, averageDaily: item.total / Math.max(days,1), averageTransaction: item.total / item.count, share: overall ? item.total / overall * 100 : 0 }));
}
export function predictionData(rows: ExpenseRow[], allRows: ExpenseRow[], currentDate = todayKolkata()) {
  const { start, end, days } = monthRange(currentDate);
  const historyEnd = addDays(currentDate, -1); const historyStart = addDays(currentDate, -30);
  const history = allRows.filter(row => row.transaction_date >= historyStart && row.transaction_date <= historyEnd);
  const mtd = rows.filter(row => row.transaction_date >= start && row.transaction_date <= currentDate);
  const historicalAverage = history.length >= 5 ? sumPaise(history) / 30 : null;
  const remainingDays = Math.max(0, days - Number(currentDate.slice(-2)));
  const projectedMonth = historicalAverage === null ? null : sumPaise(mtd) + historicalAverage * remainingDays;
  const next7 = historicalAverage === null ? null : historicalAverage * 7;
  const next30 = historicalAverage === null ? null : historicalAverage * 30;
  const categories = historicalAverage === null ? [] : categoryStats(history, 30);
  return { historyStart, historyEnd, historyDays: history.length, historicalAverage, monthStart: start, monthEnd: end, daysInMonth: days, actualMonthToDate: sumPaise(mtd), remainingDays, projectedMonth, next7, next30, categories };
}
