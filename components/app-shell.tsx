"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import {
  ArrowLeftRight,
  BarChart3,
  Bell,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  CircleDollarSign,
  CreditCard,
  LayoutDashboard,
  LogOut,
  Menu,
  Search,
  Settings2,
  Sparkles,
  Target,
  WalletCards,
  X,
} from "lucide-react";
import { signOut } from "@/app/actions";
import { AuthSessionKeeper } from "@/components/auth-session-keeper";
import { ExpenseEditor } from "@/components/expense-editor";

type Profile = { display_name?: string | null; email?: string | null; avatar_url?: string | null } | null;
type Category = { id: string; name: string; color: string; is_archived?: boolean };

const nav = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/expenses", label: "Expenses", icon: WalletCards },
  { href: "/analytics", label: "Analytics", icon: BarChart3 },
  { href: "/debts", label: "Money Owed", icon: ArrowLeftRight },
  { href: "/budgets", label: "Budgets", icon: CircleDollarSign },
  { href: "/predictions", label: "Predictions & Insights", icon: Sparkles },
  { href: "/goals", label: "Savings Goals", icon: Target },
];
const more = [
  { href: "/calendar", label: "Spending calendar", icon: CalendarDays },
  { href: "/settings", label: "Profile & settings", icon: Settings2 },
];

export function AppShell({
  children,
  profile,
  categories,
  unreadCount = 0,
}: {
  children: React.ReactNode;
  profile: Profile;
  categories: Category[];
  unreadCount?: number;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpenPath, setMobileOpenPath] = useState<string | null>(null);
  const [moreOpenPath, setMoreOpenPath] = useState<string | null>(null);
  const [searchOpenPath, setSearchOpenPath] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState("");

  const mobileOpen = mobileOpenPath === pathname;
  const moreOpen = moreOpenPath === pathname;
  const searchOpen = searchOpenPath === pathname;

  useEffect(() => {
    const routes = [...nav, ...more].map((item) => item.href).filter((href) => href !== pathname);
    let cancelled = false;
    const timer = window.setTimeout(() => {
      routes.forEach((href, index) => {
        window.setTimeout(() => {
          if (!cancelled) router.prefetch(href);
        }, index * 120);
      });
    }, 350);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [pathname, router]);

  const name = profile?.display_name?.trim() || profile?.email?.split("@")[0] || "Your account";
  const initials = name
    .split(/\s+/)
    .slice(0, 2)
    .map((s) => s[0]?.toUpperCase())
    .join("");

  function handleSearchSubmit(event: React.FormEvent) {
    event.preventDefault();
    const q = searchTerm.trim();
    router.push(q ? `/expenses?q=${encodeURIComponent(q)}` : "/expenses");
    setSearchOpenPath(null);
  }

  const link = (item: (typeof nav)[number] | (typeof more)[number], compact = false) => {
    const active = pathname === item.href || (item.href !== "/dashboard" && pathname.startsWith(item.href));
    const Icon = item.icon;
    return (
      <Link
        key={item.href}
        href={item.href}
        aria-current={active ? "page" : undefined}
        title={compact ? item.label : undefined}
        onMouseEnter={() => router.prefetch(item.href)}
        onFocus={() => router.prefetch(item.href)}
        onClick={() => setMobileOpenPath(null)}
        className={`group relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-[13px] font-medium transition-all ${
          active
            ? "bg-gradient-to-r from-[#79e4bd]/16 via-[#79e4bd]/10 to-[#67c6f2]/8 text-[#a6f4d7] shadow-[inset_0_0_0_1px_rgba(121,228,189,.26)]"
            : "text-[#94a3a3] hover:bg-white/[.045] hover:text-[#f0f6f3]"
        }`}
      >
        {active && !compact && (
          <span aria-hidden="true" className="absolute left-0 top-1/2 h-5 w-1 -translate-y-1/2 rounded-r-full bg-gradient-to-b from-[#8cf0cb] to-[#67c6f2]" />
        )}
        <Icon size={17} strokeWidth={active ? 2.15 : 1.75} className="shrink-0" />
        <span className={compact ? "sr-only" : ""}>{item.label}</span>
      </Link>
    );
  };

  return (
    <div className="app-bg flex min-h-dvh overflow-x-clip">
      <AuthSessionKeeper />

      <aside
        className={`fixed inset-y-0 left-0 z-40 hidden border-r border-white/[.07] bg-[#090c0f]/95 px-3 py-5 backdrop-blur-xl transition-[width] duration-200 lg:flex lg:flex-col ${
          collapsed ? "w-[76px]" : "w-[248px]"
        }`}
      >
        <div className={`mb-9 flex items-center ${collapsed ? "justify-center" : "justify-between px-2"}`}>
          <Link href="/dashboard" className="flex items-center gap-3 overflow-hidden">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#80e6c1]/20 bg-[#80e6c1]/[.08] text-[#80e6c1]">
              <CreditCard size={19} />
            </span>
            {!collapsed && (
              <span className="min-w-0">
                <span className="block text-[14px] font-semibold tracking-[.03em] text-[#eef5f1]">
                  Vault<span className="text-[#81e4bf]">Vanish</span>
                </span>
                <span className="mt-0.5 block text-[9px] tracking-[.15em] text-[#78827f]">PERSONAL FINANCE</span>
              </span>
            )}
          </Link>
          {!collapsed && (
            <button
              aria-label="Collapse navigation"
              className="rounded-lg border border-white/[.14] bg-white/[.04] p-1.5 text-[#8ca09b] transition hover:border-[#79e4bd]/40 hover:bg-white/[.08] hover:text-white"
              onClick={() => setCollapsed(true)}
            >
              <ChevronLeft size={16} />
            </button>
          )}
        </div>
        {collapsed && (
          <button
            aria-label="Expand navigation"
            className="mb-6 self-center rounded-lg border border-white/[.14] bg-white/[.04] p-1.5 text-[#8ca09b] transition hover:border-[#79e4bd]/40 hover:bg-white/[.08] hover:text-white"
            onClick={() => setCollapsed(false)}
          >
            <ChevronRight size={16} />
          </button>
        )}
        <p className={`eyebrow mb-2 px-3 ${collapsed ? "sr-only" : ""}`}>Workspace</p>
        <nav aria-label="Main navigation" className="space-y-1">
          {nav.map((item) => link(item, collapsed))}
        </nav>
        <p className={`eyebrow mb-2 mt-8 px-3 ${collapsed ? "sr-only" : ""}`}>More</p>
        <nav aria-label="Additional navigation" className="space-y-1">
          {more.map((item) => link(item, collapsed))}
        </nav>
        <div className="mt-auto border-t border-white/[.07] pt-4">
          <div className={`mb-3 flex items-center gap-3 px-2 ${collapsed ? "justify-center" : ""}`}>
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#18201f] text-[11px] font-semibold text-[#a5e9cf]">
              {initials || "V"}
            </div>
            {!collapsed && (
              <div className="min-w-0">
                <p className="truncate text-xs font-medium text-[#dbe2df]">{name}</p>
                <p className="truncate text-[10px] text-[#77827f]">{profile?.email}</p>
              </div>
            )}
          </div>
          <form action={signOut}>
            <button
              className={`btn btn-ghost w-full justify-start min-h-9 px-3 text-xs ${
                collapsed ? "!justify-center !px-0" : ""
              }`}
              title={collapsed ? "Sign out" : undefined}
            >
              <LogOut size={15} />
              {!collapsed && "Sign out"}
            </button>
          </form>
        </div>
      </aside>

      <div className={`flex min-h-dvh min-w-0 flex-1 flex-col transition-[margin] duration-200 ${collapsed ? "lg:ml-[76px]" : "lg:ml-[248px]"}`}>
        <header className="sticky top-0 z-30 border-b border-white/[.06] bg-[#080b0e]/85 px-4 backdrop-blur-xl sm:px-7 lg:px-9">
          <div className="flex h-[62px] items-center justify-between gap-3 sm:h-[66px]">
            <div className="flex min-w-0 items-center gap-2.5">
              <button
                className="rounded-lg p-2 text-[#aab5b3] hover:bg-white/5 lg:hidden"
                aria-label="Open navigation"
                onClick={() => setMobileOpenPath(pathname)}
              >
                <Menu size={19} />
              </button>
              <Link href="/dashboard" className="truncate text-sm font-semibold tracking-wide text-[#e7eeeb] lg:hidden">
                Vault<span className="text-[#81e4bf]">Vanish</span>
              </Link>
              <div className="hidden items-center gap-2 lg:flex">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-[#79e4bd]/22 bg-[#79e4bd]/[.08] px-2.5 py-1 text-[10px] font-semibold tracking-wider text-[#95ebd0]">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#79e4bd]" />
                  INR · IST
                </span>
                <p className="text-xs text-[#83928f]">Your money, seen clearly.</p>
              </div>
            </div>

            <div className="flex items-center gap-2 sm:gap-3">
              <form onSubmit={handleSearchSubmit} className="relative hidden md:block">
                <Search size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#74807d]" />
                <input
                  type="search"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Search expenses…"
                  aria-label="Global expense search"
                  className="h-9 w-52 rounded-xl border border-white/[.08] bg-[#0e1317] pl-9 pr-3 text-xs text-[#e6eeea] placeholder-[#65716d] transition-all focus:w-64 focus:border-[#79e4bd]/45 focus:outline-none"
                />
              </form>
              <button
                type="button"
                aria-label="Search expenses"
                onClick={() => setSearchOpenPath((prev) => (prev === pathname ? null : pathname))}
                className="rounded-xl border border-white/[.14] bg-white/[.04] p-2 text-[#9aa6a4] transition hover:border-[#79e4bd]/40 hover:bg-white/[.08] hover:text-white md:hidden"
              >
                <Search size={17} />
              </button>
              <Link
                href="/settings#notifications"
                aria-label={`Notifications${unreadCount > 0 ? ` (${unreadCount} unread)` : ""}`}
                className="relative rounded-xl border border-white/[.14] bg-white/[.04] p-2 text-[#9aa6a4] transition hover:border-[#79e4bd]/40 hover:bg-white/[.08] hover:text-white"
              >
                <Bell size={17} />
                {unreadCount > 0 && (
                  <span className="absolute right-1 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#79e4bd] px-1 text-[9px] font-bold text-[#07110d]">
                    {unreadCount > 9 ? "9+" : unreadCount}
                  </span>
                )}
              </Link>
              <Link
                href="/settings#profile"
                aria-label="Profile settings"
                className="hidden h-8 w-8 items-center justify-center rounded-full border border-[#8de4c5]/20 bg-[#14211d] text-[11px] font-semibold text-[#a8f0d5] sm:flex"
              >
                {initials || "V"}
              </Link>
            </div>
          </div>

          {searchOpen && (
            <form onSubmit={handleSearchSubmit} className="flex items-center gap-2 border-t border-white/[.06] py-2.5 md:hidden">
              <div className="relative flex-1">
                <Search size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#74807d]" />
                <input
                  type="search"
                  autoFocus
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Search expenses by title or note…"
                  className="field !min-h-10 pl-9 text-xs"
                />
              </div>
              <button type="submit" className="btn btn-primary !min-h-10 !px-3 text-xs">
                Find
              </button>
            </form>
          )}
        </header>

        <main className="mx-auto w-full max-w-[1500px] min-w-0 flex-1 px-3.5 pb-28 pt-5 sm:px-7 sm:pt-9 lg:px-9 lg:pb-10">
          {children}
        </main>
      </div>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm lg:hidden" onClick={() => setMobileOpenPath(null)}>
          <div className="flex h-full w-[min(84vw,310px)] flex-col border-r border-white/10 bg-[#0b0f12] p-4" onClick={(e) => e.stopPropagation()}>
            <div className="mb-6 flex items-center justify-between">
              <span className="text-sm font-semibold">
                Vault<span className="text-[#81e4bf]">Vanish</span>
              </span>
              <button className="p-2 text-[#9aa6a4]" aria-label="Close navigation" onClick={() => setMobileOpenPath(null)}>
                <X size={18} />
              </button>
            </div>
            <div className="mb-4 flex items-center gap-3 rounded-xl border border-white/[.07] bg-white/[.02] p-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#18201f] text-xs font-semibold text-[#a5e9cf]">
                {initials || "V"}
              </div>
              <div className="min-w-0">
                <p className="truncate text-xs font-medium text-[#dbe2df]">{name}</p>
                <p className="truncate text-[10px] text-[#77827f]">{profile?.email}</p>
              </div>
            </div>
            <nav aria-label="Mobile navigation" className="flex-1 space-y-1 overflow-y-auto">
              {nav.map((item) => link(item))}
              {more.map((item) => link(item))}
            </nav>
            <form action={signOut} className="mt-3 border-t border-white/[.07] pt-3">
              <button className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm text-[#919ca3] hover:bg-white/[.04] hover:text-white">
                <LogOut size={16} />
                Sign out
              </button>
            </form>
          </div>
        </div>
      )}

      {moreOpen && <div className="fixed inset-0 z-30 bg-black/40 lg:hidden" onClick={() => setMoreOpenPath(null)} />}

      <nav
        aria-label="Mobile bottom navigation"
        className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t border-white/[.08] bg-[#090d10]/95 px-1 pb-[max(.35rem,env(safe-area-inset-bottom))] pt-1.5 backdrop-blur-xl lg:hidden"
      >
        {nav.slice(0, 4).map((item) => {
          const Icon = item.icon;
          const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
          return (
            <Link
              href={item.href}
              key={item.href}
              onMouseEnter={() => router.prefetch(item.href)}
              className={`flex min-h-12 flex-col items-center justify-center gap-1 text-[10px] font-medium ${
                active ? "text-[#94e8ca]" : "text-[#788480]"
              }`}
            >
              <Icon size={18} />
              <span>{item.label === "Money Owed" ? "Owed" : item.label}</span>
            </Link>
          );
        })}
        <div className="relative flex justify-center">
          <button
            type="button"
            aria-expanded={moreOpen}
            aria-label="More sections"
            onClick={() => setMoreOpenPath((prev) => (prev === pathname ? null : pathname))}
            className={`flex min-h-12 w-full flex-col items-center justify-center gap-1 text-[10px] ${
              moreOpen ? "text-[#94e8ca]" : "text-[#788480]"
            }`}
          >
            <Menu size={18} />
            <span>More</span>
          </button>
          {moreOpen && (
            <div className="absolute bottom-14 right-1 z-40 flex w-56 flex-col rounded-xl border border-white/10 bg-[#11171a] p-2 shadow-2xl">
              {[...nav.slice(4), ...more].map((item) => {
                const Icon = item.icon;
                const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMoreOpenPath(null)}
                    className={`flex items-center gap-2.5 rounded-lg px-3 py-2.5 text-xs ${
                      active ? "bg-[#192b24] text-[#9ae9cc]" : "text-[#c5cfcb] hover:bg-white/5"
                    }`}
                  >
                    <Icon size={15} />
                    {item.label}
                  </Link>
                );
              })}
              <form action={signOut} className="mt-1 border-t border-white/[.07] pt-1">
                <button className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2.5 text-xs text-[#c5cfcb] hover:bg-white/5">
                  <LogOut size={15} />
                  Sign out
                </button>
              </form>
            </div>
          )}
        </div>
      </nav>

      <ExpenseEditor categories={categories} returnTo={pathname || "/expenses"} floatingTrigger />
    </div>
  );
}
