"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    const supabase = createClient();
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) {
      setError(error.message);
      setLoading(false);
      return;
    }
    router.push("/");
    router.refresh();
  }

  return (
    <div className="w-full max-w-md mx-auto flex flex-col min-h-full justify-center px-6 py-12">
      <div className="flex items-center gap-3 mb-10">
        <span className="material-symbols-outlined text-primary text-[32px]">gavel</span>
        <div>
          <h1 className="font-headline-lg text-headline-md text-primary font-bold leading-none">CaseFlow</h1>
          <p className="font-label-mono text-on-surface-variant uppercase mt-1">Dispute operations</p>
        </div>
      </div>

      <form onSubmit={onSubmit} className="space-y-5">
        <div>
          <label className="font-label-mono text-on-surface-variant block mb-2">Email</label>
          <input
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="w-full bg-[#050505] border border-[#222222] rounded-lg px-4 py-3 text-on-background font-body-md"
            placeholder="you@wei.co"
          />
        </div>
        <div>
          <label className="font-label-mono text-on-surface-variant block mb-2">Password</label>
          <input
            type="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="w-full bg-[#050505] border border-[#222222] rounded-lg px-4 py-3 text-on-background font-body-md"
            placeholder="••••••••"
          />
        </div>

        {error && (
          <div className="bg-error/5 border border-error/20 rounded-lg p-3 flex items-center gap-2">
            <span className="material-symbols-outlined text-error text-[18px]">error</span>
            <span className="text-body-md text-error">{error}</span>
          </div>
        )}

        <button
          type="submit"
          disabled={loading}
          className="w-full py-4 rounded-xl bg-primary text-on-primary font-bold active:scale-95 transition-transform shadow-[0_0_24px_rgba(255,217,153,0.15)] disabled:opacity-60"
        >
          {loading ? "Signing in…" : "Sign in"}
        </button>
      </form>

      <p className="text-[12px] text-on-surface-variant/60 mt-8 text-center">
        Managers see all disputes · agents see their assigned cases. Access is enforced by row-level security.
      </p>
    </div>
  );
}
