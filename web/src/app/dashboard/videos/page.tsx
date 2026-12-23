"use client";

import Link from "next/link";
import { Clapperboard, ExternalLink } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { EmptyState, ErrorNote, FadeIn, PageHeader, PageSkeleton } from "@/components/ui/feedback";
import { Thumbnail, type VideoRow } from "@/components/dashboard/video-card";
import { compactNumber } from "@/lib/format";
import { useApi } from "@/lib/use-api";

const PLATFORM_ORDER = ["youtube", "instagram", "facebook", "tiktok"];

/** Content library: every scraped or uploaded video with its per-platform result. */
export default function VideosPage() {
  const { data, error, loading, refetch } = useApi<{ videos: VideoRow[] }>("/api/queue?limit=200");

  if (loading) return <PageSkeleton />;
  if (error) return <ErrorNote>{error}</ErrorNote>;

  const videos = data?.videos ?? [];
  const published = videos.filter((v) =>
    (v.video_platform_status ?? []).some((s) => s.status === "uploaded"),
  ).length;

  return (
    <div>
      <PageHeader
        title="Videos"
        subtitle="Every video in your library — scraped or uploaded — with publish results and engagement."
        actions={
          <span className="glass-chip inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs text-muted">
            <Clapperboard size={12} className="text-accent" aria-hidden />
            {published}/{videos.length} published
          </span>
        }
      />

      {videos.length === 0 ? (
        <EmptyState
          title="No videos yet"
          hint="Run the scraper or upload a video on the Queue page — everything lands here."
          action={
            <Link href="/dashboard/queue" className="btn-glass rounded-xl px-4 py-2 text-sm font-medium">
              Go to queue
            </Link>
          }
        />
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {videos.map((v, i) => {
            const statuses = [...(v.video_platform_status ?? [])].sort(
              (a, b) => PLATFORM_ORDER.indexOf(a.platform) - PLATFORM_ORDER.indexOf(b.platform),
            );
            const views = v.video_metrics?.views ?? 0;
            return (
              <FadeIn key={v.id} delay={Math.min(i * 0.04, 0.3)} className="min-w-0">
                <article className="glass glass-hover flex h-full flex-col overflow-hidden rounded-2xl">
                  <div className="relative aspect-video w-full border-b border-border/60">
                    <Thumbnail src={v.thumbnail_url} alt={v.title || "video thumbnail"} />
                    <span className="absolute right-2 top-2 flex gap-1">
                      {statuses
                        .filter((s) => s.status === "uploaded")
                        .map((s) => (
                          <Badge key={s.platform} tone="success">
                            {s.platform.slice(0, 2)}
                          </Badge>
                        ))}
                    </span>
                  </div>
                  <div className="flex min-w-0 flex-1 flex-col gap-2 p-3.5">
                    <p className="line-clamp-2 text-sm font-medium" title={v.title || undefined}>
                      {v.title || "(untitled)"}
                    </p>
                    <p className="text-[11px] text-muted">
                      {views > 0 ? `${compactNumber(views)} views` : "no engagement yet"}
                    </p>
                    <div className="mt-auto flex flex-wrap items-center gap-1.5">
                      {statuses.map((s) => (
                        <span key={s.platform} className="flex items-center gap-1">
                          <Badge tone="neutral">{s.platform}</Badge>
                          <Badge
                            tone={
                              s.status === "uploaded"
                                ? "success"
                                : s.status === "failed"
                                  ? "error"
                                  : s.status === "uploading"
                                    ? "primary"
                                    : "neutral"
                            }
                          >
                            {s.status}
                          </Badge>
                        </span>
                      ))}
                      {statuses.some((s) => s.external_url) ? (
                        <a
                          href={statuses.find((s) => s.external_url)?.external_url ?? "#"}
                          target="_blank"
                          rel="noreferrer"
                          className="ml-auto inline-flex items-center gap-1 text-[11px] text-accent hover:underline"
                          aria-label="Open the published post"
                        >
                          open <ExternalLink size={10} aria-hidden />
                        </a>
                      ) : null}
                    </div>
                  </div>
                </article>
              </FadeIn>
            );
          })}
        </div>
      )}
      <div className="mt-4">
        <button
          type="button"
          onClick={() => void refetch()}
          className="text-xs text-muted transition-colors hover:text-text"
        >
          Refresh
        </button>
      </div>
    </div>
  );
}
