import { AppShell } from "@/components/app-shell";
import { getCurrentProfile, requireAuth } from "@/lib/auth";

export default async function VaultLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const { supabase, user } = await requireAuth();
  const [profile, { data: categories }, { count: unreadCount }] = await Promise.all([
    getCurrentProfile(),
    supabase.from("categories").select("id,name,color,is_archived").eq("user_id", user.id).order("name"),
    supabase.from("notifications").select("id", { count: "exact", head: true }).eq("user_id", user.id).is("read_at", null),
  ]);
  const current = profile ?? {
    display_name: user.user_metadata?.name ?? "",
    email: user.email ?? "",
    avatar_url: user.user_metadata?.avatar_url ?? null,
  };
  return (
    <AppShell profile={current} categories={categories ?? []} unreadCount={unreadCount ?? 0}>
      {children}
    </AppShell>
  );
}
