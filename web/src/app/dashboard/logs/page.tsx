"use client";

import { useState } from "react";
import { RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/controls";
import { EmptyState, ErrorNote, FadeIn, PageHeader, Spinner } from "@/components/ui/feedback";
import { timeAgo } from "@/lib/format";
import { useApi } from "@/lib/use-api";

interface LogRow {
  id: string;
  level: string;
  source: string;
  message: string;
  context: Record<string, unknown> | null;
  created_at: string;
}

const LEVELS = ["all", "info", "warn", "error"] as const;
const TONE: Record<string, "error" | "warning" | "primary" | "neutral"> = {
  error: "error",
  warn: "warning",
  debug: "neutral",
  info: "primary",
};

export default function LogsPage() {
  const [level, setLevel] = useState<(typeof LEVELS)[number]>("all");
  const url = level === "all" ? "/api/logs" : `/api/logs?level=${level}`;
  const { data, error, loading, refetch } = useApi<{ logs: LogRow[] }>(url);

  if (loading) return <Spinner />;
  if (error) return <ErrorNote>{error}</ErrorNote>;

  const logs = data?.logs ?? [];
  const counts = logs.reduce<Record<string, number>>((acc, l) => {
    acc[l.level] = (acc[l.level] ?? 0) + 1;
    return acc;
  }, {});
  return (
    <div>
      <PageHeader
        title="Activity logs"
        subtitle={`Written by the worker, newest first. Filters are exact — "warn" shows only warnings. This page: ${counts.info ?? 0} info · ${counts.warn ?? 0} warn · ${counts.error ?? 0} error.`}
        actions={
          <Button variant="subtle" size="sm" onClick={() => void refetch()}>
            <RefreshCw size={13} />
            Refresh
          </Button>
        }
      />
      <div className="mb-4 flex gap-2">
        {LEVELS.map((l) => (
          <Button key={l} size="sm" variant={level === l ? "primary" : "ghost"} className="rounded-full" onClick={() => setLevel(l)}>
            {l}
          </Button>
        ))}
      </div>
      {logs.length === 0 ? (
        <EmptyState title="No log entries" hint="The worker writes here as it scrapes, describes and uploads." />
      ) : (
        <div className="space-y-2">
          {logs.map((l, i) => (
            <FadeIn key={l.id} delay={Math.min(i * 0.02, 0.2)}>
              <Card className="glass-hover py-3">
                <div className="flex items-baseline gap-2">
                  <Badge tone={TONE[l.level] ?? "neutral"}>{l.level}</Badge>
                  <span className="text-xs font-medium text-muted">{l.source}</span>
                  <span className="ml-auto shrink-0 text-[11px] text-muted">{timeAgo(l.created_at)}</span>
                </div>
                <p className="mt-1 break-words text-sm">{l.message}</p>
                <div className="mt-1.5 flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      void navigator.clipboard
                        .writeText(`[${l.level}] ${l.source}: ${l.message}`)
                        .catch(() => {});
                    }}
                    className="rounded-lg border border-border px-2 py-1 text-[10.5px] text-muted transition-colors hover:text-text"
                    aria-label="Copy log entry"
                  >
                    Copy
                  </button>
                </div>
                {l.context && Object.keys(l.context).length > 0 ? (
                  <pre className="mt-2 overflow-x-auto rounded-lg border border-border/60 bg-surface-2 p-2 font-mono text-[11px] text-muted backdrop-blur-sm">
                    {JSON.stringify(l.context, null, 2)}
                  </pre>
                ) : null}
              </Card>
            </FadeIn>
          ))}
        </div>
      )}
    </div>
  );
}
