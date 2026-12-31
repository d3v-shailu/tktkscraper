"use client";

import { useEffect, useState } from "react";
import { Check, Clock, ExternalLink, RefreshCw, Scissors, Trash2, Upload, Video } from "lucide-react";
import { Badge, type Tone } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { Card, CardDescription, CardTitle, Field, Input, Select } from "@/components/ui/controls";
import { EmptyState, ErrorNote, FadeIn, PageHeader, Spinner } from "@/components/ui/feedback";
import { transformCloudinaryUrl } from "@/lib/cloudinary-url";
import { timeAgo } from "@/lib/format";
import { apiSend, useApi } from "@/lib/use-api";

interface Account {
  id: string;
  name: string;
}

interface ClipJob {
  id: string;
  account_id: string;
  source_url: string;
  source_title: string;
  caption_style: string;
  mode: string;
  hook_title: boolean;
  clip_count: number;
  status: "queued" | "processing" | "ready" | "failed";
  error: string | null;
  created_at: string;
}

interface Clip {
  id: string;
  account_id: string;
  job_id: string;
  video_id: string | null;
  title: string;
  description: string;
  hook: string;
  start_seconds: number;
  end_seconds: number;
  duration_seconds: number;
  score: number;
  clip_url: string;
  thumbnail_url: string;
  caption_style: string;
  created_at: string;
}

const JOB_TONE: Record<ClipJob["status"], Tone> = {
  queued: "neutral",
  processing: "primary",
  ready: "success",
  failed: "error",
};

const CAPTION_STYLES = [
  { value: "bold", label: "Bold — punchy word pop" },
  { value: "karaoke", label: "Karaoke — word-by-word highlight" },
  { value: "clean", label: "Clean — readable captions" },
  { value: "minimal", label: "Minimal — subtle lowercase" },
  { value: "box", label: "Box — high-contrast caption box" },
  { value: "comic", label: "Comic — big yellow uppercase" },
];

const MODES = [
  { value: "quick", label: "Quick — shorter clips, fastest" },
  { value: "standard", label: "Standard — balanced (default)" },
  { value: "deep", label: "Deep — longer reads for podcasts" },
];

function clock(seconds: number): string {
  const total = Math.max(0, Math.round(seconds));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${s.toString().padStart(2, "0")}`;
}

/** Clip Studio: turn one long video into short 9:16 highlights.
 *
 *  The heavy lifting (download, transcription, reframing, captions, rendering)
 *  happens on the worker. This page only submits a source, then lets you review
 *  rendered clips and approve the good ones into the normal publish queue. */
export default function ClipsPage() {
  const accounts = useApi<{ accounts: Account[] }>("/api/accounts");
  const [accountFilter, setAccountFilter] = useState("all");
  const clipsApi = useApi<{ jobs: ClipJob[]; clips: Clip[] }>(
    `/api/clips${accountFilter === "all" ? "" : `?account=${accountFilter}`}`,
  );

  const [accountId, setAccountId] = useState("");
  const [sourceUrl, setSourceUrl] = useState("");
  const [sourceTitle, setSourceTitle] = useState("");
  const [style, setStyle] = useState("bold");
  const [mode, setMode] = useState("standard");
  const [hookTitle, setHookTitle] = useState(false);
  const [count, setCount] = useState("3");
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [actionError, setActionError] = useState("");

  const refetchClips = clipsApi.refetch;
  const jobs = clipsApi.data?.jobs ?? [];
  const clips = clipsApi.data?.clips ?? [];
  const accountList = accounts.data?.accounts ?? [];
  const accountName = (id: string) => accountList.find((a) => a.id === id)?.name ?? "brand";
  const pending = jobs.some((j) => j.status === "queued" || j.status === "processing");

  useEffect(() => {
    if (!pending) return;
    const timer = window.setInterval(() => void refetchClips(), 8000);
    return () => window.clearInterval(timer);
  }, [pending, refetchClips]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const brand = accountId || accountList[0]?.id || "";
    if (!brand) {
      setError("create a brand first (Brands & profiles)");
      return;
    }
    if (!file && !sourceUrl.trim()) {
      setError("paste a video URL or choose a video file");
      return;
    }
    setBusy(true);
    setError("");
    try {
      if (file) {
        const form = new FormData();
        form.set("account_id", brand);
        form.set("file", file);
        if (sourceUrl.trim()) form.set("source_url", sourceUrl.trim());
        form.set("source_title", sourceTitle.trim());
        form.set("caption_style", style);
        form.set("mode", mode);
        form.set("hook_title", hookTitle ? "true" : "false");
        form.set("clip_count", count);
        const res = await fetch("/api/clips", { method: "POST", body: form });
        const body = (await res.json().catch(() => ({}))) as { error?: string };
        if (!res.ok) throw new Error(body.error || `request failed (${res.status})`);
      } else {
        await apiSend("/api/clips", "POST", {
          account_id: brand,
          source_url: sourceUrl.trim(),
          source_title: sourceTitle.trim(),
          caption_style: style,
          mode,
          hook_title: hookTitle,
          clip_count: Number(count),
        });
      }
      setSourceUrl("");
      setSourceTitle("");
      setFile(null);
      await clipsApi.refetch();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  }

  async function approve(clip: Clip) {
    setActionError("");
    try {
      await apiSend("/api/clips", "PATCH", { id: clip.id });
      await clipsApi.refetch();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : String(err));
    }
  }

  async function remove(clip: Clip) {
    setActionError("");
    try {
      await apiSend(`/api/clips?id=${clip.id}`, "DELETE");
      await clipsApi.refetch();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : String(err));
    }
  }

  if (accounts.loading || clipsApi.loading) return <Spinner />;
  if (accounts.error) return <ErrorNote>{accounts.error}</ErrorNote>;

  return (
    <div>
      <PageHeader
        title="Clip Studio"
        subtitle="Turn one long video into short 9:16 highlights with captions — rendered on the server, ready to queue for publishing."
        actions={
          <Button variant="ghost" size="sm" onClick={() => void clipsApi.refetch()}>
            <RefreshCw size={13} aria-hidden /> Refresh
          </Button>
        }
      />

      <ErrorNote>{clipsApi.error}</ErrorNote>

      <FadeIn>
        <Card className="mb-6">
          <CardTitle className="flex items-center gap-2">
            <Scissors size={14} className="text-accent" /> New clip job
          </CardTitle>
          <CardDescription>
            Paste a public video link (YouTube, TikTok, Instagram, a direct MP4…) or upload a
            video. The worker picks the strongest moments, reframes them to 720×1280 and burns
            captions. Nothing heavy runs on your phone.
          </CardDescription>
          {accountList.length === 0 ? (
            <p className="mt-3 text-xs text-muted">
              No brands yet — create one in Brands &amp; profiles first.
            </p>
          ) : (
            <form onSubmit={submit} className="mt-4 space-y-3">
              <div className="grid gap-3 md:grid-cols-2">
                <Field label="Brand">
                  <Select
                    value={accountId || accountList[0]?.id}
                    onChange={(e) => setAccountId(e.target.value)}
                  >
                    {accountList.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.name}
                      </option>
                    ))}
                  </Select>
                </Field>
                <Field label="Source title (optional)" hint="Used for clip titles and AI context.">
                  <Input
                    value={sourceTitle}
                    onChange={(e) => setSourceTitle(e.target.value)}
                    placeholder="e.g. Podcast ep. 12 — pricing mistakes"
                    maxLength={300}
                  />
                </Field>
              </div>
              <Field label="Source video URL" hint="Or choose a file below instead.">
                <Input
                  value={sourceUrl}
                  onChange={(e) => setSourceUrl(e.target.value)}
                  placeholder="https://…"
                  inputMode="url"
                />
              </Field>
              <div className="grid gap-3 md:grid-cols-2">
                <Field label="Caption style">
                  <Select value={style} onChange={(e) => setStyle(e.target.value)}>
                    {CAPTION_STYLES.map((s) => (
                      <option key={s.value} value={s.value}>
                        {s.label}
                      </option>
                    ))}
                  </Select>
                </Field>
                <Field label="Mode" hint="Quick is fastest; Deep reads long videos more carefully.">
                  <Select value={mode} onChange={(e) => setMode(e.target.value)}>
                    {MODES.map((m) => (
                      <option key={m.value} value={m.value}>
                        {m.label}
                      </option>
                    ))}
                  </Select>
                </Field>
              </div>
              <div className="grid gap-3 md:grid-cols-3">
                <Field label="Clips to make" hint="1–8; length follows the mode.">
                  <Select value={count} onChange={(e) => setCount(e.target.value)}>
                    {["1", "2", "3", "4", "5", "6", "7", "8"].map((n) => (
                      <option key={n} value={n}>
                        {n}
                      </option>
                    ))}
                  </Select>
                </Field>
                <Field label="Hook title" hint="Big title for the first few seconds.">
                  <Select
                    value={hookTitle ? "true" : "false"}
                    onChange={(e) => setHookTitle(e.target.value === "true")}
                  >
                    <option value="false">Off</option>
                    <option value="true">On</option>
                  </Select>
                </Field>
                <Field label="Or upload a source video" hint="MP4, MOV or WebM.">
                  <input
                    type="file"
                    accept="video/mp4,video/quicktime,video/webm"
                    onChange={(e) => setFile(e.target.files?.[0] ?? null)}
                    className="glass-input w-full rounded-xl px-3 py-2 text-xs text-muted file:mr-3 file:rounded-lg file:border-0 file:bg-accent/15 file:px-2.5 file:py-1 file:text-xs file:text-accent"
                  />
                </Field>
              </div>
              <ErrorNote>{error}</ErrorNote>
              <Button type="submit" disabled={busy}>
                <Upload size={14} aria-hidden />
                {busy ? "Submitting…" : "Create clips"}
              </Button>
            </form>
          )}
        </Card>
      </FadeIn>

      {jobs.length > 0 ? (
        <FadeIn delay={0.05}>
          <Card className="mb-6">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <CardTitle className="flex items-center gap-2">
                <Clock size={14} className="text-accent" /> Jobs
              </CardTitle>
              {accountList.length > 0 ? (
                <Select
                  aria-label="Filter by brand"
                  value={accountFilter}
                  onChange={(e) => setAccountFilter(e.target.value)}
                  className="h-8 w-48 text-xs"
                >
                  <option value="all">All brands</option>
                  {accountList.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name}
                    </option>
                  ))}
                </Select>
              ) : null}
            </div>
            <div className="space-y-2">
              {jobs.map((job) => (
                <div key={job.id} className="glass flex flex-wrap items-center justify-between gap-2 rounded-xl p-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium" title={job.source_url}>
                      {job.source_title || job.source_url}
                    </p>
                    <p className="mt-0.5 text-[11px] text-muted">
                      {accountName(job.account_id)} · {job.clip_count} clip{job.clip_count === 1 ? "" : "s"} ·{" "}
                      {job.mode || "standard"} mode · {job.caption_style} captions
                      {job.hook_title ? " · hook title" : ""} · {timeAgo(job.created_at)}
                    </p>
                    {job.error ? (
                      <p className="mt-1 text-[11px] leading-relaxed text-err/90">{job.error}</p>
                    ) : null}
                  </div>
                  <Badge tone={JOB_TONE[job.status] ?? "neutral"}>{job.status}</Badge>
                </div>
              ))}
            </div>
          </Card>
        </FadeIn>
      ) : null}

      <ErrorNote>{actionError}</ErrorNote>

      {clips.length === 0 ? (
        <EmptyState
          title="No clips yet"
          hint="Submit a long video above. When the worker finishes you'll see the rendered 9:16 highlights here — approve the good ones to add them to your publish queue."
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {clips.map((clip, i) => (
            <FadeIn key={clip.id} delay={Math.min(i * 0.04, 0.25)}>
              <Card className="flex h-full flex-col gap-3 overflow-hidden p-3">
                <a
                  href={clip.clip_url || "#"}
                  target="_blank"
                  rel="noreferrer"
                  className="group relative block aspect-[9/16] w-full overflow-hidden rounded-xl border border-border/60 bg-surface-2/70"
                  aria-label={`Open clip: ${clip.title || "untitled"}`}
                >
                  {clip.thumbnail_url ? (
                    // eslint-disable-next-line @next/next/no-img-element -- pre-sized CDN thumbnail
                    <img
                      src={transformCloudinaryUrl(clip.thumbnail_url, { width: 360, height: 640 })}
                      alt=""
                      loading="lazy"
                      decoding="async"
                      className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
                    />
                  ) : (
                    <span className="grid h-full w-full place-items-center bg-gradient-to-br from-accent/15 via-surface-2 to-accent-2/10 text-accent/60">
                      <Video size={26} aria-hidden />
                    </span>
                  )}
                  <span className="absolute left-2 top-2 inline-flex items-center gap-1 rounded-full bg-black/65 px-2 py-0.5 text-[10px] font-medium text-white">
                    <Scissors size={10} aria-hidden /> {clock(clip.duration_seconds)}
                  </span>
                  <span className="absolute right-2 top-2 rounded-full bg-black/65 px-2 py-0.5 font-mono text-[10px] text-white">
                    score {clip.score}
                  </span>
                  <span className="absolute inset-x-0 bottom-0 flex items-center justify-center gap-1 bg-gradient-to-t from-black/80 to-transparent p-3 text-xs font-medium text-white opacity-0 transition-opacity group-hover:opacity-100">
                    <ExternalLink size={12} aria-hidden /> Preview clip
                  </span>
                </a>
                <div className="min-w-0">
                  <p className="line-clamp-2 text-sm font-medium" title={clip.title || undefined}>
                    {clip.title || "(untitled clip)"}
                  </p>
                  {clip.hook ? (
                    <p className="mt-0.5 line-clamp-1 text-[11px] text-accent">“{clip.hook}”</p>
                  ) : null}
                  {clip.description ? (
                    <p className="mt-0.5 line-clamp-2 text-xs leading-relaxed text-muted">{clip.description}</p>
                  ) : null}
                  <p className="mt-1 text-[10px] text-faint">
                    {clock(clip.start_seconds)}–{clock(clip.end_seconds)} in source · {accountName(clip.account_id)}
                  </p>
                </div>
                <div className="mt-auto flex flex-wrap items-center gap-1.5 border-t border-border/60 pt-2">
                  {clip.video_id ? (
                    <Badge tone="success">
                      <Check size={11} aria-hidden /> Queued to publish
                    </Badge>
                  ) : (
                    <Button
                      size="sm"
                      variant="subtle"
                      disabled={!clip.clip_url}
                      onClick={() => void approve(clip)}
                    >
                      <Check size={12} aria-hidden /> Approve to queue
                    </Button>
                  )}
                  <ConfirmButton
                    size="sm"
                    variant="ghost"
                    confirmLabel="Delete?"
                    onConfirm={() => void remove(clip)}
                  >
                    <Trash2 size={12} aria-hidden /> Delete
                  </ConfirmButton>
                </div>
              </Card>
            </FadeIn>
          ))}
        </div>
      )}
    </div>
  );
}
