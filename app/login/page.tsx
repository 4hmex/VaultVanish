import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { ArrowRight, Fingerprint, ShieldCheck, WalletCards } from "lucide-react";
import { EmailAuthForm } from "@/components/email-auth-form";
import { REMEMBER_COOKIE, SAVED_EMAIL_COOKIE } from "@/lib/supabase/cookies";
import { createClient } from "@/lib/supabase/server";

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ error?: string; success?: string }> }) {
  const params = await searchParams;
  const cookieStore = await cookies();
  const savedEmail = cookieStore.get(SAVED_EMAIL_COOKIE)?.value ?? "";
  const defaultRemember = cookieStore.get(REMEMBER_COOKIE)?.value !== "0";

  try {
    const supabase = await createClient();
    const { data } = await supabase.auth.getSession();
    if (data.session?.user) redirect("/dashboard");
  } catch (error) {
    if (error && typeof error === "object" && "digest" in error) throw error;
  }

  return (
    <main className="app-bg relative flex min-h-dvh items-center justify-center overflow-hidden px-4 py-8 sm:py-12">
      <div className="pointer-events-none absolute left-[50%] top-[10%] h-[440px] w-[440px] -translate-x-1/2 rounded-full bg-[#4bbf97]/[.07] blur-[110px]" />
      <div className="relative grid w-full max-w-5xl overflow-hidden rounded-[26px] border border-white/[.08] bg-[#101519]/90 shadow-[0_40px_120px_rgba(0,0,0,.5)] md:grid-cols-[1.1fr_.9fr]">
        <section className="relative hidden min-h-[590px] flex-col justify-between overflow-hidden border-r border-white/[.06] bg-[radial-gradient(ellipse_at_14%_13%,rgba(89,192,152,.15),transparent_42%),linear-gradient(150deg,#121a1a,#101519_60%)] p-10 md:flex lg:p-14">
          <div className="relative z-10 flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#80e6c1]/25 bg-[#80e6c1]/[.09] text-[#80e6c1]">
              <WalletCards size={20} />
            </span>
            <span className="text-base font-semibold tracking-wide">
              Vault<span className="text-[#80e6c1]">Vanish</span>
            </span>
          </div>
          <div className="relative z-10 max-w-sm">
            <p className="eyebrow mb-4">A clearer relationship with money</p>
            <h1 className="text-4xl font-semibold leading-[1.13] tracking-[-.045em] text-[#f1f6f2] lg:text-[46px]">
              Know where it goes. <span className="text-[#83e5c0]">Choose what comes next.</span>
            </h1>
            <p className="mt-5 text-sm leading-7 text-[#9aa7a1]">
              A private place for everyday spending, the money you owe, and the goals you’re working toward.
            </p>
          </div>
          <div className="relative z-10 grid grid-cols-3 gap-3">
            {[
              [Fingerprint, "Private by design"],
              [ShieldCheck, "Your data stays yours"],
              [ArrowRight, "Built for clarity"],
            ].map(([Icon, label]) => {
              const I = Icon as typeof Fingerprint;
              return (
                <div key={String(label)} className="rounded-xl border border-white/[.07] bg-black/10 p-3">
                  <I size={15} className="mb-2 text-[#81dcb9]" />
                  <p className="text-[10px] leading-snug text-[#87938d]">{String(label)}</p>
                </div>
              );
            })}
          </div>
          <div className="pointer-events-none absolute -bottom-20 -right-10 h-72 w-72 rounded-full border border-[#7bd9b4]/[.07]" />
          <div className="pointer-events-none absolute -bottom-10 -right-0 h-48 w-48 rounded-full border border-[#7bd9b4]/[.07]" />
        </section>

        <section className="flex min-h-[540px] flex-col justify-center px-5 py-9 sm:min-h-[590px] sm:px-12 sm:py-12 lg:px-14">
          <div className="mb-8 flex items-center gap-3 md:hidden sm:mb-12">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#80e6c1]/25 bg-[#80e6c1]/[.09] text-[#80e6c1]">
              <WalletCards size={20} />
            </span>
            <span className="text-base font-semibold">
              Vault<span className="text-[#80e6c1]">Vanish</span>
            </span>
          </div>
          <p className="eyebrow mb-3">Welcome to VaultVanish</p>
          <h2 className="text-2xl font-semibold tracking-[-.04em] sm:text-3xl">Your finances, in focus.</h2>
          <p className="mt-2.5 max-w-sm text-sm leading-6 text-[#929e9a]">
            Sign in to see your spending clearly and keep your records together.
          </p>
          <EmailAuthForm error={params.error} success={params.success} savedEmail={savedEmail} defaultRemember={defaultRemember} />
          {!process.env.NEXT_PUBLIC_SUPABASE_URL && (
            <p className="mt-6 rounded-lg border border-[#dfba6c]/20 bg-[#3d321b]/25 p-3 text-xs leading-5 text-[#e6cd91]">
              Set up Supabase first: copy <code>.env.example</code> to <code>.env.local</code> and add the project URL and publishable key.
            </p>
          )}
        </section>
      </div>
    </main>
  );
}
