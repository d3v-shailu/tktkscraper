"use client";

import { useRef, useState } from "react";
import { CheckSquare, Film, RotateCcw, Square, Trash2, Upload, X , Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, Field, Input, Select } from "@/components/ui/controls";
import { EmptyState, ErrorNote, FadeIn, PageHeader, PageSkeleton, useToast } from "@/components/ui/feedback";
import { VideoCard, type VideoRow } from "@/components/dashboard/video-card";
import { apiSend, useApi } from "@/lib/use-api";

interface Account {
  id: string;
  name: string;
  paused: boolean;
  enabled_platforms: string[] | null;
}

export default function QueuePage() {
  const [pageOffset, setPageOffset] = useState(0);
  const PAGE_SIZE = 100;
  const { data, error, loading, refetch, setError } = useApi<{
    videos: VideoRow[];
    total?: number | null;
    capped?: boolean;
  }>(`/api/queue?limit=${PAGE_SIZE}&offset=${pageOffset}`);
  const [loadingMore, setLoadingMore] = useState(false);

  async function loadMore() {
    setLoadingMore(true);
    try {
      const res = await fetch(`/api/queue?limit=${PAGE_SIZE}&offset=${pageOffset + PAGE_SIZE}`);
      const body = (await res.json().catch(() => ({}))) as {
        videos?: VideoRow[];
        total?: number | null;
        capped?: boolean;
        error?: string;
      };
      if (!res.ok) throw new Error(body.error || `load failed (${res.status})`);
      const more = body.videos ?? [];
      const seen = new Set((data?.videos ?? []).map((v) => v.id));
      const merged = [...(data?.videos ?? []), ...more.filter((v) => !seen.has(v.id))];
      if (data) {
        data.videos = merged;
        data.total = body.total ?? data.total;
        data.capped = merged.length < (body.total ?? merged.length);
      }
      setPageOffset(pageOffset + PAGE_SIZE);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoadingMore(false);
    }
  }
  const accounts = useApi<{ accounts: Account[] }>("/api/accounts");
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const [toggling, setToggling] = useState(false);
  const [selected, setSelected] = useState<Set<string>>(new Set());

  // --- self-upload form state ---
  const fileInput = useRef<HTMLInputElement>(null);
  const [uploadAccountId, setUploadAccountId] = useState("");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [uploading, setUploading] = useState(false);

  // --- per-video edit state ---
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editDescription, setEditDescription] = useState("");

  const videos = data?.videos ?? [];
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | "waiting" | "published" | "failed">("all");
  const visible = videos.filter((v) => {
    if (query.trim()) {
      const q = query.trim().toLowerCase();
      const hay = `${v.title ?? ""} ${v.description ?? ""}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    if (statusFilter === "all") return true;
    const st = (v.video_platform_status ?? []).map((p) => p.status);
    if (statusFilter === "published") return st.includes("uploaded");
    if (statusFilter === "failed") return st.includes("failed");
    return !st.includes("uploaded") && !st.includes("skipped");
  });
  const accountList = accounts.data?.accounts ?? [];
  const platformFor = (accountId: string) =>
    accountList.find((a) => a.id === accountId)?.enabled_platforms ?? ["youtube", "instagram", "facebook"];

  function toggleSelected(id: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function startEdit(v: VideoRow) {
    setEditingId(v.id);
    setEditTitle(v.title ?? "");
    setEditDescription(v.description ?? "");
  }

  async function run(fn: () => Promise<void>, okMessage?: string) {
    setError("");
    try {
      await fn();
      if (okMessage) toast("success", okMessage);
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      setError(message);
      toast("error", message);
    }
  }

  async function saveEdit(id: string) {
    setEditingId(null);
    await run(async () => {
      await apiSend("/api/queue", "PATCH", { id, title: editTitle, description: editDescription });
      await refetch();
    }, "Video updated.");
  }

  async function removeVideo(id: string) {
    await run(async () => {
      await apiSend(`/api/queue?id=${id}`, "DELETE");
      setSelected((prev) => {
        const next = new Set(prev);
        next.delete(id);
        return next;
      });
      await refetch();
    }, "Video removed from the queue.");
  }

  async function retryVideo(id: string) {
    await run(async () => {
      await apiSend("/api/queue", "POST", { video_id: id });
      await refetch();
    }, "Failed platforms queued for retry.");
  }

  async function togglePlatform(id: string, platform: string, on: boolean) {
    const video = videos.find((v) => v.id === id);
    if (!video) return;
    const current = Array.from(
      new Set([...platformFor(video.account_id), ...(video.video_platform_status ?? []).map((s) => s.platform)]),
    ).filter((p) => (p === platform ? on : (video.video_platform_status ?? []).some((s) => s.platform === p)));
    setToggling(true);
    await run(async () => {
      await apiSend("/api/queue", "PATCH", { id, platforms: current });
      await refetch();
    }, on ? `Will also publish to ${platform}.` : `${platform} removed for this video.`);
    setToggling(false);
  }

  async function bulkDelete() {
    const ids = [...selected];
    if (ids.length === 0) return;
    setBusy(true);
    await run(async () => {
      let ok = 0;
      for (const id of ids) {
        try {
          await apiSend(`/api/queue?id=${id}`, "DELETE");
          ok += 1;
        } catch {
          // keep deleting the rest; the toast reports what happened
        }
      }
      setSelected(new Set());
      await refetch();
      toast(ok === ids.length ? "success" : "error", `Removed ${ok}/${ids.length} video(s).`);
    });
    setBusy(false);
  }

  async function bulkRetry() {
    const ids = [...selected];
    if (ids.length === 0) return;
    setBusy(true);
    await run(async () => {
      for (const id of ids) {
        await apiSend("/api/queue", "POST", { video_id: id }).catch(() => null);
      }
      setSelected(new Set());
      await refetch();
      toast("success", `Retry queued for ${ids.length} video(s).`);
    });
    setBusy(false);
  }

  async function upload(e: React.FormEvent) {
    e.preventDefault();
    const file = fileInput.current?.files?.[0];
    const accountId = uploadAccountId || accountList[0]?.id;
    if (!file || !accountId) {
      setError("pick a video file and a brand first");
      return;
    }
    setUploading(true);
    await run(async () => {
      const form = new FormData();
      form.set("account_id", accountId);
      form.set("file", file);
      if (title) form.set("title", title);
      if (description) form.set("description", description);
      const res = await fetch("/api/uploads", { method: "POST", body: form });
      const body = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) throw new Error(body.error || `upload failed (${res.status})`);
      if (fileInput.current) fileInput.current.value = "";
      setTitle("");
      setDescription("");
      await refetch();
    }, "Video queued — it publishes on this brand's next posting window.");
    setUploading(false);
  }

  if (loading || accounts.loading) return <PageSkeleton />;
  if (error) return <ErrorNote>{error}</ErrorNote>;
  if (accounts.error) return <ErrorNote>{accounts.error}</ErrorNote>;

  const allSelected = visible.length > 0 && visible.every((v) => selected.has(v.id));

  return (
    <div>
      <PageHeader
        title="Queue"
        subtitle={data?.capped && data.total ? `Showing the first ${videos.length} of ${data.total} queued videos, oldest rank first. Use search to narrow the list.` : "Videos publish in queue order at each brand's posting window. Toggle platforms, edit metadata, or remove entries."}
        actions={
          <span className="glass-chip inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs text-muted">
            <Film size={12} className="text-accent" aria-hidden />
            {videos.length} video{videos.length === 1 ? "" : "s"}
            {data?.capped && data.total ? ` of ${data.total}` : ""}
          </span>
        }
      />

      {/* search + status filter (client-side over the loaded page) */}
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <div className="relative min-w-0 flex-1 sm:max-w-xs">
          <Search size={13} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" aria-hidden />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search captions…"
            aria-label="Search queue"
            className="w-full rounded-xl border border-border bg-surface px-9 py-2 text-sm outline-none transition-colors placeholder:text-muted focus:border-accent/50"
          />
        </div>
        {(["all", "waiting", "published", "failed"] as const).map((f) => (
          <button
            key={f}
            type="button"
            onClick={() => setStatusFilter(f)}
            aria-pressed={statusFilter === f}
            className={`rounded-full border px-3 py-1.5 text-xs transition-colors ${
              statusFilter === f
                ? "border-accent/40 bg-accent/10 font-medium text-text"
                : "border-border text-muted hover:text-text"
            }`}
          >
            {f}
          </button>
        ))}
      </div>

      {/* bulk action bar */}
      {selected.size > 0 ? (
        <FadeIn>
          <div
            role="toolbar"
            aria-label="Bulk actions"
            className="glass-strong mb-4 flex flex-wrap items-center gap-2 rounded-2xl px-4 py-3"
          >
            <span className="text-xs font-medium text-accent">{selected.size} selected</span>
            <Button size="sm" variant="subtle" disabled={busy} onClick={() => void bulkRetry()}>
              <RotateCcw size={12} aria-hidden /> Retry failed
            </Button>
            <Button size="sm" variant="danger" disabled={busy} onClick={() => void bulkDelete()}>
              <Trash2 size={12} aria-hidden /> Delete
            </Button>
            <div className="ml-auto flex items-center gap-1.5">
              <Button
                size="sm"
                variant="ghost"
                onClick={() => setSelected(new Set(visible.map((v) => v.id)))}
                disabled={allSelected}
              >
                <CheckSquare size={12} aria-hidden /> Select all
              </Button>
              <Button size="sm" variant="ghost" onClick={() => setSelected(new Set())}>
                <X size={12} aria-hidden /> Clear
              </Button>
            </div>
          </div>
        </FadeIn>
      ) : null}

      {/* self-upload */}
      <details className="group mb-4">
        <summary className="glass-chip inline-flex cursor-pointer items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs text-muted transition-colors hover:text-text">
          <Upload size={13} className="text-accent" aria-hidden /> Upload your own video
        </summary>
        <FadeIn className="mt-3">
          <Card className="glass-strong">
            <form onSubmit={upload} className="space-y-3">
              <p className="text-[11px] leading-relaxed text-muted">
                Own content skips the scraper and enters the same scheduled queue (.mp4/.mov/.webm, ≤500 MB).
              </p>
              <div className="grid gap-3 md:grid-cols-3">
                <Field label="Brand">
                  <Select
                    value={uploadAccountId || accountList[0]?.id || ""}
                    onChange={(e) => setUploadAccountId(e.target.value)}
                  >
                    {accountList.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.name}
                      </option>
                    ))}
                  </Select>
                </Field>
                <Field label="Title (optional)">
                  <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Video title" />
                </Field>
                <Field label="Description (optional — AI fills it if empty)">
                  <Input
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Leave empty for an AI description"
                  />
                </Field>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <input
                  ref={fileInput}
                  type="file"
                  accept=".mp4,.mov,.webm,video/mp4,video/quicktime,video/webm"
                  aria-label="Video file"
                  className="text-xs text-muted file:mr-3 file:rounded-lg file:border-0 file:bg-muted/15 file:px-3 file:py-1.5 file:text-xs file:text-text"
                />
                <Button type="submit" disabled={uploading || accountList.length === 0}>
                  {uploading ? "Uploading…" : "Add to queue"}
                </Button>
              </div>
            </form>
          </Card>
        </FadeIn>
      </details>

      {visible.length === 0 ? (
        <EmptyState
          title="Queue is empty"
          hint="The worker fills this from your TikTok profiles on its scrape cycle. Make sure a profile is active and the worker is running — or upload your own video above."
          action={
            <Button size="sm" variant="subtle" onClick={() => void refetch()}>
              Refresh
            </Button>
          }
        />
      ) : (
        <div className="grid gap-3 lg:grid-cols-2">
          {visible.map((v, i) => (
            <FadeIn key={v.id} delay={Math.min(i * 0.03, 0.3)} className="min-w-0">
              <VideoCard
                video={v}
                rank={i + 1}
                accountPlatforms={platformFor(v.account_id)}
                selected={selected.has(v.id)}
                toggleSelected={() => toggleSelected(v.id)}
                editing={editingId === v.id}
                editTitle={editTitle}
                editDescription={editDescription}
                onEditStart={() => startEdit(v)}
                onEditChange={(t, d) => {
                  setEditTitle(t);
                  setEditDescription(d);
                }}
                onEditSave={() => void saveEdit(v.id)}
                onEditCancel={() => setEditingId(null)}
                onDelete={() => void removeVideo(v.id)}
                onRetry={() => void retryVideo(v.id)}
                onTogglePlatform={(platform, on) => void togglePlatform(v.id, platform, on)}
                busyPlatform={toggling}
              />
            </FadeIn>
          ))}
        </div>
      )}
      {error ? <ErrorNote>{error}</ErrorNote> : null}
    </div>
  );
}
