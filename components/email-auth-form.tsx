"use client";

import { useState } from "react";
import { useFormStatus } from "react-dom";
import { Check, Eye, EyeOff, Loader2, X } from "lucide-react";
import { signInWithPassword, signUpWithPassword } from "@/app/actions";

const STORAGE_EMAIL_KEY = "vv_remembered_email";
const STORAGE_REMEMBER_KEY = "vv_remember_me";

function SubmitButton({ mode }: { mode: "signin" | "signup" }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending} className="btn btn-primary h-12 w-full text-sm disabled:opacity-70">
      {pending ? (
        <>
          <Loader2 size={16} className="animate-spin" />
          {mode === "signin" ? "Signing in…" : "Creating account…"}
        </>
      ) : mode === "signin" ? (
        "Sign in"
      ) : (
        "Create account"
      )}
    </button>
  );
}

export function EmailAuthForm({
  error,
  success,
  savedEmail = "",
  defaultRemember = true,
}: {
  error?: string;
  success?: string;
  savedEmail?: string;
  defaultRemember?: boolean;
}) {
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [email, setEmail] = useState(savedEmail);
  const [rememberMe, setRememberMe] = useState(defaultRemember);
  const [showPassword, setShowPassword] = useState(false);

  function handleSubmit() {
    try {
      window.localStorage.setItem(STORAGE_REMEMBER_KEY, rememberMe ? "1" : "0");
      if (rememberMe && email.trim()) {
        window.localStorage.setItem(STORAGE_EMAIL_KEY, email.trim().toLowerCase());
      } else {
        window.localStorage.removeItem(STORAGE_EMAIL_KEY);
      }
    } catch {
      /* ignore storage access errors */
    }
  }

  function clearRememberedEmail() {
    setEmail("");
    try {
      window.localStorage.removeItem(STORAGE_EMAIL_KEY);
    } catch {
      /* ignore */
    }
  }

  return (
    <div className="mt-7">
      <div role="tablist" aria-label="Account access" className="grid grid-cols-2 rounded-xl border border-white/[.08] bg-black/20 p-1">
        <button
          type="button"
          role="tab"
          aria-selected={mode === "signin"}
          onClick={() => setMode("signin")}
          className={`rounded-lg px-3 py-2.5 text-xs font-semibold transition ${mode === "signin" ? "bg-[#202a29] text-[#a5efd2]" : "text-[#85918d]"}`}
        >
          Sign in
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mode === "signup"}
          onClick={() => setMode("signup")}
          className={`rounded-lg px-3 py-2.5 text-xs font-semibold transition ${mode === "signup" ? "bg-[#202a29] text-[#a5efd2]" : "text-[#85918d]"}`}
        >
          Create account
        </button>
      </div>

      {error && (
        <p role="alert" className="mt-4 rounded-lg border border-[#f4877a]/20 bg-[#411d1b]/35 p-3 text-xs text-[#ffb9ae]">
          {error}
        </p>
      )}
      {success && (
        <p role="status" className="mt-4 rounded-lg border border-[#80e6c1]/20 bg-[#17352c]/35 p-3 text-xs text-[#a5efd2]">
          {success}
        </p>
      )}

      <form
        key={mode}
        action={mode === "signin" ? signInWithPassword : signUpWithPassword}
        onSubmit={handleSubmit}
        className="mt-4 space-y-4"
      >
        {mode === "signup" && (
          <label className="block">
            <span className="label">
              Name <span className="font-normal text-[#77837d]">(optional)</span>
            </span>
            <input className="field" name="display_name" autoComplete="name" maxLength={100} />
          </label>
        )}

        <label className="block">
          <div className="mb-1.5 flex items-center justify-between gap-2">
            <span className="label !mb-0">Email</span>
            {email && mode === "signin" && (
              <button
                type="button"
                onClick={clearRememberedEmail}
                className="inline-flex items-center gap-1 text-[11px] text-[#7edab8] hover:underline"
              >
                <X size={11} />
                Switch account
              </button>
            )}
          </div>
          <input
            className="field"
            type="email"
            name="email"
            autoComplete={mode === "signin" ? "username email" : "email"}
            inputMode="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
        </label>

        <label className="block">
          <span className="label">Password</span>
          <div className="relative">
            <input
              className="field pr-11"
              type={showPassword ? "text" : "password"}
              name="password"
              autoComplete={mode === "signin" ? "current-password" : "new-password"}
              minLength={8}
              required
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={showPassword ? "Hide password" : "Show password"}
              className="absolute right-2 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-[#889490] hover:bg-white/[.05] hover:text-white"
            >
              {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
            </button>
          </div>
          {mode === "signup" && <span className="mt-1 block text-[10px] text-[#74807b]">Use at least 8 characters.</span>}
        </label>

        <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-white/[.07] bg-white/[.02] p-3 transition hover:border-[#80e6c1]/25">
          <span className="relative mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center">
            <input
              type="checkbox"
              name="remember_me"
              value="on"
              checked={rememberMe}
              onChange={(e) => setRememberMe(e.target.checked)}
              className="peer sr-only"
            />
            <span className="flex h-4 w-4 items-center justify-center rounded border border-white/25 bg-[#0a0e12] transition peer-checked:border-[#79e4bd] peer-checked:bg-[#79e4bd] peer-focus-visible:ring-2 peer-focus-visible:ring-[#79e4bd]/60">
              {rememberMe && <Check size={11} strokeWidth={3} className="text-[#07110d]" />}
            </span>
          </span>
          <span className="min-w-0">
            <span className="block text-xs font-medium text-[#dde6e1]">Remember me on this device</span>
            <span className="mt-0.5 block text-[10px] leading-4 text-[#7d8a85]">
              Keeps your session signed in automatically across visits and refreshes.
            </span>
          </span>
        </label>

        <SubmitButton mode={mode} />
      </form>

      <p className="mt-4 text-center text-[11px] leading-5 text-[#727d7b]">
        Supabase email and password authentication.
        <br />
        Your financial records stay private to your account.
      </p>
    </div>
  );
}
