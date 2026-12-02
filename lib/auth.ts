import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export const requireAuth = cache(async () => {
  const supabase = await createClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();
  if (error || !user) redirect("/login");
  return { supabase, user };
});

export const getCurrentProfile = cache(async () => {
  const { supabase, user } = await requireAuth();
  const { data: profile } = await supabase.from("profiles").select("*").eq("id", user.id).maybeSingle();
  if (!profile) {
    await supabase.from("profiles").upsert({
      id: user.id,
      display_name: user.user_metadata?.full_name ?? user.user_metadata?.name ?? "",
      email: user.email ?? "",
      avatar_url: user.user_metadata?.avatar_url ?? null,
    });
  }
  return profile;
});

export const requireUser = cache(async () => {
  const [{ supabase, user }, profile] = await Promise.all([requireAuth(), getCurrentProfile()]);
  return { supabase, user, profile };
});
