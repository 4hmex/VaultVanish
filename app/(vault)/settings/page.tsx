import Link from "next/link";
import {
  Bell,
  BookOpen,
  Briefcase,
  Car,
  Circle,
  CircleUserRound,
  Clapperboard,
  Clock3,
  Coffee,
  Dumbbell,
  Gift,
  HeartPulse,
  House,
  LockKeyhole,
  PawPrint,
  Plane,
  Receipt,
  ReceiptText,
  Repeat,
  ShoppingBag,
  Sparkles,
  Tag,
  TrainFront,
  Utensils,
} from "lucide-react";
import { archiveCategory, markNotificationRead, refreshNotifications, removeCategory, saveCategory, saveProfile } from "@/app/actions";
import { MoneyInput, SubmitButton } from "@/components/form-fields";
import { DateTag } from "@/components/metadata-badges";
import { ConfirmButton, Flash, PageHeading } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { dateLabel } from "@/lib/format";

type Params = Record<string, string | string[] | undefined>;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v ?? "");

const iconMap = {
  utensils: Utensils,
  "train-front": TrainFront,
  "shopping-bag": ShoppingBag,
  "book-open": BookOpen,
  clapperboard: Clapperboard,
  "heart-pulse": HeartPulse,
  receipt: Receipt,
  house: House,
  plane: Plane,
  repeat: Repeat,
  sparkles: Sparkles,
  circle: Circle,
  coffee: Coffee,
  car: Car,
  gift: Gift,
  briefcase: Briefcase,
  dumbbell: Dumbbell,
  "paw-print": PawPrint,
} as const;

const iconNames = Object.keys(iconMap);

function CategoryIcon({ name, color }: { name: string; color: string }) {
  const Icon = iconMap[name as keyof typeof iconMap] ?? Circle;
  return (
    <span
      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-white/[.08] bg-black/25"
      style={{ color }}
      aria-hidden="true"
    >
      <Icon size={15} />
    </span>
  );
}

export default async function SettingsPage({ searchParams }: { searchParams: Promise<Params> }) {
  const p = await searchParams;
  const { supabase, user, profile } = await requireUser();
  const [categoryQuery, notificationQuery] = await Promise.all([
    supabase.from("categories").select("*").eq("user_id", user.id).order("is_archived").order("name"),
    supabase.from("notifications").select("*").eq("user_id", user.id).order("created_at", { ascending: false }).limit(60),
    supabase.rpc("refresh_personal_notifications"),
  ]);
  const categories = categoryQuery.data ?? [];
  const notifications = notificationQuery.data ?? [];
  const active = categories.filter((c) => !c.is_archived);
  const other = active.find((c) => c.name.toLowerCase() === "other");
  const unread = notifications.filter((n) => !n.read_at).length;

  return (
    <>
      <PageHeading
        eyebrow="Your account"
        title="Profile & settings"
        description="Manage your personal details, categories, preferences, and notifications."
      />
      <Flash success={one(p.success)} error={one(p.error) || categoryQuery.error?.message || notificationQuery.error?.message} />

      <section id="profile" className="panel scroll-mt-24 p-4 sm:p-5">
        <div className="mb-4 flex items-start gap-3">
          <span className="rounded-lg border border-[#80e6c1]/15 bg-[#80e6c1]/[.06] p-2 text-[#83dfbd]">
            <CircleUserRound size={16} />
          </span>
          <div>
            <p className="eyebrow mb-1">Profile</p>
            <h2 className="text-sm font-semibold">Personal details</h2>
            <p className="mt-1 text-[10px] text-[#77837d]">Your account details and application preferences.</p>
          </div>
        </div>
        <form action={saveProfile} className="grid gap-4 sm:grid-cols-2">
          <label>
            <span className="label">Display name</span>
            <input
              className="field"
              name="display_name"
              maxLength={100}
              defaultValue={profile?.display_name ?? user.user_metadata?.full_name ?? user.user_metadata?.name ?? ""}
              required
            />
          </label>
          <label>
            <span className="label">Email</span>
            <input className="field opacity-70" value={profile?.email ?? user.email ?? ""} readOnly />
            <span className="mt-1 block text-[9px] text-[#697570]">Managed by Supabase Auth.</span>
          </label>
          <label>
            <span className="label">Preferred currency</span>
            <input className="field opacity-70" value="INR · Indian rupee" readOnly />
            <span className="mt-1 block text-[9px] text-[#697570]">VaultVanish uses INR for every financial record.</span>
          </label>
          <label>
            <span className="label">Transaction timezone</span>
            <select className="field" name="timezone" defaultValue={profile?.timezone ?? "Asia/Kolkata"}>
              <option value="Asia/Kolkata">Asia/Kolkata</option>
            </select>
            <span className="mt-1 block text-[9px] text-[#697570]">Transaction dates and financial summaries use Asia/Kolkata.</span>
          </label>
          <label className="sm:col-span-2">
            <span className="label">Monthly spending reduction target (INR below last month’s comparable spending)</span>
            <div className="max-w-sm">
              <MoneyInput
                name="monthly_reduction_target"
                min="0"
                step="0.01"
                defaultValue={profile?.monthly_reduction_target_paise ? Number(profile.monthly_reduction_target_paise) / 100 : ""}
                placeholder="Optional"
              />
            </div>
            <span className="mt-1 block text-[10px] text-[#697570]">Used to calculate the target and progress in Predictions & Insights.</span>
          </label>
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/[.06] pt-4 sm:col-span-2">
            <p className="text-[10px] text-[#697570]">
              Account created {dateLabel(user.created_at, { day: "numeric", month: "long", year: "numeric" })} · Financial data is stored per
              account.
            </p>
            <SubmitButton pendingText="Saving…">Save profile</SubmitButton>
          </div>
        </form>
      </section>

      <section id="categories" className="panel mt-4 scroll-mt-24 p-4 sm:p-5">
        <div className="mb-4 flex items-start gap-3">
          <span className="rounded-lg border border-[#80e6c1]/15 bg-[#80e6c1]/[.06] p-2 text-[#83dfbd]">
            <Tag size={16} />
          </span>
          <div>
            <p className="eyebrow mb-1">Expense organization</p>
            <h2 className="text-sm font-semibold">Categories</h2>
            <p className="mt-1 text-[10px] text-[#77837d]">
              Rename, recolor, archive, or remove categories. Existing records stay assigned or are reassigned before removal.
            </p>
          </div>
        </div>

        <details className="mb-4 rounded-xl border border-[#80e6c1]/18 bg-[#14211c]/35 p-3">
          <summary className="btn btn-sm inline-flex list-none border-[#79e4bd]/30 bg-[#79e4bd]/12 text-[#a3edd0]">
            + Add a custom category
          </summary>
          <form action={saveCategory} className="mt-3 grid gap-2 sm:grid-cols-[1fr_110px_160px_auto]">
            <label>
              <span className="label">Name</span>
              <input className="field" name="name" maxLength={60} required />
            </label>
            <label>
              <span className="label">Colour</span>
              <input className="field !p-1.5" type="color" name="color" defaultValue="#79e4bd" />
            </label>
            <label>
              <span className="label">Icon name</span>
              <select className="field" name="icon">
                {iconNames.map((i) => (
                  <option key={i}>{i}</option>
                ))}
              </select>
            </label>
            <button className="btn btn-primary self-end">Create category</button>
          </form>
        </details>

        <div className="space-y-2">
          {categories.map((category) => (
            <article
              key={category.id}
              className={`rounded-xl border border-white/[.055] p-3 ${category.is_archived ? "bg-black/10 opacity-65" : "bg-black/[.08]"}`}
            >
              <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
                <div className="flex items-center gap-3 lg:min-w-48">
                  <CategoryIcon name={category.icon} color={category.color} />
                  <div>
                    <p className="text-xs font-medium text-[#dfe7e2]">
                      {category.name}
                      {category.is_default && <span className="ml-2 text-[9px] font-normal text-[#71807b]">Default</span>}
                    </p>
                    <p className="mt-0.5 text-[9px] text-[#78847e]">
                      {category.icon}
                      {category.is_archived ? " · Archived" : ""}
                    </p>
                  </div>
                </div>
                <div className="flex flex-1 flex-wrap items-center gap-2">
                  {!category.is_archived && (
                    <Link className="btn btn-xs" href={`/budgets?new=1&category=${category.id}`}>
                      Set category budget
                    </Link>
                  )}
                  <details>
                    <summary className="btn btn-xs inline-flex list-none">Edit</summary>
                    <form
                      action={saveCategory}
                      className="mt-2 grid gap-2 rounded-xl border border-white/[.08] bg-[#0c1114] p-3 sm:grid-cols-[1fr_100px_130px_auto]"
                    >
                      <input type="hidden" name="id" value={category.id} />
                      <label>
                        <span className="label">Name</span>
                        <input className="field min-h-9" name="name" defaultValue={category.name} maxLength={60} required />
                      </label>
                      <label>
                        <span className="label">Colour</span>
                        <input className="field min-h-9 p-1" type="color" name="color" defaultValue={category.color} />
                      </label>
                      <label>
                        <span className="label">Icon name</span>
                        <select className="field min-h-9" name="icon" defaultValue={category.icon}>
                          {iconNames.map((i) => (
                            <option key={i}>{i}</option>
                          ))}
                        </select>
                      </label>
                      <button className="btn btn-primary btn-sm self-end">Save</button>
                    </form>
                  </details>
                  <form action={archiveCategory}>
                    <input type="hidden" name="id" value={category.id} />
                    <input type="hidden" name="archive" value={category.is_archived ? "false" : "true"} />
                    <button className="btn btn-ghost btn-xs">{category.is_archived ? "Unarchive" : "Archive"}</button>
                  </form>
                  {!category.is_default && (
                    <details>
                      <summary className="btn btn-danger btn-xs inline-flex list-none">Remove</summary>
                      <form action={removeCategory} className="mt-2 flex flex-wrap items-end gap-2 rounded-xl border border-[#e79d95]/10 bg-[#241412] p-3">
                        <input type="hidden" name="id" value={category.id} />
                        <label>
                          <span className="label">Reassign transactions to</span>
                          <select className="field !min-h-9" name="reassign_to" defaultValue={other?.id}>
                            {active
                              .filter((c) => c.id !== category.id)
                              .map((c) => (
                                <option key={c.id} value={c.id}>
                                  {c.name}
                                </option>
                              ))}
                          </select>
                        </label>
                        <ConfirmButton
                          className="btn btn-danger !min-h-9 !text-[10px]"
                          message={`Remove ${category.name}? Expenses and recurring payments will be reassigned, and any category budget will move to the selected category.`}
                        >
                          Reassign & delete
                        </ConfirmButton>
                      </form>
                    </details>
                  )}
                </div>
              </div>
            </article>
          ))}
        </div>
      </section>

      <section className="panel mt-4 p-4 sm:p-5">
        <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <span className="rounded-lg border border-[#80e6c1]/15 bg-[#80e6c1]/[.06] p-2 text-[#83dfbd]">
              <Bell size={16} />
            </span>
            <div>
              <p className="eyebrow mb-1">Personal reminders</p>
              <h2 id="notifications" className="scroll-mt-24 text-sm font-semibold">
                Notifications{" "}
                {unread > 0 && <span className="ml-1 rounded-full bg-[#19352b] px-2 py-0.5 text-[9px] text-[#a1eacc]">{unread} unread</span>}
              </h2>
              <p className="mt-1 text-[10px] text-[#77837d]">
                Budget thresholds, overdue debt, spending increases, upcoming payments, and savings milestones.
              </p>
            </div>
          </div>
          <form action={refreshNotifications}>
            <button className="btn !min-h-9 !text-[10px]">
              <Clock3 size={13} />
              Refresh alerts
            </button>
          </form>
        </div>

        {notifications.length ? (
          <div className="space-y-2">
            {notifications.map((notification) => (
              <article
                key={notification.id}
                className={`flex flex-col gap-3 rounded-xl border p-3 sm:flex-row sm:items-start sm:justify-between ${
                  notification.read_at ? "border-white/[.055] bg-black/[.06]" : "border-[#80e6c1]/12 bg-[#14211c]/35"
                }`}
              >
                <div className="flex items-start gap-3">
                  <span className="mt-0.5 rounded-lg border border-white/[.07] bg-white/[.025] p-2 text-[#8fdbbb]">
                    <Bell size={13} />
                  </span>
                  <div>
                    <p className="text-xs font-medium text-[#dae3dd]">{notification.title}</p>
                    <p className="mt-1 max-w-3xl text-[10px] leading-5 text-[#88958e]">{notification.body}</p>
                    <div className="mt-1.5 flex flex-wrap items-center gap-2">
                      <DateTag
                        prefix={notification.kind.replaceAll("_", " ")}
                        label={dateLabel(notification.created_at, { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" })}
                      />
                    </div>
                  </div>
                </div>
                {!notification.read_at && (
                  <form action={markNotificationRead} className="sm:pl-6">
                    <input type="hidden" name="id" value={notification.id} />
                    <button className="btn btn-xs">Mark read</button>
                  </form>
                )}
              </article>
            ))}
          </div>
        ) : (
          <div className="rounded-xl border border-dashed border-white/[.08] p-6 text-center">
            <p className="text-xs text-[#bac5be]">No notifications</p>
            <p className="mt-1 text-[10px] text-[#74817a]">
              Reminders appear here when an actual budget, debt, payment, or savings milestone meets its conditions.
            </p>
          </div>
        )}
      </section>

      <section className="mt-4 grid gap-3 sm:grid-cols-2">
        <div className="panel flex items-start gap-3 p-4">
          <LockKeyhole size={16} className="mt-0.5 shrink-0 text-[#81dbb9]" />
          <div>
            <p className="text-xs font-medium text-[#d3ddd6]">Private financial records</p>
            <p className="mt-1 text-[10px] leading-5 text-[#79867f]">
              Row Level Security scopes records to your authenticated account. Receipt files use a private bucket and short-lived signed links.
            </p>
          </div>
        </div>
        <div className="panel flex items-start gap-3 p-4">
          <ReceiptText size={16} className="mt-0.5 shrink-0 text-[#81dbb9]" />
          <div>
            <p className="text-xs font-medium text-[#d3ddd6]">Your data stays in INR</p>
            <p className="mt-1 text-[10px] leading-5 text-[#79867f]">
              Financial amounts are stored as integer paise. You can export expense records as CSV or Excel-compatible files from the Expenses page.
            </p>
            <Link href="/expenses" className="mt-2 inline-block text-[10px] text-[#8ce1c0] hover:underline">
              Go to expenses
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}
