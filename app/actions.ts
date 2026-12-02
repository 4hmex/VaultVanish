"use server";

import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { requireAuth } from "@/lib/auth";
import { paiseValue } from "@/lib/format";
import { PERSISTENT_MAX_AGE, REMEMBER_COOKIE, SAVED_EMAIL_COOKIE } from "@/lib/supabase/cookies";
import { createClient } from "@/lib/supabase/server";
import { budgetSchema, categorySchema, debtSchema, expenseSchema, goalSchema, recurringSchema, repaymentSchema } from "@/lib/validations";

function safeLocalPath(raw: FormDataEntryValue | null, fallback: string) {
  const value = typeof raw === "string" ? raw.trim() : "";
  if (!value.startsWith("/") || value.startsWith("//")) return fallback;
  return value;
}

function go(path: string, message: string): never {
  const isSuccess =
    message.startsWith("Saved") ||
    message.includes("deleted") ||
    message.includes("recorded") ||
    message.includes("settled") ||
    message.includes("updated") ||
    message.includes("Updated") ||
    message.includes("read") ||
    message.includes("Refreshed");
  const key = isSuccess ? "success" : "error";
  const url = new URL(path, "http://localhost");
  url.searchParams.delete("success");
  url.searchParams.delete("error");
  url.searchParams.delete("new");
  url.searchParams.delete("edit");
  url.searchParams.set(key, message);
  redirect(`${url.pathname}${url.search}`);
}

const EXPENSE_PATHS = ["/dashboard", "/expenses", "/analytics", "/calendar", "/budgets", "/predictions"] as const;
const DEBT_PATHS = ["/debts", "/dashboard"] as const;
const BUDGET_PATHS = ["/budgets", "/dashboard", "/predictions", "/settings"] as const;
const GOAL_PATHS = ["/goals", "/dashboard"] as const;
const CATEGORY_PATHS = ["/settings", "/expenses", "/dashboard", "/analytics", "/budgets", "/predictions", "/goals"] as const;

function invalidate(paths: readonly string[] = EXPENSE_PATHS) {
  for (const path of paths) {
    revalidatePath(path);
  }
}

function paise(amount: string) {
  const value = paiseValue(amount);
  return value && Number.isSafeInteger(value) ? value : null;
}

async function persistRememberCookies(remember: boolean, email: string) {
  const cookieStore = await cookies();
  if (remember) {
    cookieStore.set(REMEMBER_COOKIE, "1", { path: "/", sameSite: "lax", maxAge: PERSISTENT_MAX_AGE });
    cookieStore.set(SAVED_EMAIL_COOKIE, email, { path: "/", sameSite: "lax", maxAge: PERSISTENT_MAX_AGE });
  } else {
    cookieStore.set(REMEMBER_COOKIE, "0", { path: "/", sameSite: "lax" });
    cookieStore.delete(SAVED_EMAIL_COOKIE);
  }
}

export async function signInWithPassword(formData: FormData) {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");
  const remember = formData.get("remember_me") === "on";
  if (!email || !password) go("/login", "Enter your email and password.");
  await persistRememberCookies(remember, email);
  const supabase = await createClient(remember);
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) go("/login", error.message);
  redirect("/dashboard");
}

export async function signUpWithPassword(formData: FormData) {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");
  const displayName = String(formData.get("display_name") ?? "").trim();
  const remember = formData.get("remember_me") === "on";
  if (!email || password.length < 8) go("/login", "Use a valid email and a password with at least 8 characters.");
  await persistRememberCookies(remember, email);
  const supabase = await createClient(remember);
  const origin = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: { emailRedirectTo: `${origin}/auth/callback?next=/dashboard`, data: { full_name: displayName } },
  });
  if (error) go("/login", error.message);
  if (data.session) redirect("/dashboard");
  redirect(`/login?success=${encodeURIComponent("Account created. Check your email to confirm it, then sign in.")}`);
}

export async function signOut() {
  const { supabase } = await requireAuth();
  await supabase.auth.signOut();
  redirect("/login");
}

export async function saveExpense(formData: FormData) {
  const { supabase, user } = await requireAuth();
  const returnTo = safeLocalPath(formData.get("return_to"), "/expenses");
  const input = Object.fromEntries(formData.entries());
  const parsed = expenseSchema.safeParse(input);
  if (!parsed.success) go(returnTo, parsed.error.issues[0]?.message ?? "Check the expense details.");
  const amount_paise = paise(parsed.data.amount);
  if (!amount_paise) go(returnTo, "Enter a valid amount in rupees.");
  const id = String(input.id ?? "");
  let receipt_path: string | null = null;
  let oldReceipt: string | null = null;
  if (id) {
    const { data } = await supabase.from("expenses").select("receipt_path").eq("id", id).eq("user_id", user.id).maybeSingle();
    if (!data) go(returnTo, "That expense could not be found.");
    oldReceipt = data.receipt_path;
    receipt_path = oldReceipt;
  }
  const file = formData.get("receipt");
  if (file instanceof File && file.size > 0) {
    if (file.size > 5 * 1024 * 1024) go(returnTo, "Receipts must be 5 MB or smaller.");
    if (!["image/jpeg", "image/png", "image/webp", "application/pdf"].includes(file.type)) {
      go(returnTo, "Upload a JPG, PNG, WebP, or PDF receipt.");
    }
    const ext = file.name.split(".").pop()?.toLowerCase().replace(/[^a-z0-9]/g, "") || "file";
    const path = `${user.id}/${crypto.randomUUID()}.${ext}`;
    const { error } = await supabase.storage.from("receipts").upload(path, file, { contentType: file.type, upsert: false });
    if (error) go(returnTo, `Receipt upload failed: ${error.message}`);
    receipt_path = path;
  }
  const values = {
    user_id: user.id,
    title: parsed.data.title,
    amount_paise,
    category_id: parsed.data.category_id,
    transaction_date: parsed.data.transaction_date,
    transaction_time: parsed.data.transaction_time,
    payment_method: parsed.data.payment_method,
    description: parsed.data.description ?? "",
    receipt_path,
  };
  const result = id
    ? await supabase.from("expenses").update(values).eq("id", id).eq("user_id", user.id)
    : await supabase.from("expenses").insert(values);
  if (result.error) go(returnTo, `Could not save expense: ${result.error.message}`);
  if (oldReceipt && receipt_path && oldReceipt !== receipt_path) await supabase.storage.from("receipts").remove([oldReceipt]);
  invalidate();
  go(returnTo, "Saved expense.");
}

export async function quickCreateCategory(input: { name: string; color: string; icon: string }) {
  const { supabase, user } = await requireAuth();
  const parsed = categorySchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Check category details.", category: null };
  }
  const { data, error } = await supabase
    .from("categories")
    .insert({ ...parsed.data, user_id: user.id, is_default: false })
    .select("id,name,color,icon,is_archived")
    .single();
  if (error) {
    return { error: `Could not create category: ${error.message}`, category: null };
  }
  invalidate(CATEGORY_PATHS);
  return { error: null, category: data };
}

export async function deleteExpense(formData: FormData) {
  const { supabase, user } = await requireAuth();
  const returnTo = safeLocalPath(formData.get("return_to"), "/expenses");
  const id = String(formData.get("id") ?? "");
  const { data } = await supabase.from("expenses").select("receipt_path").eq("id", id).eq("user_id", user.id).maybeSingle();
  const { error } = await supabase.from("expenses").delete().eq("id", id).eq("user_id", user.id);
  if (error) go(returnTo, `Could not delete expense: ${error.message}`);
  if (data?.receipt_path) await supabase.storage.from("receipts").remove([data.receipt_path]);
  invalidate(EXPENSE_PATHS);
  go(returnTo, "Expense deleted.");
}

export async function updateExpenseViewPreference(view: "placards" | "list") {
  const { supabase, user } = await requireAuth();
  if (view !== "placards" && view !== "list") return { error: "Invalid display mode." };
  const { error } = await supabase.from("profiles").update({ expense_view: view }).eq("id", user.id);
  if (error) return { error: error.message };
  revalidatePath("/expenses");
  return { error: null };
}

export async function saveExpenseView(formData: FormData) {
  const { supabase, user } = await requireAuth();
  const returnTo = safeLocalPath(formData.get("return_to"), "/expenses");
  const view = String(formData.get("expense_view"));
  if (view !== "placards" && view !== "list") go(returnTo, "Choose a valid display mode.");
  await supabase.from("profiles").update({ expense_view: view }).eq("id", user.id);
  revalidatePath("/expenses");
  redirect(returnTo);
}

export async function saveCategory(formData: FormData) {
  const { supabase, user } = await requireAuth();
  const input = Object.fromEntries(formData.entries());
  const parsed = categorySchema.safeParse(input);
  if (!parsed.success) go("/settings", parsed.error.issues[0]?.message ?? "Check category details.");
  const id = String(input.id ?? "");
  const result = id
    ? await supabase.from("categories").update(parsed.data).eq("id", id).eq("user_id", user.id)
    : await supabase.from("categories").insert({ ...parsed.data, user_id: user.id, is_default: false });
  if (result.error) go("/settings", `Could not save category: ${result.error.message}`);
  invalidate(CATEGORY_PATHS);
  go("/settings", "Saved category.");
}

export async function archiveCategory(formData: FormData) {
  const { supabase, user } = await requireAuth();
  const id = String(formData.get("id") ?? "");
  const { error } = await supabase
    .from("categories")
    .update({ is_archived: String(formData.get("archive")) === "true" })
    .eq("id", id)
    .eq("user_id", user.id);
  if (error) go("/settings", `Could not update category: ${error.message}`);
  invalidate(CATEGORY_PATHS);
  go("/settings", "Updated category.");
}

export async function removeCategory(formData: FormData) {
  const { supabase, user } = await requireAuth();
  const id = String(formData.get("id") ?? "");
  const target = String(formData.get("reassign_to") ?? "");
  if (!target || target === id) go("/settings", "Choose another category for existing records.");
  const [{ data: targetCategory }, { data: sourceBudgets }, { data: targetBudgets }] = await Promise.all([
    supabase.from("categories").select("id,name").eq("id", target).eq("user_id", user.id).maybeSingle(),
    supabase.from("budgets").select("id,period,start_date,end_date").eq("user_id", user.id).eq("category_id", id),
    supabase.from("budgets").select("period,start_date,end_date").eq("user_id", user.id).eq("category_id", target),
  ]);
  if (!targetCategory) go("/settings", "Choose an active category for reassignment.");
  if (
    (sourceBudgets ?? []).some((source) =>
      (targetBudgets ?? []).some(
        (other) => source.period === other.period && source.start_date === other.start_date && source.end_date === other.end_date,
      ),
    )
  ) {
    go("/settings", "That category has a budget that conflicts with the selected category. Edit or remove the conflicting budget first.");
  }
  const [{ data: expenses }, { data: recurring }] = await Promise.all([
    supabase.from("expenses").select("id").eq("user_id", user.id).eq("category_id", id),
    supabase.from("recurring_expenses").select("id").eq("user_id", user.id).eq("category_id", id),
  ]);
  const { data: budgets } = await supabase.from("budgets").select("id").eq("user_id", user.id).eq("category_id", id);
  if (expenses?.length) {
    const { error } = await supabase.from("expenses").update({ category_id: target }).eq("user_id", user.id).eq("category_id", id);
    if (error) go("/settings", error.message);
  }
  if (recurring?.length) {
    const { error } = await supabase.from("recurring_expenses").update({ category_id: target }).eq("user_id", user.id).eq("category_id", id);
    if (error) go("/settings", error.message);
  }
  if (budgets?.length) {
    const { error } = await supabase
      .from("budgets")
      .update({ category_id: target, label: `${targetCategory.name} budget` })
      .eq("user_id", user.id)
      .eq("category_id", id);
    if (error) go("/settings", error.message);
  }
  const { error } = await supabase.from("categories").delete().eq("id", id).eq("user_id", user.id);
  if (error) go("/settings", `Could not remove category: ${error.message}`);
  invalidate(CATEGORY_PATHS);
  go("/settings", "Category deleted; linked records were reassigned.");
}

export async function saveDebt(formData: FormData) {
  const { supabase, user } = await requireAuth();
  const input = Object.fromEntries(formData.entries());
  const parsed = debtSchema.safeParse(input);
  if (!parsed.success) go("/debts", parsed.error.issues[0]?.message ?? "Check debt details.");
  const principal_paise = paise(parsed.data.principal);
  if (!principal_paise) go("/debts", "Enter a valid principal amount.");
  const values = {
    user_id: user.id,
    direction: parsed.data.direction,
    person_name: parsed.data.person_name,
    principal_paise,
    transaction_date: parsed.data.transaction_date,
    expected_repayment_date: parsed.data.expected_repayment_date || null,
    notes: parsed.data.notes ?? "",
  };
  const id = String(input.id ?? "");
  const result = id
    ? await supabase.from("debts").update(values).eq("id", id).eq("user_id", user.id)
    : await supabase.from("debts").insert(values);
  if (result.error) go(`/debts?direction=${parsed.data.direction}`, `Could not save debt: ${result.error.message}`);
  invalidate(DEBT_PATHS);
  go(`/debts?direction=${parsed.data.direction}`, "Saved debt record.");
}

export async function deleteDebt(formData: FormData) {
  const { supabase, user } = await requireAuth();
  const returnTo = safeLocalPath(formData.get("return_to"), "/debts");
  const { error } = await supabase.from("debts").delete().eq("id", String(formData.get("id"))).eq("user_id", user.id);
  if (error) go(returnTo, `Could not delete debt: ${error.message}`);
  invalidate(DEBT_PATHS);
  go(returnTo, "Debt record deleted.");
}

export async function saveRepayment(formData: FormData) {
  const { supabase, user } = await requireAuth();
  const returnTo = safeLocalPath(formData.get("return_to"), "/debts");
  const input = Object.fromEntries(formData.entries());
  const parsed = repaymentSchema.safeParse(input);
  if (!parsed.success) go(returnTo, parsed.error.issues[0]?.message ?? "Check repayment details.");
  const amount_paise = paise(parsed.data.amount);
  if (!amount_paise) go(returnTo, "Enter a valid repayment amount.");
  const editId = String(input.id ?? "");
  const [{ data: debt }, { data: payments }] = await Promise.all([
    supabase.from("debts").select("id,principal_paise").eq("id", parsed.data.debt_id).eq("user_id", user.id).maybeSingle(),
    supabase.from("debt_repayments").select("id,amount_paise").eq("debt_id", parsed.data.debt_id).eq("user_id", user.id),
  ]);
  if (!debt) go(returnTo, "Debt record not found.");
  const currentTotal = (payments ?? []).reduce((s: number, p: { amount_paise: string | number }) => s + Number(p.amount_paise), 0);
  const exclude = editId ? (payments ?? []).find((p: { id: string }) => p.id === editId) : null;
  if (editId && !exclude) go(returnTo, "Repayment record not found.");
  if (currentTotal - Number(exclude?.amount_paise ?? 0) + amount_paise > Number(debt.principal_paise)) {
    go(returnTo, "This repayment is greater than the outstanding balance.");
  }
  const values = {
    user_id: user.id,
    debt_id: debt.id,
    amount_paise,
    repayment_date: parsed.data.repayment_date,
    notes: parsed.data.notes ?? "",
  };
  const result = editId
    ? await supabase.from("debt_repayments").update(values).eq("id", editId).eq("user_id", user.id)
    : await supabase.from("debt_repayments").insert(values);
  if (result.error) go(returnTo, `Could not save repayment: ${result.error.message}`);
  invalidate(DEBT_PATHS);
  const isSettled = currentTotal - Number(exclude?.amount_paise ?? 0) + amount_paise >= Number(debt.principal_paise);
  go(returnTo, isSettled ? "Debt settled and repayment recorded." : "Saved repayment.");
}

export async function deleteRepayment(formData: FormData) {
  const { supabase, user } = await requireAuth();
  const returnTo = safeLocalPath(formData.get("return_to"), "/debts");
  const { error } = await supabase.from("debt_repayments").delete().eq("id", String(formData.get("id"))).eq("user_id", user.id);
  if (error) go(returnTo, `Could not delete repayment: ${error.message}`);
  invalidate(DEBT_PATHS);
  go(returnTo, "Repayment deleted.");
}

export async function saveBudget(formData: FormData) {
  const { supabase, user } = await requireAuth();
  const input = Object.fromEntries(formData.entries());
  const parsed = budgetSchema.safeParse(input);
  if (!parsed.success) go("/budgets", parsed.error.issues[0]?.message ?? "Check budget details.");
  if (parsed.data.end_date < parsed.data.start_date) go("/budgets", "End date must be on or after the start date.");
  const target_paise = paise(parsed.data.amount);
  if (!target_paise) go("/budgets", "Enter a valid target amount.");
  const values = {
    user_id: user.id,
    category_id: parsed.data.category_id || null,
    label: parsed.data.label,
    period: parsed.data.period,
    start_date: parsed.data.start_date,
    end_date: parsed.data.end_date,
    target_paise,
  };
  const id = String(input.id ?? "");
  const result = id
    ? await supabase.from("budgets").update(values).eq("id", id).eq("user_id", user.id)
    : await supabase.from("budgets").insert(values);
  if (result.error) go("/budgets", `Could not save budget: ${result.error.message}`);
  await supabase.rpc("refresh_budget_notifications");
  invalidate(BUDGET_PATHS);
  go("/budgets", "Saved budget.");
}

export async function deleteBudget(formData: FormData) {
  const { supabase, user } = await requireAuth();
  const { error } = await supabase.from("budgets").delete().eq("id", String(formData.get("id"))).eq("user_id", user.id);
  if (error) go("/budgets", `Could not delete budget: ${error.message}`);
  invalidate(BUDGET_PATHS);
  go("/budgets", "Budget deleted.");
}

export async function saveGoal(formData: FormData) {
  const { supabase, user } = await requireAuth();
  const input = Object.fromEntries(formData.entries());
  const parsed = goalSchema.safeParse(input);
  if (!parsed.success) go("/goals", parsed.error.issues[0]?.message ?? "Check goal details.");
  const target_paise = paise(parsed.data.target);
  const current_paise = parsed.data.current === "" ? 0 : Math.round(Number(parsed.data.current) * 100);
  if (!target_paise || !Number.isSafeInteger(current_paise) || current_paise > target_paise) {
    go("/goals", "Current savings must be between zero and the target.");
  }
  const values = {
    user_id: user.id,
    name: parsed.data.name,
    target_paise,
    current_paise,
    target_date: parsed.data.target_date || null,
    description: parsed.data.description ?? "",
  };
  const id = String(input.id ?? "");
  const result = id
    ? await supabase.from("savings_goals").update(values).eq("id", id).eq("user_id", user.id)
    : await supabase.from("savings_goals").insert(values);
  if (result.error) go("/goals", `Could not save goal: ${result.error.message}`);
  invalidate(GOAL_PATHS);
  go("/goals", "Saved savings goal.");
}

export async function deleteGoal(formData: FormData) {
  const { supabase, user } = await requireAuth();
  const { error } = await supabase.from("savings_goals").delete().eq("id", String(formData.get("id"))).eq("user_id", user.id);
  if (error) go("/goals", `Could not delete goal: ${error.message}`);
  invalidate(GOAL_PATHS);
  go("/goals", "Savings goal deleted.");
}

export async function saveRecurring(formData: FormData) {
  const { supabase, user } = await requireAuth();
  const input = Object.fromEntries(formData.entries());
  const autoRecordValues = formData.getAll("auto_record");
  const auto_record = autoRecordValues.includes("yes");
  const parsed = recurringSchema.safeParse({ ...input, auto_record: auto_record ? "yes" : "no" });
  if (!parsed.success) go("/goals?tab=recurring", parsed.error.issues[0]?.message ?? "Check recurring payment details.");
  const amount_paise = paise(parsed.data.amount);
  if (!amount_paise) go("/goals?tab=recurring", "Enter a valid recurring amount.");
  if (parsed.data.end_date && parsed.data.end_date < parsed.data.next_due_on) {
    go("/goals?tab=recurring", "End date must be on or after the next due date.");
  }
  const values = {
    user_id: user.id,
    title: parsed.data.title,
    category_id: parsed.data.category_id,
    amount_paise,
    frequency: parsed.data.frequency,
    next_due_on: parsed.data.next_due_on,
    end_date: parsed.data.end_date || null,
    payment_method: parsed.data.payment_method,
    notes: parsed.data.notes ?? "",
    auto_record,
  };
  const id = String(input.id ?? "");
  const result = id
    ? await supabase.from("recurring_expenses").update(values).eq("id", id).eq("user_id", user.id)
    : await supabase.from("recurring_expenses").insert(values);
  if (result.error) go("/goals?tab=recurring", `Could not save schedule: ${result.error.message}`);
  invalidate(GOAL_PATHS);
  go("/goals?tab=recurring", "Saved recurring payment.");
}

export async function recordRecurringPayment(formData: FormData) {
  const { supabase, user } = await requireAuth();
  const id = String(formData.get("id") ?? "");
  const { data, error } = await supabase.rpc("record_due_recurring_payment", { p_schedule_id: id, p_user_id: user.id });
  if (error) go("/goals?tab=recurring", `Could not record payment: ${error.message}`);
  if (!data) go("/goals?tab=recurring", "This schedule is not due yet or has already been recorded.");
  invalidate([...GOAL_PATHS, ...EXPENSE_PATHS]);
  go("/goals?tab=recurring", "Recurring payment recorded.");
}

export async function cancelRecurring(formData: FormData) {
  const { supabase, user } = await requireAuth();
  const id = String(formData.get("id"));
  const { error } = await supabase.from("recurring_expenses").update({ is_active: false }).eq("id", id).eq("user_id", user.id);
  if (error) go("/goals?tab=recurring", `Could not cancel schedule: ${error.message}`);
  invalidate(GOAL_PATHS);
  go("/goals?tab=recurring", "Recurring payment cancelled.");
}

export async function saveProfile(formData: FormData) {
  const { supabase, user } = await requireAuth();
  const display_name = String(formData.get("display_name") ?? "").trim();
  const timezone = String(formData.get("timezone") ?? "Asia/Kolkata");
  const reduction = String(formData.get("monthly_reduction_target") ?? "").trim();
  if (display_name.length > 100) go("/settings", "Display name must be 100 characters or fewer.");
  if (!["Asia/Kolkata", "Asia/Colombo", "Asia/Dubai", "Europe/London", "America/New_York", "America/Los_Angeles", "UTC"].includes(timezone)) {
    go("/settings", "Choose a supported timezone.");
  }
  let monthly_reduction_target_paise: null | number = null;
  if (reduction) {
    monthly_reduction_target_paise = paise(reduction);
    if (!monthly_reduction_target_paise) go("/settings", "Enter a valid monthly reduction target.");
  }
  const { error } = await supabase.from("profiles").update({ display_name, timezone, monthly_reduction_target_paise }).eq("id", user.id);
  if (error) go("/settings", `Could not save profile: ${error.message}`);
  invalidate(["/settings", "/dashboard", "/predictions"]);
  go("/settings", "Updated profile settings.");
}

export async function markNotificationRead(formData: FormData) {
  const { supabase, user } = await requireAuth();
  const id = String(formData.get("id") ?? "");
  const { error } = await supabase
    .from("notifications")
    .update({ read_at: new Date().toISOString() })
    .eq("id", id)
    .eq("user_id", user.id);
  if (error) go("/settings#notifications", `Could not update notification: ${error.message}`);
  invalidate(["/settings", "/dashboard"]);
  go("/settings#notifications", "Notification marked as read.");
}

export async function refreshNotifications() {
  const { supabase } = await requireAuth();
  await Promise.all([supabase.rpc("refresh_personal_notifications"), supabase.rpc("refresh_budget_notifications")]);
  revalidatePath("/settings");
  revalidatePath("/dashboard");
  go("/settings#notifications", "Refreshed alerts.");
}
