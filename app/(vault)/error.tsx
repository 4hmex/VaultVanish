"use client";

import { useEffect } from "react";
import { AlertTriangle, RotateCcw } from "lucide-react";

export default function VaultError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error("Vault section failed to render", error);
  }, [error]);

  return (
    <section role="alert" className="hero-panel mx-auto flex min-h-72 max-w-2xl flex-col items-start justify-center p-6 sm:p-9">
      <span className="mb-4 flex h-11 w-11 items-center justify-center rounded-2xl border border-[#f2958d]/25 bg-[#f2958d]/10 text-[#f5aaa2]">
        <AlertTriangle size={20} />
      </span>
      <p className="eyebrow mb-2">This section hit a problem</p>
      <h1 className="text-2xl font-bold tracking-tight text-[#f3f7f5]">Your data is safe</h1>
      <p className="mt-2 max-w-lg text-sm leading-relaxed text-[#a0aca7]">
        The page could not finish loading. Try again; if it continues, check your connection and reload the app.
      </p>
      <button type="button" onClick={reset} className="btn btn-primary mt-5">
        <RotateCcw size={15} />
        Try again
      </button>
      {error.digest && <p className="mt-4 text-[11px] text-[#74817b]">Reference: {error.digest}</p>}
    </section>
  );
}
