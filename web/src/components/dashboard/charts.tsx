"use client";

/** Lightweight inline-SVG/CSS charts for the dashboards — no chart library. */

import { useMemo } from "react";

const PLATFORM_COLORS: Record<string, string> = {
  youtube: "var(--color-error, #f87171)",
  instagram: "var(--color-secondary, #60a5fa)",
  facebook: "var(--color-primary, #007f73)",
  tiktok: "var(--color-text, #f8fafc)",
};

function platformColor(platform: string, index: number): string {
  return PLATFORM_COLORS[platform] ?? ["var(--color-primary)", "var(--color-secondary)", "var(--color-accent)", "var(--color-text-muted)"][index % 4]!;
}

/** 14-day upload activity: rounded bars with hover tooltips. */
export function UploadBars({ data }: { data: { date: string; count: number }[] }) {
  const max = Math.max(1, ...data.map((d) => d.count));
  return (
    <div>
      <div className="flex h-28 items-end gap-1.5" role="img" aria-label="Uploads per day, last 14 days">
        {data.map((d) => {
          const pct = Math.round((d.count / max) * 100);
          const label = new Date(`${d.date}T00:00:00Z`).toLocaleDateString(undefined, {
            month: "short",
            day: "numeric",
          });
          return (
            <div key={d.date} className="group relative flex h-full flex-1 flex-col justify-end">
              <div
                className="w-full rounded-t-md transition-all group-hover:opacity-100"
                style={{
                  height: `${Math.max(pct, d.count > 0 ? 6 : 2)}%`,
                  minHeight: 3,
                  backgroundImage: d.count > 0 ? "var(--grad-progress)" : undefined,
                  backgroundColor: d.count > 0 ? undefined : "var(--color-text-subtle)",
                  opacity: d.count > 0 ? 0.9 : 0.4,
                }}
              />
              <span
                className="pointer-events-none absolute -top-7 left-1/2 z-10 -translate-x-1/2 rounded-md border border-border bg-surface px-1.5 py-0.5 font-mono text-[10px] opacity-0 transition-opacity group-hover:opacity-100"
              >
                {d.count} · {label}
              </span>
            </div>
          );
        })}
      </div>
      <div className="mt-1.5 flex gap-1.5">
        {data.map((d, i) => (
          <span key={d.date} className="flex-1 text-center font-mono text-[9px] text-muted">
            {i % 2 === 0 ? d.date.slice(8) : ""}
          </span>
        ))}
      </div>
    </div>
  );
}

/** Donut of upload outcome distribution, with a legend. */
export function StatusDonut({
  uploaded,
  pending,
  failed,
}: {
  uploaded: number;
  pending: number;
  failed: number;
}) {
  const total = uploaded + pending + failed;
  const segments = useMemo(
    () =>
      [
        { label: "uploaded", value: uploaded, color: "var(--color-success, #34d399)" },
        { label: "pending", value: pending, color: "var(--color-accent, #fbbf24)" },
        { label: "failed", value: failed, color: "var(--color-error, #f87171)" },
      ].filter((s) => s.value > 0),
    [uploaded, pending, failed],
  );

  const R = 15.9155; // circumference = 100
  let offset = 0;

  return (
    <div className="flex items-center gap-4">
      <svg viewBox="0 0 42 42" className="h-28 w-28 shrink-0 -rotate-90" role="img" aria-label="Upload status split">
        <circle cx="21" cy="21" r={R} fill="none" stroke="var(--color-border)" strokeWidth="5" opacity="0.35" />
        {total > 0
          ? segments.map((s) => {
              const dash = (s.value / total) * 100;
              const el = (
                <circle
                  key={s.label}
                  cx="21"
                  cy="21"
                  r={R}
                  fill="none"
                  stroke={s.color}
                  strokeWidth="5"
                  strokeDasharray={`${dash} ${100 - dash}`}
                  strokeDashoffset={-offset}
                  strokeLinecap="butt"
                />
              );
              offset += dash;
              return el;
            })
          : null}
      </svg>
      <div className="min-w-0 space-y-1.5 text-xs">
        <p className="text-2xl font-semibold tabular-nums">{total}</p>
        {segments.length === 0 ? <p className="text-muted">Nothing in the queue yet.</p> : null}
        {segments.map((s) => (
          <p key={s.label} className="flex items-center gap-1.5 text-muted">
            <span className="inline-block h-2 w-2 rounded-full" style={{ backgroundColor: s.color }} />
            {s.label} <span className="font-mono tabular-nums">{s.value}</span>
          </p>
        ))}
      </div>
    </div>
  );
}

/** Horizontal per-platform bars: uploaded vs pending vs failed. */
export function PlatformBars({ slices }: { slices: { platform: string; uploaded: number; pending: number; failed: number }[] }) {
  if (slices.length === 0) {
    return <p className="text-xs text-muted">No platform activity yet.</p>;
  }
  return (
    <div className="space-y-2.5">
      {slices.map((s, i) => {
        const sum = s.uploaded + s.pending + s.failed;
        return (
          <div key={s.platform}>
            <div className="mb-1 flex items-baseline justify-between text-[11px]">
              <span className="flex items-center gap-1.5 font-medium capitalize">
                <span className="inline-block h-2 w-2 rounded-full" style={{ backgroundColor: platformColor(s.platform, i) }} />
                {s.platform}
              </span>
              <span className="font-mono text-muted tabular-nums">
                {s.uploaded}✓ {s.pending}… {s.failed}✗
              </span>
            </div>
            <div className="flex h-2 w-full overflow-hidden rounded-full bg-muted/20">
              <div style={{ width: `${(s.uploaded / sum) * 100}%`, backgroundColor: "var(--color-success, #34d399)" }} />
              <div style={{ width: `${(s.pending / sum) * 100}%`, backgroundColor: "var(--color-accent, #fbbf24)" }} />
              <div style={{ width: `${(s.failed / sum) * 100}%`, backgroundColor: "var(--color-error, #f87171)" }} />
            </div>
            <span className="sr-only">{`/${sum} total on ${s.platform}`}</span>
          </div>
        );
      })}
      <p className="pt-0.5 text-[10px] text-muted">
        <span className="text-success">✓ uploaded</span> · <span className="text-accent">… pending</span> ·{" "}
        <span className="text-error">✗ failed</span> — from the current queue window
      </p>
    </div>
  );
}
