"use client";

import Link from "next/link";
import { useState } from "react";
import {
  Activity,
  ArrowUpRight,
  BookOpen,
  CheckCircle2,
  Film,
  Heart,
  Link2,
  Play,
  Send,
  ShieldAlert,
  Sparkles,
  Store,
  TrendingUp,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardTitle } from "@/components/ui/controls";
import { ErrorNote, FadeIn, PageSkeleton } from "@/components/ui/feedback";
import { PlatformBars, StatusDonut, UploadBars } from "@/components/dashboard/charts";
import { pct, timeAgo } from "@/lib/format";
import { reconnectHref, tokenExpired } from "@/lib/connections";
import { apiSend, useApi } from "@/lib/use-api";

interface OverviewData {
  stats: {
    accounts: number;
    paused: number;
    scraped: number;
    queued: number;
    uploaded: number;
    failed: number;
    uploaded_today: number;
    success_rate: number | null;
    ai_errors_30d?: number;
  };
  metrics: { views: number; likes: number; comments: number; shares: number } | null;
  daily_uploads?: { date: string; count: number }[];
  platform_breakdown?: { platform: string; uploaded: number; pending: number; failed: number }[];
  brands?: { id: string; name: string; paused: boolean; uploaded: number; queued: number; failed: number }[];
  recent_runs: { status: string; uploaded: number; failed: number; skipped: number; started_at: string }[];
  worker_last_seen: string | null;
  logs: { id: string; level: string; source: string; message: string; created_at: string }[];
  connections: { id: string; kind: string; label: string; status: string; status_message?: string | null; account_id: string | null }[];
}

const CONNECTION_TONE: Record<string, "success" | "error" | "warning"> = {
  connected: "success",
  error: "error",
  expired: "warning",
  revoked: "error",
};

function compactNumber(value: number): string {
  if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(1)}M`;
  if (value >= 1_000) return `${(value / 1_000).toFixed(1)}k`;
  return String(value);
}

/* ------------------------------------------------------------ tiny parts -- */

function Chip({ children, tint }: { children: React.ReactNode; tint?: "primary" | "secondary" | "accent" }) {
  const cls =
    tint === "secondary"
      ? "bg-secondary/10 text-secondary ring-secondary/25"
      : tint === "accent"
        ? "bg-accent/10 text-accent ring-accent/25"
        : "bg-primary/10 text-primary ring-primary/25";
  return (
    <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl ring-1 ${cls}`}>{children}</span>
  );
}

function LiveDot({ stale }: { stale: boolean }) {
  return (
    <span className="relative flex h-2.5 w-2.5">
      <span className={`absolute inline-flex h-full w-full animate-ping rounded-full ${stale ? "bg-accent/60" : "bg-success/60"}`} />
      <span className={`relative inline-flex h-2.5 w-2.5 rounded-full ${stale ? "bg-accent" : "bg-success"}`} />
    </span>
  );
}

function Stat({
  label,
  value,
  icon,
  hint,
  href,
  tone,
  tint,
  delay = 0,
}: {
  label: string;
  value: string;
  icon: React.ReactNode;
  hint: string;
  href?: string;
  tone?: string;
  tint?: "primary" | "secondary" | "accent";
  delay?: number;
}) {
  return (
    <FadeIn delay={delay} className="h-full">
      <Card className="glass-sheen glass-hover flex h-full flex-col gap-3 p-5">
        <div className="flex items-start justify-between">
          <Chip tint={tint}>{icon}</Chip>
          {href ? (
            <Link href={href} className="text-faint transition-colors hover:text-accent" aria-label={label}>
              <ArrowUpRight size={15} />
            </Link>
          ) : null}
        </div>
        <div>
          <p className="font-mono text-[10px] tracking-widest text-muted uppercase">{label}</p>
          <p className={`mt-1 text-3xl font-semibold tracking-tight tabular-nums ${tone ?? ""}`}>{value}</p>
          <p className="mt-0.5 text-[11px] text-muted">{hint}</p>
        </div>
      </Card>
    </FadeIn>
  );
}

function WorkerPanel({ minutes, stale, queued }: { minutes: number | null; stale: boolean; queued: number }) {
  return (
    <div className="glass w-full max-w-[250px] shrink-0 rounded-2xl p-4">
      <div className="flex items-center gap-2">
        <LiveDot stale={stale} />
        <p className="text-xs font-medium">{stale ? "Worker idle" : "Automation live"}</p>
      </div>
      <p className="mt-3 font-mono text-[10px] tracking-widest text-muted uppercase">last heartbeat</p>
      <p className="text-sm">{minutes === null ? "never reported" : `${minutes} min ago`}</p>
      <div className="mt-3 border-t border-border/60 pt-3">
        <p className="font-mono text-[10px] tracking-widest text-muted uppercase">queued now</p>
        <p className="text-lg font-semibold tracking-tight">{queued}</p>
      </div>
    </div>
  );
}

export default function OverviewPage() {
  const { data, error, loading } = useApi<OverviewData>("/api/overview");
  const [runBusy, setRunBusy] = useState(false);
  const [runNote, setRunNote] = useState("");

  async function runNow() {
    setRunBusy(true);
    setRunNote("");
    try {
      await apiSend("/api/runs", "POST", {});
      setRunNote("Run requested — the worker claims it within seconds.");
    } catch (err) {
      setRunNote(err instanceof Error ? err.message : String(err));
    } finally {
      setRunBusy(false);
    }
  }

  if (loading) return <PageSkeleton />;
  if (error) return <ErrorNote>{error}</ErrorNote>;
  if (!data) return null;

  const s = data.stats;
  const workerMinutes = data.worker_last_seen
    ? Math.round((Date.now() - Date.parse(data.worker_last_seen)) / 60000)
    : null;
  const workerStale = workerMinutes === null || workerMinutes > 15;

  return (
    <div>
      {/* ------------------------------------------------------------- hero -- */}
      <FadeIn>
        <section className="glass-strong glass-sheen glass-ring relative mb-5 overflow-hidden rounded-2xl p-6 md:p-8">
          <div
            aria-hidden
            className="aurora-grid pointer-events-none absolute inset-0 opacity-60"
            style={{ maskImage: "radial-gradient(ellipse 80% 70% at 60% 0%, black 30%, transparent 100%)" }}
          />
          <div
            aria-hidden
            className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full opacity-30 blur-3xl"
            style={{ background: "radial-gradient(circle, var(--gold), transparent 70%)" }}
          />
          <div className="relative flex flex-wrap items-start justify-between gap-6">
            <div className="min-w-0 max-w-2xl">
              <p className="kicker">VELTRIX · command center</p>
              <h1 className="mt-2 text-3xl font-semibold tracking-tight md:text-4xl">
                Your short-video <span className="text-gradient">autopilot</span>
              </h1>
              <p className="mt-2 max-w-xl text-sm leading-relaxed text-muted">
                Scrapes the TikTok profiles you follow, writes titles & descriptions with your AI
                provider, then publishes to YouTube, Instagram and Facebook on the schedule you set —
                while you do literally anything else.
              </p>
              <div className="mt-5 flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => void runNow()}
                  disabled={runBusy}
                  className="btn-glass inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-medium"
                >
                  <Play size={14} className={runBusy ? "animate-pulse" : ""} />
                  {runBusy ? "Requesting…" : "Run pipeline now"}
                </button>
                <Link
                  href="/dashboard/queue"
                  className="btn-glass-soft inline-flex items-center gap-1.5 rounded-xl px-4 py-2.5 text-sm font-medium"
                >
                  <Film size={14} />
                  Open queue
                </Link>
                <Link
                  href="/dashboard/docs"
                  className="inline-flex items-center gap-1.5 rounded-xl px-3 py-2.5 text-sm text-muted transition-colors hover:text-text"
                >
                  <BookOpen size={14} />
                  Setup guide
                </Link>
              </div>
              {runNote ? <p className="mt-3 text-xs text-success">{runNote}</p> : null}
            </div>
            <WorkerPanel minutes={workerMinutes} stale={workerStale} queued={s.queued} />
          </div>
        </section>
      </FadeIn>

      {workerStale ? (
        <div className="mb-4 flex items-center gap-2 rounded-xl border border-accent/30 bg-accent/10 px-3.5 py-2.5 text-xs text-accent">
          <ShieldAlert size={14} className="shrink-0" />
          {workerMinutes === null
            ? "No worker has reported in yet — start the worker container to begin automating."
            : `The worker has not reported for ${workerMinutes} minute(s) — publishing is likely stalled.`}
        </div>
      ) : null}

      {/* ------------------------------------------- reconnect required banner -- */}
      {data.connections
        .filter((c) => c.status !== "connected" && tokenExpired(c.status, c.status_message))
        .map((c) => {
          const href = reconnectHref(c.kind, c.account_id);
          return (
            <div
              key={c.id}
              className="mb-4 flex flex-wrap items-center gap-x-2 gap-y-1 rounded-xl border border-error/30 bg-error/10 px-3.5 py-2.5 text-xs text-error"
            >
              <ShieldAlert size={14} className="shrink-0" />
              <span>
                <span className="font-semibold capitalize">{c.kind}</span> connection expired — its
                refresh token was rejected (this happens when the OAuth app is in Google “Testing”
                mode, which expires tokens after 7 days). Nothing can publish until you reconnect.
              </span>
              {href ? (
                <a
                  href={href}
                  className="btn-glass ml-auto inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[11px] font-medium"
                >
                  Reconnect {c.kind} →
                </a>
              ) : (
                <Link
                  href="/dashboard/connections"
                  className="ml-auto text-[11px] underline underline-offset-2"
                >
                  reconnect in Connections →
                </Link>
              )}
            </div>
          );
        })}

      {/* -------------------------------------------------------- stat band -- */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat
          label="Videos scraped"
          value={compactNumber(s.scraped)}
          icon={<Film size={16} />}
          hint="all-time library size"
          href="/dashboard/videos"
          delay={0.02}
        />
        <Stat
          label="Published"
          value={compactNumber(s.uploaded)}
          tone="text-primary"
          icon={<CheckCircle2 size={16} />}
          hint={`${s.uploaded_today} in the last 24h`}
          href="/dashboard/videos"
          delay={0.06}
        />
        <Stat
          label="Pending"
          value={String(s.queued)}
          icon={<Activity size={16} />}
          hint="waiting to publish"
          href="/dashboard/queue"
          delay={0.1}
        />
        <Stat
          label="Failed"
          value={String(s.failed)}
          tone={s.failed > 0 ? "text-error" : "text-success"}
          icon={<ShieldAlert size={16} />}
          hint={
            s.success_rate === null
              ? `${s.accounts} brands · ${s.paused} paused`
              : `${pct(Math.round(s.success_rate * 100), 100)} success rate`
          }
          href="/dashboard/queue"
          delay={0.14}
        />
      </div>

      <p className="mt-2 text-[10.5px] leading-relaxed text-muted">
        Success rate counts upload attempts and AI generation failures from the last 30 days
        {typeof s.ai_errors_30d === "number" ? ` (${s.ai_errors_30d} AI errors)` : ""} — so 100% is
        only real when nothing failed anywhere.
      </p>

      {/* --------------------------------------------------------- charts -- */}
      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <FadeIn delay={0.16} className="lg:col-span-2">
          <Card className="h-full">
            <CardTitle className="flex items-center justify-between">
              <span className="flex items-center gap-2">
                <TrendingUp size={14} className="text-accent" /> Publishing activity
              </span>
              <span className="font-mono text-[10px] tracking-widest text-muted uppercase">last 14 days</span>
            </CardTitle>
            <div className="mt-4">
              <UploadBars data={data.daily_uploads ?? []} />
            </div>
          </Card>
        </FadeIn>
        <FadeIn delay={0.2}>
          <Card className="h-full">
            <CardTitle>Queue health</CardTitle>
            <div className="mt-3">
              <StatusDonut uploaded={s.uploaded} pending={s.queued} failed={s.failed} />
            </div>
          </Card>
        </FadeIn>
      </div>
      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <FadeIn delay={0.22} className="lg:col-span-2">
          <Card className="h-full">
            <CardTitle>Per-platform performance</CardTitle>
            <div className="mt-3">
              <PlatformBars slices={data.platform_breakdown ?? []} />
            </div>
          </Card>
        </FadeIn>
        <FadeIn delay={0.26}>
          <Card className="h-full">
            <CardTitle className="flex items-center justify-between">
              <span>Brands</span>
              <Link href="/dashboard/brands" className="text-xs text-accent hover:underline">
                open brand dashboards →
              </Link>
            </CardTitle>
            <div className="mt-3 space-y-2">
              {(data.brands ?? []).map((b) => (
                <Link
                  key={b.id}
                  href={`/dashboard/brands/${b.id}`}
                  className="flex items-center justify-between rounded-lg border border-border/60 bg-muted/[0.06] px-3 py-2 text-sm transition-colors hover:border-accent/30"
                >
                  <span className="min-w-0 truncate font-medium">
                    {b.name}
                    {b.paused ? <span className="ml-2 text-[10px] text-accent">paused</span> : null}
                  </span>
                  <span className="font-mono text-[11px] text-muted tabular-nums">
                    {b.uploaded}✓ {b.queued}… {b.failed}✗
                  </span>
                </Link>
              ))}
              {(data.brands ?? []).length === 0 ? (
                <p className="text-xs text-muted">No brands yet.</p>
              ) : null}
            </div>
          </Card>
        </FadeIn>
      </div>

      {/* ------------------------------------------------------ bento grid -- */}
      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        {/* left 2/3: runs + engagement + activity */}
        <div className="space-y-4 lg:col-span-2">
          <FadeIn delay={0.18}>
            <Card className="h-full">
              <CardTitle className="flex items-center justify-between">
                <span className="flex items-center gap-2">
                  <Send size={14} className="text-primary" /> Recent publish runs
                </span>
                <span className="font-mono text-[10px] tracking-widest text-muted uppercase">worker cycles</span>
              </CardTitle>
              <div className="mt-4 space-y-2">
                {data.recent_runs.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-border/60 px-4 py-8 text-center">
                    <p className="text-xs font-medium">No runs yet</p>
                    <p className="mt-1 text-[11px] text-muted">
                      Hit “Run pipeline now” above — every scrape/describe/publish pass lands here.
                    </p>
                  </div>
                ) : (
                  data.recent_runs.map((r, i) => {
                    const total = r.uploaded + r.failed + r.skipped;
                    const okPct = total ? Math.round((r.uploaded / total) * 100) : 0;
                    return (
                      <div
                        key={i}
                        className="flex flex-wrap items-center gap-3 rounded-xl border border-border/60 bg-muted/[0.06] px-3 py-2.5 transition-colors hover:border-accent/30"
                      >
                        <Badge tone={r.status === "success" ? "success" : r.status === "failed" ? "error" : "neutral"}>
                          {r.status}
                        </Badge>
                        <span className="font-mono text-[11px] text-muted">
                          {r.uploaded}✓ {r.failed}✗ {r.skipped}→
                        </span>
                        <div className="h-1 w-16 overflow-hidden rounded-full bg-muted/20">
                          <div
                            className="h-full rounded-full"
                            style={{ width: `${okPct}%`, backgroundImage: "var(--grad-progress)" }}
                          />
                        </div>
                        <span className="ml-auto text-xs text-muted">{timeAgo(r.started_at)}</span>
                      </div>
                    );
                  })
                )}
              </div>
            </Card>
          </FadeIn>

          <div className="grid grid-cols-2 gap-3">
            <FadeIn delay={0.22}>
              <Card className="glass-sheen glass-hover flex items-center gap-3 p-4">
                <Chip tint="secondary">
                  <TrendingUp size={15} />
                </Chip>
                <div>
                  <p className="font-mono text-[10px] tracking-widest text-muted uppercase">views earned</p>
                  <p className="text-2xl font-semibold tracking-tight tabular-nums text-secondary">
                    {data.metrics ? compactNumber(data.metrics.views) : "—"}
                  </p>
                </div>
              </Card>
            </FadeIn>
            <FadeIn delay={0.26}>
              <Card className="glass-sheen glass-hover flex items-center gap-3 p-4">
                <Chip tint="accent">
                  <Heart size={15} />
                </Chip>
                <div>
                  <p className="font-mono text-[10px] tracking-widest text-muted uppercase">likes earned</p>
                  <p className="text-2xl font-semibold tracking-tight text-accent">
                    {data.metrics ? compactNumber(data.metrics.likes) : "—"}
                  </p>
                </div>
              </Card>
            </FadeIn>
          </div>

          <FadeIn delay={0.3}>
            <Card>
              <CardTitle className="flex items-center justify-between">
                <span className="flex items-center gap-2">
                  <ShieldAlert size={14} className="text-primary" /> Latest activity
                </span>
                <Link href="/dashboard/logs" className="text-xs text-primary hover:underline">
                  all logs →
                </Link>
              </CardTitle>
              <div className="mt-3 space-y-1.5">
                {data.logs.length === 0 ? (
                  <p className="text-xs text-muted">Nothing logged yet.</p>
                ) : (
                  data.logs.map((l) => (
                    <div key={l.id} className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5 border-b border-border/60 pb-1.5 last:border-0">
                      <Badge tone={l.level === "error" ? "error" : l.level === "warn" ? "warning" : "neutral"}>
                        {l.level}
                      </Badge>
                      <span className="min-w-0 flex-1 break-words text-xs [overflow-wrap:anywhere]">
                        <span className="text-muted">{l.source}</span> {l.message}
                      </span>
                      <span className="shrink-0 font-mono text-[10px] text-muted">{timeAgo(l.created_at)}</span>
                    </div>
                  ))
                )}
              </div>
            </Card>
          </FadeIn>
        </div>

        {/* right 1/3: connections + automation + how it works */}
        <div className="space-y-4">
          <FadeIn delay={0.2}>
            <Card>
              <CardTitle className="flex items-center justify-between">
                <span className="flex items-center gap-2">
                  <Link2 size={14} className="text-primary" /> Connections
                </span>
                <Link href="/dashboard/connections" className="text-xs text-primary hover:underline">
                  manage →
                </Link>
              </CardTitle>
              <div className="mt-3 space-y-2">
                {data.connections.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-border/60 px-3 py-5 text-center">
                    <p className="text-xs text-muted">Nothing connected yet.</p>
                    <Link
                      href="/onboarding"
                      className="btn-glass mt-3 inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium"
                    >
                      <Sparkles size={12} /> Start onboarding
                    </Link>
                  </div>
                ) : (
                  data.connections.map((c) => (
                    <div
                      key={c.id}
                      className="flex items-center justify-between rounded-lg border border-border/60 bg-muted/[0.06] px-3 py-2 text-sm transition-colors hover:border-accent/30"
                    >
                      <span className="min-w-0 truncate">
                        <span className="font-medium">{c.kind}</span>
                        <span className="ml-2 text-xs text-muted">{c.label}</span>
                      </span>
                      <Badge tone={CONNECTION_TONE[c.status] ?? "neutral"}>{c.status}</Badge>
                    </div>
                  ))
                )}
              </div>
            </Card>
          </FadeIn>

          <FadeIn delay={0.26}>
            <Card>
              <CardTitle className="flex items-center gap-2">
                <LiveDot stale={workerStale} /> Automation status
              </CardTitle>
              <div className="mt-3 space-y-2 text-sm">
                <div className="flex items-center justify-between rounded-lg border border-border/60 bg-muted/[0.06] px-3 py-2">
                  <span className="text-xs text-muted">last heartbeat</span>
                  <span className={`font-mono text-xs ${workerStale ? "text-accent" : "text-success"}`}>
                    {workerMinutes === null ? "never" : `${workerMinutes}m ago`}
                  </span>
                </div>
                <div className="flex items-center justify-between rounded-lg border border-border/60 bg-muted/[0.06] px-3 py-2">
                  <span className="text-xs text-muted">failed uploads</span>
                  <span className={`font-mono text-xs ${s.failed > 0 ? "text-error" : "text-success"}`}>{s.failed}</span>
                </div>
                <div className="flex items-center justify-between rounded-lg border border-border/60 bg-muted/[0.06] px-3 py-2">
                  <span className="text-xs text-muted">connected services</span>
                  <span className="font-mono text-xs">{data.connections.length}</span>
                </div>
              </div>
            </Card>
          </FadeIn>

          <FadeIn delay={0.32}>
            <Card className="glass-sheen">
              <p className="font-mono text-[10px] tracking-widest text-muted uppercase">How it works</p>
              <ol className="mt-3 space-y-2.5">
                {[
                  ["Scrape", "Fresh TikTok videos pulled from every profile you follow"],
                  ["Describe", "Titles & descriptions written by your AI provider"],
                  ["Publish", "Auto-posted to your connected platforms on schedule"],
                ].map(([title, desc], i) => (
                  <li key={title} className="flex gap-2.5">
                    <span className="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-accent/15 font-mono text-[10px] text-accent">
                      {i + 1}
                    </span>
                    <p className="text-xs leading-relaxed text-muted">
                      <span className="font-medium text-text">{title}</span> — {desc}
                    </p>
                  </li>
                ))}
              </ol>
              <Link
                href="/dashboard/docs"
                className="btn-glass-soft mt-4 inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-medium"
              >
                <BookOpen size={12} />
                Full setup guide →
              </Link>
            </Card>
          </FadeIn>
        </div>
      </div>
    </div>
  );
}
