"use client";

import Link from "next/link";
import {
  Activity,
  CheckCircle2,
  Film,
  Heart,
  Link2,
  Send,
  ShieldAlert,
  Store,
  TrendingUp,
  XCircle,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardTitle } from "@/components/ui/controls";
import { ErrorNote, FadeIn, PageHeader, Spinner } from "@/components/ui/feedback";
import { pct, timeAgo } from "@/lib/format";
import { useApi } from "@/lib/use-api";

interface OverviewData {
  stats: {
    accounts: number;
    paused: number;
    queued: number;
    uploaded: number;
    failed: number;
    uploaded_today: number;
    success_rate: number | null;
  };
  metrics: { views: number; likes: number; comments: number; shares: number } | null;
  recent_runs: { status: string; uploaded: number; failed: number; skipped: number; started_at: string }[];
  worker_last_seen: string | null;
  logs: { id: string; level: string; source: string; message: string; created_at: string }[];
  connections: { id: string; kind: string; label: string; status: string; account_id: string | null }[];
}

const CONNECTION_TONE: Record<string, "ok" | "err" | "warn"> = {
  connected: "ok",
  error: "err",
  expired: "warn",
  revoked: "err",
};

function compactNumber(value: number): string {
  if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(1)}M`;
  if (value >= 1_000) return `${(value / 1_000).toFixed(1)}k`;
  return String(value);
}

/* ------------------------------------------------------------- stat tiles -- */

function Stat({
  label,
  value,
  tone,
  icon,
  hint,
  delay = 0,
}: {
  label: string;
  value: string;
  tone?: string;
  icon: React.ReactNode;
  hint?: string;
  delay?: number;
}) {
  return (
    <FadeIn delay={delay} className="h-full">
      <Card className="glass-hover flex h-full flex-col justify-between gap-3 p-4">
        <div className="flex items-center justify-between">
          <span className="font-mono text-[10px] tracking-widest text-muted uppercase">{label}</span>
          <span className="text-muted [&>svg]:h-4 [&>svg]:w-4">{icon}</span>
        </div>
        <div>
          <p className={`text-3xl font-semibold tracking-tight ${tone ?? ""}`}>{value}</p>
          {hint ? <p className="mt-0.5 text-[11px] text-muted">{hint}</p> : null}
        </div>
      </Card>
    </FadeIn>
  );
}

export default function OverviewPage() {
  const { data, error, loading } = useApi<OverviewData>("/api/overview");

  if (loading) return <Spinner />;
  if (error) return <ErrorNote>{error}</ErrorNote>;
  if (!data) return null;

  const s = data.stats;
  const workerMinutes = data.worker_last_seen
    ? Math.round((Date.now() - Date.parse(data.worker_last_seen)) / 60000)
    : null;
  const workerStale = workerMinutes === null || workerMinutes > 15;

  return (
    <div>
      <PageHeader
        title="Command center"
        subtitle="Everything at a glance."
        actions={
          <div className="flex items-center gap-2">
            <Badge tone={workerStale ? "warn" : "ok"}>
              worker {workerStale ? `stale · ${workerMinutes ?? "?"}m` : "live"}
            </Badge>
            <Link
              href="/dashboard/queue"
              className="btn-glass inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-sm"
            >
              <Film size={14} />
              Queue
            </Link>
          </div>
        }
      />

      {workerStale ? (
        <div className="mb-4 rounded-xl border border-warn/30 bg-warn/10 px-3 py-2 text-xs text-warn">
          {workerMinutes === null
            ? "No worker has reported in yet — is the worker container running?"
            : `The worker has not reported for ${workerMinutes} minute(s) — publishing is likely stalled.`}
        </div>
      ) : null}

      {/* ------------------------------------------------------- stat band -- */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat
          label="Queued"
          value={String(s.queued)}
          icon={<Film size={15} />}
          hint="waiting to publish"
          delay={0.02}
        />
        <Stat
          label="Last 24h"
          value={String(s.uploaded_today)}
          tone="text-accent"
          icon={<CheckCircle2 size={15} />}
          hint="uploads completed"
          delay={0.06}
        />
        <Stat
          label="Success rate"
          value={s.success_rate === null ? "—" : pct(Math.round(s.success_rate * 100), 100)}
          icon={<Activity size={15} />}
          hint={`${s.uploaded} all-time uploads`}
          delay={0.1}
        />
        <Stat
          label="Brands"
          value={String(s.accounts)}
          icon={<Store size={15} />}
          hint={s.paused ? `${s.paused} paused` : "all active"}
          delay={0.14}
        />
      </div>

      {/* ------------------------------------------------------- bento grid -- */}
      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        {/* left 2/3: runs + failures */}
        <div className="space-y-4 lg:col-span-2">
          <FadeIn delay={0.18}>
            <Card className="h-full">
              <CardTitle className="flex items-center justify-between">
                <span className="flex items-center gap-2">
                  <Send size={14} className="text-accent" /> Recent upload runs
                </span>
                <span className="font-mono text-[10px] tracking-widest text-muted uppercase">worker cycles</span>
              </CardTitle>
              <div className="mt-4 space-y-2">
                {data.recent_runs.length === 0 ? (
                  <p className="rounded-lg border border-dashed border-white/10 px-3 py-6 text-center text-xs text-muted">
                    No runs yet. The worker creates these on each scrape/describe/upload pass.
                  </p>
                ) : (
                  data.recent_runs.map((r, i) => (
                    <div
                      key={i}
                      className="flex items-center gap-3 rounded-lg border border-white/[0.06] bg-white/[0.02] px-3 py-2.5 transition-colors hover:border-white/[0.12]"
                    >
                      <Badge tone={r.status === "success" ? "ok" : r.status === "failed" ? "err" : "neutral"}>
                        {r.status}
                      </Badge>
                      <span className="font-mono text-[11px] text-muted">
                        {r.uploaded}✓ {r.failed}✗ {r.skipped}→
                      </span>
                      <span className="ml-auto text-xs text-muted">{timeAgo(r.started_at)}</span>
                    </div>
                  ))
                )}
              </div>
            </Card>
          </FadeIn>

          <div className="grid grid-cols-2 gap-3">
            <FadeIn delay={0.22}>
              <Card className="glass-hover flex flex-col gap-1 p-4">
                <span className="flex items-center gap-1.5 font-mono text-[10px] tracking-widest text-muted uppercase">
                  <TrendingUp size={12} className="text-accent-3" /> views
                </span>
                <p className="text-2xl font-semibold tracking-tight text-accent-3">
                  {data.metrics ? compactNumber(data.metrics.views) : "—"}
                </p>
              </Card>
            </FadeIn>
            <FadeIn delay={0.26}>
              <Card className="glass-hover flex flex-col gap-1 p-4">
                <span className="flex items-center gap-1.5 font-mono text-[10px] tracking-widest text-muted uppercase">
                  <Heart size={12} className="text-accent-2" /> likes
                </span>
                <p className="text-2xl font-semibold tracking-tight text-accent-2">
                  {data.metrics ? compactNumber(data.metrics.likes) : "—"}
                </p>
              </Card>
            </FadeIn>
          </div>

          <FadeIn delay={0.3}>
            <Card>
              <CardTitle className="flex items-center justify-between">
                <span className="flex items-center gap-2">
                  <ShieldAlert size={14} className="text-accent" /> Latest activity
                </span>
                <Link href="/dashboard/logs" className="text-xs text-accent hover:underline">
                  all logs →
                </Link>
              </CardTitle>
              <div className="mt-3 space-y-1.5">
                {data.logs.length === 0 ? (
                  <p className="text-xs text-muted">Nothing logged yet.</p>
                ) : (
                  data.logs.map((l) => (
                    <div key={l.id} className="flex items-baseline gap-2 border-b border-white/[0.04] pb-1.5 last:border-0">
                      <Badge tone={l.level === "error" ? "err" : l.level === "warn" ? "warn" : "neutral"}>
                        {l.level}
                      </Badge>
                      <span className="min-w-0 flex-1 truncate text-xs">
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

        {/* right 1/3: rail of smaller panels */}
        <div className="space-y-4">
          <FadeIn delay={0.2}>
            <Card>
              <CardTitle className="flex items-center justify-between">
                <span className="flex items-center gap-2">
                  <Link2 size={14} className="text-accent" /> Connections
                </span>
                <Link href="/dashboard/connections" className="text-xs text-accent hover:underline">
                  manage →
                </Link>
              </CardTitle>
              <div className="mt-3 space-y-2">
                {data.connections.length === 0 ? (
                  <p className="text-xs text-muted">
                    No connections yet — run{" "}
                    <Link href="/onboarding" className="text-accent hover:underline">
                      onboarding
                    </Link>
                    .
                  </p>
                ) : (
                  data.connections.map((c) => (
                    <div
                      key={c.id}
                      className="flex items-center justify-between rounded-lg border border-white/[0.06] bg-white/[0.02] px-3 py-2 text-sm"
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
              <CardTitle>Worker health</CardTitle>
              <div className="mt-3 space-y-2 text-sm">
                <div className="flex items-center justify-between rounded-lg border border-white/[0.06] bg-white/[0.02] px-3 py-2">
                  <span className="text-xs text-muted">last heartbeat</span>
                  <span className={`font-mono text-xs ${workerStale ? "text-warn" : "text-ok"}`}>
                    {workerMinutes === null ? "never" : `${workerMinutes}m ago`}
                  </span>
                </div>
                <div className="flex items-center justify-between rounded-lg border border-white/[0.06] bg-white/[0.02] px-3 py-2">
                  <span className="text-xs text-muted">failed uploads</span>
                  <span className={`font-mono text-xs ${s.failed > 0 ? "text-err" : "text-ok"}`}>{s.failed}</span>
                </div>
                <div className="flex items-center justify-between rounded-lg border border-white/[0.06] bg-white/[0.02] px-3 py-2">
                  <span className="text-xs text-muted">connections</span>
                  <span className="font-mono text-xs">{data.connections.length}</span>
                </div>
              </div>
            </Card>
          </FadeIn>

          <FadeIn delay={0.32}>
            <Card className="glass-hover">
              <p className="font-mono text-[10px] tracking-widest text-muted uppercase">Need a key?</p>
              <p className="mt-2 text-sm leading-relaxed text-muted">
                Every credential and where to get it is documented step by step.
              </p>
              <Link
                href="/dashboard/docs"
                className="btn-glass-soft mt-3 inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-medium"
              >
                Open docs →
              </Link>
            </Card>
          </FadeIn>
        </div>
      </div>
    </div>
  );
}
