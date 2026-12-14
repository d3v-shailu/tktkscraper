import Link from "next/link";

export default function NotFound() {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-4 px-6 text-center">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/veltrix-logo.png" alt="" className="h-12 w-12 rounded-xl object-cover" />
      <p className="font-mono text-[11px] uppercase tracking-widest text-muted">404 · not found</p>
      <h1 className="text-2xl font-semibold tracking-tight">This page does not exist</h1>
      <p className="max-w-sm text-sm leading-relaxed text-muted">
        The link may be old or mistyped. Your dashboard and its automation were not affected.
      </p>
      <div className="mt-2 flex flex-wrap items-center justify-center gap-3">
        <Link
          href="/dashboard"
          className="rounded-xl border border-accent/40 bg-accent/10 px-4 py-2.5 text-sm font-medium text-text transition-colors hover:bg-accent/20"
        >
          Open dashboard
        </Link>
        <Link
          href="/"
          className="rounded-xl border border-border px-4 py-2.5 text-sm text-muted transition-colors hover:text-text"
        >
          Go home
        </Link>
      </div>
    </main>
  );
}
