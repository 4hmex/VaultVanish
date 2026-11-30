import { z } from "zod";

const money = z.string().trim().regex(/^\d{1,12}(?:\.\d{1,2})?$/, "Enter an amount with up to two decimal places.");
const text = (min: number, max: number) => z.string().trim().min(min).max(max);
export const expenseSchema = z.object({ title: text(1,120), amount: money, category_id: z.string().uuid(), transaction_date: z.string().date(), transaction_time: z.string().regex(/^\d{2}:\d{2}$/), payment_method: text(1,40), description: z.string().max(2000).optional() });
export const categorySchema = z.object({ name: text(1,60), color: z.string().regex(/^#[0-9a-fA-F]{6}$/), icon: text(1,40) });
export const debtSchema = z.object({ direction: z.enum(["lent","borrowed"]), person_name: text(1,120), principal: money, transaction_date: z.string().date(), expected_repayment_date: z.union([z.string().date(),z.literal("")]), notes: z.string().max(2000).optional() });
export const repaymentSchema = z.object({ debt_id: z.string().uuid(), amount: money, repayment_date: z.string().date(), notes: z.string().max(1000).optional() });
export const budgetSchema = z.object({ category_id: z.union([z.string().uuid(),z.literal("")]), label: text(1,80), period: z.enum(["daily","weekly","monthly"]), start_date: z.string().date(), end_date: z.string().date(), amount: money });
export const goalSchema = z.object({ name: text(1,100), target: money, current: z.string().regex(/^(?:\d{1,12}(?:\.\d{1,2})?)?$/), target_date: z.union([z.string().date(),z.literal("")]), description: z.string().max(2000).optional() });
export const recurringSchema = z.object({ title: text(1,120), category_id: z.string().uuid(), amount: money, frequency: z.enum(["daily","weekly","monthly","yearly"]), next_due_on: z.string().date(), end_date: z.union([z.string().date(),z.literal("")]), payment_method: text(1,40), notes: z.string().max(1000).optional(), auto_record: z.enum(["yes","no"]) });
