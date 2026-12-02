import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export default async function Home() {
  try {
    const supabase = await createClient();
    const { data } = await supabase.auth.getSession();
    redirect(data.session?.user ? "/dashboard" : "/login");
  } catch (error) {
    if (error && typeof error === "object" && "digest" in error) throw error;
    redirect("/login");
  }
}
