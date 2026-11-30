import { createBrowserClient } from "@supabase/ssr";
import { PERSISTENT_MAX_AGE, REMEMBER_COOKIE } from "@/lib/supabase/cookies";

function shouldRememberInBrowser() {
  if (typeof document === "undefined") return true;
  return !document.cookie.split(";").some(part => part.trim() === `${REMEMBER_COOKIE}=0`);
}

export function createClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) throw new Error("Supabase is not configured. Add the public project URL and publishable key.");
  const remember = shouldRememberInBrowser();
  return createBrowserClient(url, key, {
    cookieOptions: remember
      ? { path: "/", sameSite: "lax", maxAge: PERSISTENT_MAX_AGE }
      : { path: "/", sameSite: "lax" },
  });
}
