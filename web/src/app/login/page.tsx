"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { ArrowLeft, Eye, EyeOff, Mail, ShieldCheck } from "lucide-react";
import { supabaseBrowser } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/controls";
import { ErrorNote } from "@/components/ui/feedback";

function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const next = params.get("next") || "/dashboard";
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setNotice("");
    setBusy(true);
    try {
      const auth = supabaseBrowser().auth;
      const result =
        mode === "signin"
          ? await auth.signInWithPassword({ email, password })
          : await auth.signUp({
              email,
              password,
              // The confirmation email must return to THIS deployment, not the
              // Supabase project's Site URL (which may point at localhost).
              // Supabase must also whitelist this origin under
              // Authentication → URL Configuration → Redirect URLs.
              options: {
                emailRedirectTo: `${window.location.origin}/login?next=${encodeURIComponent(next)}`,
              },
            });
      if (result.error) {
        setError(result.error.message);
        return;
      }
      if (mode === "signup" && !result.data.session) {
        setNotice("Check your inbox: confirm your email, then sign in.");
        return;
      }
      router.push(next);
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45, ease: [0.21, 0.6, 0.35, 1] }}
      className="glass-strong glass-sheen glass-ring relative w-full max-w-md rounded-3xl p-8"
    >
      <Link
        href="/"
        className="mb-6 inline-flex items-center gap-1.5 text-xs text-muted transition-colors hover:text-text"
      >
        <ArrowLeft size={12} aria-hidden /> Back to home
      </Link>
      <div className="flex items-center gap-3">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/veltrix-logo.png" alt="VELTRIX logo" className="h-11 w-11 rounded-2xl object-cover shadow-lg" />
        <div>
          <p className="kicker">VELTRIX</p>
          <h1 className="text-xl font-semibold leading-tight tracking-tight">
            {mode === "signin" ? "Welcome back" : "Create your account"}
          </h1>
        </div>
      </div>
      <p className="mt-4 text-xs leading-relaxed text-muted">
        {mode === "signin"
          ? "Sign in to your Brand & Gold command center."
          : "Start automating your short-video pipeline in a minute."}
      </p>
      {mode === "signin" ? (
        <button
          type="button"
          onClick={async () => {
            if (!email.trim()) {
              setError("Enter your email above first, then tap forgot password.");
              return;
            }
            setError("");
            try {
              const { error: resetError } = await supabaseBrowser().auth.resetPasswordForEmail(email.trim(), {
                redirectTo: `${window.location.origin}/login`,
              });
              if (resetError) throw resetError;
              setError("");
              setNotice("Password reset link sent — check your inbox.");
            } catch (err) {
              setError(err instanceof Error ? err.message : "Could not send the reset email.");
            }
          }}
          className="-mt-1 self-start text-xs text-muted underline-offset-2 transition-colors hover:text-text hover:underline"
        >
          Forgot password?
        </button>
      ) : null}

      <form onSubmit={submit} className="mt-5 space-y-3">
        <Field label="Email">
          <Input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            autoComplete="email"
          />
        </Field>
        <Field label="Password" hint={mode === "signup" ? "At least 6 characters." : undefined}>
          <div className="relative">
            <Input
              type={showPw ? "text" : "password"}
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete={mode === "signin" ? "current-password" : "new-password"}
              className="pr-10"
            />
            <button
              type="button"
              onClick={() => setShowPw((v) => !v)}
              aria-label={showPw ? "Hide password" : "Show password"}
              className="absolute right-2 top-1/2 grid h-8 w-8 -translate-y-1/2 place-items-center rounded-lg text-muted transition-colors hover:text-text"
            >
              {showPw ? <EyeOff size={15} /> : <Eye size={15} />}
            </button>
          </div>
        </Field>
        <ErrorNote>{error}</ErrorNote>
        {notice ? (
          <div className="rounded-xl border border-ok/30 bg-ok/10 px-3 py-2 text-xs text-ok backdrop-blur-sm">
            {notice}
          </div>
        ) : null}
        <Button type="submit" disabled={busy} className="w-full">
          {busy ? "Working…" : mode === "signin" ? "Sign in" : "Create account"}
        </Button>
      </form>
      <button
        type="button"
        className="mt-4 flex w-full items-center justify-center gap-1.5 text-center text-xs text-muted transition-colors hover:text-text"
        onClick={() => {
          setMode(mode === "signin" ? "signup" : "signin");
          setError("");
          setNotice("");
        }}
      >
        <Mail size={12} />
        {mode === "signin" ? "No account yet? Create one" : "Already have an account? Sign in"}
      </button>
      <p className="mt-6 flex items-center justify-center gap-1.5 border-t border-border/60 pt-4 text-[11px] text-faint">
        <ShieldCheck size={12} className="text-gold-ink" aria-hidden />
        Bring your own keys · your data stays in Supabase
      </p>
    </motion.div>
  );
}

export default function LoginPage() {
  return (
    <main className="hero-surface relative flex min-h-dvh items-center justify-center overflow-hidden px-4 py-10">
      <div aria-hidden className="aurora-grid pointer-events-none absolute inset-0 opacity-70" />
      <div aria-hidden className="hero-glow pointer-events-none absolute inset-0" />
      <div aria-hidden className="pointer-events-none absolute -left-32 top-1/3 h-80 w-80 rounded-full bg-gold/10 blur-3xl" />
      <div className="relative w-full flex justify-center">
        <Suspense fallback={null}>
          <LoginForm />
        </Suspense>
      </div>
    </main>
  );
}
