"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import {
  Activity,
  ArrowUpRight,
  CheckCircle2,
  Film,
  Heart,
  Link2,
  Send,
  ShieldAlert,
  Store,
  TrendingUp,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardTitle } from "@/components/ui/controls";
import { ErrorNote, FadeIn, PageSkeleton } from "@/components/ui/feedback";
import { PlatformBars, StatusDonut, UploadBars } from "@/components/dashboard/charts";
import { pct, timeAgo } from "@/lib/format";
import { reconnectHref, tokenExpired } from "@/lib/connections";
import { useApi } from "@/lib/use-api";

interface OverviewData {
  account: { id: string; name: string; paused: boolean; timezone: string; videos_per_day: number; enabled_platforms: string[] } | null;
  stats: {
    scraped: number;
    queued: number;
    uploaded: number;
    failed: number;
    uploaded_today: number;
    success_rate: number | null;
  };
  metrics: { views: number; likes: number; comments: number; shares: number } | null;
  daily_uploads?: { date: string; count: number }[];
  platform_breakdown?: { platform: string; uploaded: number; pending: number; failed: number }[];
  recent_runs: { status: string; uploaded: number; failed: number; skipped: number; started_at: string }[];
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

function Stat({
  label,
  value,
  icon,
  hint,
  tone,
}: {
  label: string;
  value: string;
  icon: React.ReactNode;
  hint: string;
  tone?: string;
}) {
  return (
    <Card className="glass-sheen glass-hover flex h-full flex-col gap-3 p-5">
      <div className="flex items-start justify-between">
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-accent/10 text-accent ring-1 ring-accent/25">
          {icon}
        </span>
      </div>
      <div>
        <p className="font-mono text-[10px] tracking-widest text-muted uppercase">{label}</p>
        <p className={`mt-1 text-3xl font-semibold tracking-tight tabular-nums ${tone ?? ""}`}>{value}</p>
        <p className="mt-0.5 text-[11px] text-muted">{hint}</p>
      </div>
    </Card>
  );
}

/** Dashboard scoped to a single brand — everything on this page is filtered to it. */
export default function BrandDashboardPage() {
  const params = useParams<{ id: string }>();
  const id = typeof params?.id === "string" ? params.id : "";
  const { data, error, loading } = useApi<OverviewData>(`/api/overview?account=${encodeURIComponent(id)}`);

  if (loading) return <PageSkeleton />;
  if (error) return <ErrorNote>{error}</ErrorNote>;
  if (!data) return null;

  if (!data.account) {
    return (
      <ErrorNote>
        Brand not found (or it belongs to another workspace).{" "}
        <Link href="/dashboard/brands" className="underline">
          back to brands
        </Link>
      </ErrorNote>
    );
  }

  const s = data.stats;
  const brand = data.account;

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
          <div className="relative">
            <p className="kicker">BRAND DASHBOARD · everything below is scoped to this brand only</p>
            <div className="mt-2 flex flex-wrap items-center gap-3">
              <h1 className="text-3xl font-semibold tracking-tight md:text-4xl">{brand.name}</h1>
              <Badge tone={brand.paused ? "warning" : "success"}>{brand.paused ? "paused" : "active"}</Badge>
            </div>
            <p className="mt-2 text-sm text-muted">
              {brand.videos_per_day} video(s)/day · {(brand.enabled_platforms ?? []).join(", ") || "no platforms"} ·{" "}
              {brand.timezone}
            </p>
            <div className="mt-5 flex flex-wrap items-center gap-2">
              <Link
                href="/dashboard/brands"
                className="btn-glass-soft inline-flex items-center gap-1.5 rounded-xl px-4 py-2.5 text-sm font-medium"
              >
                <Store size={14} />
                All brands
              </Link>
              <Link
                href="/dashboard/queue"
                className="btn-glass-soft inline-flex items-center gap-1.5 rounded-xl px-4 py-2.5 text-sm font-medium"
              >
                <Film size={14} />
                Queue
              </Link>
              <Link
                href="/dashboard/profiles"
                className="inline-flex items-center gap-1.5 rounded-xl px-3 py-2.5 text-sm text-muted transition-colors hover:text-text"
              >
                Brand settings →
              </Link>
            </div>
          </div>
        </section>
      </FadeIn>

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
                <span className="font-semibold capitalize">{c.kind}</span> token expired for this brand —
                reconnect to resume publishing.
              </span>
              {href ? (
                <a
                  href={href}
                  className="btn-glass ml-auto inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[11px] font-medium"
                >
                  Reconnect {c.kind} →
                </a>
              ) : (
                <Link href="/dashboard/connections" className="ml-auto text-[11px] underline underline-offset-2">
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
          hint="this brand's library"
        />
        <Stat
          label="Published"
          value={compactNumber(s.uploaded)}
          tone="text-accent"
          icon={<CheckCircle2 size={16} />}
          hint={`${s.uploaded_today} in the last 24h`}
        />
        <Stat
          label="Pending"
          value={String(s.queued)}
          icon={<Activity size={16} />}
          hint="waiting to publish"
        />
        <Stat
          label="Failed"
          value={String(s.failed)}
          tone={s.failed > 0 ? "text-error" : "text-success"}
          icon={<ShieldAlert size={16} />}
          hint={s.success_rate === null ? "no attempts yet" : `${pct(Math.round(s.success_rate * 100), 100)} success rate`}
        />
      </div>

      {/* --------------------------------------------------------- charts -- */}
      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <FadeIn delay={0.1} className="lg:col-span-2">
          <Card className="h-full">
            <CardTitle className="flex items-center justify-between">
              <span className="flex items-center gap-2">
                <TrendingUp size={14} className="text-primary" /> Publishing activity
              </span>
              <span className="font-mono text-[10px] tracking-widest text-muted uppercase">last 14 days</span>
            </CardTitle>
            <div className="mt-4">
              <UploadBars data={data.daily_uploads ?? []} />
            </div>
          </Card>
        </FadeIn>
        <FadeIn delay={0.14}>
          <Card className="h-full">
            <CardTitle>Queue health</CardTitle>
            <div className="mt-3">
              <StatusDonut uploaded={s.uploaded} pending={s.queued} failed={s.failed} />
            </div>
          </Card>
        </FadeIn>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <FadeIn delay={0.18} className="lg:col-span-2">
          <Card className="h-full">
            <CardTitle>Per-platform performance</CardTitle>
            <div className="mt-3">
              <PlatformBars slices={data.platform_breakdown ?? []} />
            </div>
          </Card>
        </FadeIn>
        <div className="space-y-4">
          <FadeIn delay={0.2}>
            <Card className="glass-sheen glass-hover flex items-center gap-3 p-4">
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-secondary/10 text-secondary ring-1 ring-secondary/25">
                <Heart size={15} />
              </span>
              <div>
                <p className="font-mono text-[10px] tracking-widest text-muted uppercase">views earned</p>
                <p className="text-2xl font-semibold tracking-tight tabular-nums text-secondary">
                  {data.metrics ? compactNumber(data.metrics.views) : "—"}
                </p>
              </div>
            </Card>
          </FadeIn>
          <FadeIn delay={0.24}>
            <Card className="glass-sheen glass-hover flex items-center gap-3 p-4">
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-accent/10 text-accent ring-1 ring-accent/25">
                <TrendingUp size={15} />
              </span>
              <div>
                <p className="font-mono text-[10px] tracking-widest text-muted uppercase">likes earned</p>
                <p className="text-2xl font-semibold tracking-tight text-accent">
                  {data.metrics ? compactNumber(data.metrics.likes) : "—"}
                </p>
              </div>
            </Card>
          </FadeIn>
        </div>
      </div>

      {/* ------------------------------------------------- runs + connections -- */}
      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <FadeIn delay={0.26}>
          <Card className="h-full">
            <CardTitle className="flex items-center justify-between">
              <span className="flex items-center gap-2">
                <Send size={14} className="text-accent" /> Recent publish runs
              </span>
              <span className="font-mono text-[10px] tracking-widest text-muted uppercase">this brand</span>
            </CardTitle>
            <div className="mt-4 space-y-2">
              {data.recent_runs.length === 0 ? (
                <p className="rounded-xl border border-dashed border-border/60 px-4 py-6 text-center text-xs text-muted">
                  No runs for this brand yet.
                </p>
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
                          style={{ width: `${okPct}%`, backgroundImage: "var(--progress-grad)" }}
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

        <FadeIn delay={0.3}>
          <Card className="h-full">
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
                <p className="rounded-xl border border-dashed border-border/60 px-4 py-6 text-center text-xs text-muted">
                  No connections for this brand yet.
                </p>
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
      </div>

      {/* ------------------------------------------------------- activity -- */}
      <FadeIn delay={0.34}>
        <Card className="mt-4">
          <CardTitle className="flex items-center justify-between">
            <span className="flex items-center gap-2">
              <ShieldAlert size={14} className="text-primary" /> Latest activity
            </span>
            <Link href="/dashboard/logs" className="text-xs text-primary hover:underline">
              all logs → <ArrowUpRight size={11} className="inline" />
            </Link>
          </CardTitle>
          <div className="mt-3 space-y-1.5">
            {data.logs.length === 0 ? (
              <p className="text-xs text-muted">Nothing logged for this brand yet.</p>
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
  );
}
