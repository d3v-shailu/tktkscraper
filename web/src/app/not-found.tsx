import Link from "next/link";

export default function NotFound() {
  return (
    <main className="hero-surface relative flex min-h-dvh flex-col items-center justify-center overflow-hidden px-6 text-center">
      <div aria-hidden className="aurora-grid pointer-events-none absolute inset-0 opacity-60" />
      <div aria-hidden className="hero-glow pointer-events-none absolute inset-0" />
      <div className="glass-strong glass-sheen glass-ring relative flex w-full max-w-md flex-col items-center gap-4 rounded-3xl p-10">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/veltrix-logo.png" alt="VELTRIX" className="h-14 w-14 rounded-2xl object-cover shadow-lg" />
        <p className="kicker">404 · not found</p>
        <h1 className="text-2xl font-semibold tracking-tight">This page does not exist</h1>
        <p className="max-w-xs text-sm leading-relaxed text-muted">
          The link may be old or mistyped. Your dashboard and its automation were not affected.
        </p>
        <div className="mt-2 flex flex-wrap items-center justify-center gap-3">
          <Link href="/dashboard" className="btn-glass inline-flex items-center rounded-xl px-4 py-2.5 text-sm font-medium">
            Open dashboard
          </Link>
          <Link href="/" className="btn-outline inline-flex items-center rounded-xl px-4 py-2.5 text-sm font-medium">
            Go home
          </Link>
        </div>
      </div>
    </main>
  );
}
