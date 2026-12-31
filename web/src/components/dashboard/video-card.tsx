"use client";

import { useState } from "react";
import { ExternalLink, Film, Pencil, RotateCcw, TriangleAlert, TrendingUp } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { StatusChip } from "@/components/ui/badge";
import { Input } from "@/components/ui/controls";
import { timeAgo, truncate } from "@/lib/format";
import { transformCloudinaryUrl } from "@/lib/cloudinary-url";

export interface Vps {
  status: string;
  platform: string;
  attempts: number;
  last_error: string | null;
  external_url: string | null;
}

export interface VideoRow {
  id: string;
  account_id: string;
  title: string | null;
  description: string | null;
  thumbnail_url?: string | null;
  video_url: string | null;
  queue_rank: number;
  created_at: string;
  video_platform_status: Vps[] | null;
  video_metrics: { views: number; likes: number } | null;
}

export const PLATFORM_ORDER = ["youtube", "instagram", "facebook", "tiktok"] as const;

const PLATFORM_LABEL: Record<string, string> = {
  youtube: "YouTube",
  instagram: "Instagram",
  facebook: "Facebook",
  tiktok: "TikTok",
};

/** Cover image with a graceful gradient fallback when the URL is missing/dead.
 *
 *  Cloudinary URLs are requested pre-sized + auto-formatted (WebP/AVIF) so a
 *  phone downloads a few KB per card instead of a full-resolution original. */
export function Thumbnail({
  src,
  alt,
  width = 320,
  height,
}: {
  src?: string | null;
  alt: string;
  width?: number;
  height?: number;
}) {
  const [failed, setFailed] = useState(false);
  const url = transformCloudinaryUrl(src, { width, height });
  if (!url || failed) {
    return (
      <div
        aria-hidden
        className="grid h-full w-full place-items-center bg-gradient-to-br from-accent/15 via-surface-2 to-accent-2/10 text-accent/60"
      >
        <Film size={22} />
      </div>
    );
  }
  return (
    // eslint-disable-next-line @next/next/no-img-element -- remote CDN URLs, no optimizer config
    <img
      src={url}
      alt={alt}
      loading="lazy"
      decoding="async"
      width={width}
      height={height}
      onError={() => setFailed(true)}
      className="h-full w-full object-cover"
    />
  );
}

export function VideoCard({
  video,
  rank,
  accountPlatforms,
  selected,
  toggleSelected,
  editing,
  editTitle,
  editDescription,
  onEditStart,
  onEditChange,
  onEditSave,
  onEditCancel,
  onDelete,
  onRetry,
  onTogglePlatform,
  busyPlatform,
  children,
}: {
  video: VideoRow;
  rank: number;
  accountPlatforms: string[];
  selected: boolean;
  toggleSelected: () => void;
  editing: boolean;
  editTitle: string;
  editDescription: string;
  onEditStart: () => void;
  onEditChange: (title: string, description: string) => void;
  onEditSave: () => void;
  onEditCancel: () => void;
  onDelete: () => void;
  onRetry: (() => void) | null;
  onTogglePlatform: (platform: string, on: boolean) => void;
  busyPlatform: boolean;
  children?: React.ReactNode;
}) {
  const statuses = video.video_platform_status ?? [];
  const failed = statuses.some((s) => s.status === "failed");
  const firstError = statuses.find((s) => s.last_error)?.last_error ?? "";

  // The union of what the brand publishes to and what this video already has.
  const platforms = Array.from(
    new Set([...accountPlatforms, ...statuses.map((s) => s.platform)]),
  ).sort((a, b) => PLATFORM_ORDER.indexOf(a as "youtube") - PLATFORM_ORDER.indexOf(b as "youtube"));

  const statusFor = (platform: string) => statuses.find((s) => s.platform === platform);

  if (editing) {
    return (
      <div className="glass rounded-2xl p-4" role="form" aria-label={`Edit video ${rank}`}>
        <div className="space-y-2">
          <Input
            value={editTitle}
            onChange={(e) => onEditChange(e.target.value, editDescription)}
            placeholder="Title"
            aria-label="Video title"
            maxLength={300}
          />
          <textarea
            value={editDescription}
            onChange={(e) => onEditChange(editTitle, e.target.value)}
            placeholder="Description"
            aria-label="Video description"
            maxLength={2000}
            rows={3}
            className="glass-input w-full rounded-xl px-3 py-2 text-sm text-text"
          />
          <div className="flex gap-2">
            <Button size="sm" onClick={onEditSave}>
              Save
            </Button>
            <Button size="sm" variant="ghost" onClick={onEditCancel}>
              Cancel
            </Button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      className={`glass glass-hover flex gap-3 rounded-2xl p-3 transition-colors ${
        selected ? "border-accent/40 bg-accent/[0.04]" : ""
      }`}
      data-video-id={video.id}
    >
      {/* selection checkbox */}
      <label className="mt-1 shrink-0 cursor-pointer self-start" aria-label={`Select video ${rank}`}>
        <input
          type="checkbox"
          checked={selected}
          onChange={toggleSelected}
          className="h-4 w-4 accent-[var(--accent)]"
        />
      </label>

      {/* thumbnail */}
      <div className="relative h-16 w-24 shrink-0 overflow-hidden rounded-xl border border-border/60 sm:h-24 sm:w-40">
        <Thumbnail src={video.thumbnail_url} alt="" width={320} height={180} />
        <span className="absolute bottom-1 left-1 rounded-md bg-black/60 px-1.5 py-0.5 font-mono text-[10px] text-white">
          #{rank}
        </span>
      </div>

      {/* body */}
      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <div className="min-w-0">
          <p className="line-clamp-2 text-sm font-medium" title={video.title || undefined}>
            {video.title || "(untitled)"}
          </p>
          {video.description ? (
            <p className="mt-0.5 line-clamp-2 text-xs leading-relaxed text-muted">
              {video.description}
            </p>
          ) : (
            <p className="mt-0.5 flex items-center gap-1 text-xs text-warn">
              <TriangleAlert size={11} aria-hidden /> no AI description yet
            </p>
          )}
        </div>

        {/* platform toggles + status */}
        <div className="flex flex-wrap items-center gap-1.5">
          {platforms.map((platform) => {
            const status = statusFor(platform);
            const on = Boolean(status);
            return (
              <button
                key={platform}
                type="button"
                aria-pressed={on}
                disabled={busyPlatform}
                onClick={() => onTogglePlatform(platform, !on)}
                title={
                  !on
                    ? `${PLATFORM_LABEL[platform] ?? platform}: not selected — click to enable`
                    : status?.status === "skipped"
                      ? `${PLATFORM_LABEL[platform] ?? platform}: skipped earlier — click to retry it in the next run`
                      : status?.status === "uploaded"
                        ? `${PLATFORM_LABEL[platform] ?? platform}: uploaded — click to publish again on the next run`
                        : `${PLATFORM_LABEL[platform] ?? platform}: queued to publish — click to remove`
                }
                className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium transition-colors disabled:opacity-50 ${
                  on
                    ? "border-accent/40 bg-accent/15 text-accent"
                    : "border-border text-muted hover:border-accent/30 hover:text-text"
                }`}
              >
                {PLATFORM_LABEL[platform] ?? platform}
                {status ? <StatusChip status={status.status} /> : <span className="text-[10px] font-normal opacity-70">off</span>}
                {status && status.attempts > 1 ? (
                  <span className="text-[10px] text-muted">×{status.attempts}</span>
                ) : null}
              </button>
            );
          })}
          {video.video_metrics && (video.video_metrics.views > 0 || video.video_metrics.likes > 0) ? (
            <span className="glass-chip flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] text-muted">
              <TrendingUp size={11} className="text-accent-2" aria-hidden />
              {video.video_metrics.views} · {video.video_metrics.likes}
            </span>
          ) : null}
          <span className="text-[11px] text-faint">{timeAgo(video.created_at)}</span>
        </div>

        {statuses.some((s) => s.external_url) ? (
          <div className="flex flex-wrap gap-2">
            {statuses
              .filter((s) => s.external_url)
              .map((s) => (
                <a
                  key={s.platform}
                  href={s.external_url ?? "#"}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-[11px] text-accent hover:underline"
                >
                  {PLATFORM_LABEL[s.platform] ?? s.platform}
                  <ExternalLink size={10} aria-hidden />
                  <span className="sr-only">(opens in a new tab)</span>
                </a>
              ))}
          </div>
        ) : null}

        {firstError ? (
          <p className="text-[11px] leading-relaxed text-err/90">{truncate(firstError, 140)}</p>
        ) : null}

        {/* actions */}
        <div className="mt-auto flex flex-wrap items-center gap-1.5">
          {onRetry && failed ? (
            <Button size="sm" variant="subtle" onClick={onRetry}>
              <RotateCcw size={12} aria-hidden />
              Retry failed
            </Button>
          ) : null}
          <Button size="sm" variant="ghost" onClick={onEditStart} aria-label={`Edit video ${rank}`}>
            <Pencil size={12} aria-hidden />
            Edit
          </Button>
          <ConfirmButton
            size="sm"
            variant="ghost"
            confirmLabel="Remove?"
            onConfirm={onDelete}
            aria-label={`Delete video ${rank}`}
          >
            Delete
          </ConfirmButton>
          {children}
        </div>
      </div>
    </div>
  );
}
