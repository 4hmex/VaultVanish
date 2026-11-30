"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { createClient } from "@/lib/supabase/client";

export function AuthSessionKeeper() {
  const router = useRouter();

  useEffect(() => {
    let client: ReturnType<typeof createClient> | null = null;
    try {
      client = createClient();
    } catch {
      return;
    }

    client.auth.startAutoRefresh();

    const syncSession = () => {
      if (document.visibilityState === "visible") {
        client?.auth.startAutoRefresh();
        client?.auth.getSession().catch(() => {});
      } else {
        client?.auth.stopAutoRefresh();
      }
    };

    const { data: { subscription } } = client.auth.onAuthStateChange((event) => {
      if (event === "SIGNED_OUT") {
        router.replace("/login");
        router.refresh();
      }
    });

    document.addEventListener("visibilitychange", syncSession);
    window.addEventListener("focus", syncSession);

    return () => {
      client?.auth.stopAutoRefresh();
      subscription.unsubscribe();
      document.removeEventListener("visibilitychange", syncSession);
      window.removeEventListener("focus", syncSession);
    };
  }, [router]);

  return null;
}
