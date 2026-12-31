"use client";

import { useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import {
  Calendar,
  ChevronRight,
  ExternalLink,
  Image as ImageIcon,
  Logs,
  Plus,
  Settings,
  Sparkles,
  Target,
  Upload,
  Users,
  Video,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardTitle, CardDescription, Field, Input, Select } from "@/components/ui/controls";
import { EmptyState, ErrorNote, FadeIn, PageHeader, Spinner } from "@/components/ui/feedback";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { useApi } from "@/lib/use-api";
import { apiSend } from "@/lib/use-api";
import { PLATFORMS, QUEUE_MODES, autoPostingTimes } from "@/lib/schedule";
import { CONNECTION_KINDS, kindSpec, type ConnectionKind } from "@/lib/connections";
import { VisualUploader } from "@/components/dashboard/visual-uploader";
import { Thumbnail } from "@/components/dashboard/video-card";
import { transformCloudinaryUrl } from "@/lib/cloudinary-url";

interface Brand {
  id: string;
  name: string;
  timezone: string;
  videos_per_day: number;
  posting_times: string[];
  enabled_platforms: string[];
  queue_mode: string;
  paused: boolean;
  logo_url?: string;
  brand_image_url?: string;
  uploaded: number;
  queued: number;
  failed: number;
}

interface Connection {
  id: string;
  account_id: string;
  kind: string;
  label: string;
  priority: number;
  metadata: Record<string, string>;
  status: string;
  status_message: string | null;
  expires_at: string | null;
  last_checked_at: string | null;
}

interface Profile {
  id: string;
  account_id: string;
  username: string;
  theme: string | null;
  video_limit: number;
  active: boolean;
  initial_scraped: boolean;
  last_scraped_at: string | null;
  avatar_url?: string;
}

interface QueueItem {
  id: string;
  account_id: string;
  tiktok_profile_id: string;
  video_url: string;
  title: string | null;
  description: string | null;
  thumbnail_url: string | null;
  queue_rank: number;
  created_at: string;
}

interface BrandConfig {
  brand_id: string;
  user_id: string;
  ai_provider: string;
  ai_primary_model: string | null;
  ai_fallback_model: string | null;
  ai_requests_per_minute: number;
  apify_actor_id: string;
  scrape_interval_hours: number;
  notify_on_success: boolean;
  notify_on_failure: boolean;
  notify_summary: boolean;
  transcribe_provider: string;
}

const TABS = [
  { id: "overview", label: "Overview", icon: Sparkles },
  { id: "schedule", label: "Schedule", icon: Calendar },
  { id: "profiles", label: "Profiles", icon: Target },
  { id: "connections", label: "Connections", icon: Users },
  { id: "queue", label: "Queue", icon: Upload },
  { id: "logs", label: "Logs", icon: Logs },
] as const;

export default function BrandDetailPage() {
  const params = useParams();
  const brandId = params.id as string;
  const [activeTab, setActiveTab] = useState<string>("overview");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [avatarProfile, setAvatarProfile] = useState<string | null>(null);

  // Fetch brand data
  const { data: brandData, error: brandError, loading: brandLoading, refetch: refetchBrand } = useApi<{ brand: Brand }>(
    `/api/overview?account=${brandId}`,
    { enabled: !!brandId }
  );

  // Fetch connections
  const { data: connectionsData, error: connError, loading: connLoading, refetch: refetchConnections } = useApi<{ connections: Connection[] }>(
    `/api/connections?account_id=${brandId}`,
    { enabled: !!brandId }
  );

  // Fetch profiles
  const { data: profilesData, error: profilesError, loading: profilesLoading, refetch: refetchProfiles } = useApi<{ profiles: Profile[] }>(
    `/api/profiles?account_id=${brandId}`,
    { enabled: !!brandId }
  );

  // Fetch queue
  const { data: queueData, error: queueError, loading: queueLoading, refetch: refetchQueue } = useApi<{ videos: QueueItem[] }>(
    `/api/queue?account_id=${brandId}`,
    { enabled: !!brandId }
  );

  // Fetch brand config
  const { data: configData, error: configError, loading: configLoading, refetch: refetchConfig } = useApi<{ brand_config: BrandConfig }>(
    `/api/brand-config?brand_id=${brandId}`,
    { enabled: !!brandId }
  );

  if (brandLoading) return <Spinner />;
  if (brandError) return <ErrorNote>{brandError}</ErrorNote>;
  if (!brandData?.brand) return <ErrorNote>Brand not found</ErrorNote>;

  const brand = brandData.brand;
  const connections = connectionsData?.connections ?? [];
  const profiles = profilesData?.profiles ?? [];
  const queue = queueData?.videos ?? [];
  const config = configData?.brand_config;

  const connectedKinds = new Set(connections.map((c) => c.kind));
  const allKinds = CONNECTION_KINDS.map((k) => k.kind);

  async function togglePause() {
    setBusy(true);
    setError("");
    try {
      await apiSend("/api/accounts", "PATCH", { id: brandId, paused: !brand.paused });
      refetchBrand();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  }

  async function updateSchedule(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const form = new FormData(e.currentTarget);
      const timesStr = form.get("posting_times") as string;
      const times = timesStr
        .split(/[,\s]+/)
        .map((t) => t.trim())
        .filter(Boolean);
      await apiSend("/api/accounts", "PATCH", {
        id: brandId,
        videos_per_day: Number(form.get("videos_per_day")),
        posting_times: times,
        enabled_platforms: form.getAll("platforms") as string[],
        queue_mode: form.get("queue_mode") as "newest_first" | "oldest_first",
      });
      refetchBrand();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  }

  async function addProfile(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const form = new FormData(e.currentTarget);
      await apiSend("/api/profiles", "POST", {
        account_id: brandId,
        username: (form.get("username") as string).trim().toLowerCase().replace(/^@/, ""),
        theme: (form.get("theme") as string).trim() || null,
      });
      refetchProfiles();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  }

  async function addConnection(kind: ConnectionKind, values: Record<string, string>) {
    setBusy(true);
    setError("");
    try {
      await apiSend("/api/connections", "POST", {
        kind,
        account_id: brandId,
        values,
      });
      refetchConnections();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  }

  async function deleteConnection(id: string) {
    if (!confirm("Delete this connection?")) return;
    setBusy(true);
    setError("");
    try {
      await apiSend(`/api/connections?id=${encodeURIComponent(id)}`, "DELETE");
      refetchConnections();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  }

  async function updateBrandConfig() {
    setBusy(true);
    setError("");
    try {
      await apiSend("/api/brand-config", "PATCH", {
        brand_id: brandId,
        ai_provider: config?.ai_provider,
        ai_primary_model: config?.ai_primary_model,
        ai_fallback_model: config?.ai_fallback_model,
        ai_requests_per_minute: config?.ai_requests_per_minute,
        apify_actor_id: config?.apify_actor_id,
        scrape_interval_hours: config?.scrape_interval_hours,
        notify_on_success: config?.notify_on_success,
        notify_on_failure: config?.notify_on_failure,
        notify_summary: config?.notify_summary,
        transcribe_provider: config?.transcribe_provider,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  }

  const effectiveTimes = brand.posting_times.length > 0
    ? brand.posting_times
    : autoPostingTimes(brand.videos_per_day);

  return (
    <div>
      <PageHeader
        title={brand.name}
        subtitle={`${brand.timezone} · ${brand.videos_per_day} video${brand.videos_per_day === 1 ? "" : "s"}/day · ${brand.enabled_platforms.join(", ") || "no platforms"}`}
        actions={
          <Button variant="ghost" size="sm" onClick={togglePause} disabled={busy}>
            {brand.paused ? "Resume" : "Pause"} brand
          </Button>
        }
      />

      <ErrorNote>{error}</ErrorNote>

      <Tabs value={activeTab} onValueChange={setActiveTab} className="mt-4">
        <TabsList className="glass gap-1 p-1">
          {TABS.map((tab) => (
            <TabsTrigger key={tab.id} value={tab.id} className="gap-1.5 px-3 py-1.5 text-sm">
              <tab.icon size={13} />
              {tab.label}
            </TabsTrigger>
          ))}
        </TabsList>

        {/* Overview Tab */}
        <TabsContent value="overview" className="mt-4 space-y-4">
          <AnimatePresence mode="wait">
            <FadeIn key="overview">
              <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
                <Card className="glass-strong p-4">
                  <p className="font-mono text-[9px] tracking-widest text-muted uppercase">Published</p>
                  <p className="mt-1 text-3xl font-bold tabular-nums text-success">{brand.uploaded}</p>
                </Card>
                <Card className="glass-strong p-4">
                  <p className="font-mono text-[9px] tracking-widest text-muted uppercase">Queued</p>
                  <p className="mt-1 text-3xl font-bold tabular-nums text-accent">{brand.queued}</p>
                </Card>
                <Card className="glass-strong p-4">
                  <p className="font-mono text-[9px] tracking-widest text-muted uppercase">Failed</p>
                  <p className={`mt-1 text-3xl font-bold tabular-nums ${brand.failed > 0 ? "text-error" : "text-muted"}`}>
                    {brand.failed}
                  </p>
                </Card>
                <Card className="glass-strong p-4">
                  <p className="font-mono text-[9px] tracking-widest text-muted uppercase">Status</p>
                  <p className="mt-1 text-3xl font-bold">
                    <Badge tone={brand.paused ? "warning" : "success"} className="text-base px-3 py-1">
                      {brand.paused ? "Paused" : "Active"}
                    </Badge>
                  </p>
                </Card>
              </div>
            </FadeIn>
          </AnimatePresence>

          <Card className="glass-strong">
            <CardTitle className="flex items-center gap-2">
              <ImageIcon size={18} />
              Brand visuals
            </CardTitle>
            <CardDescription>
              Logo and banner shown on your brands across the web dashboard and the mobile app.
            </CardDescription>
            <div className="mt-4 space-y-4">
              <VisualUploader
                kind="brand_logo"
                targetId={brandId}
                currentUrl={brand.logo_url}
                label="Brand logo"
                shape="square"
                fallback={brand.name.slice(0, 1).toUpperCase()}
                onUpdated={() => refetchBrand()}
              />
              <VisualUploader
                kind="brand_image"
                targetId={brandId}
                currentUrl={brand.brand_image_url}
                label="Brand banner"
                shape="wide"
                onUpdated={() => refetchBrand()}
              />
            </div>
          </Card>

          <Card className="glass-strong">
            <CardTitle className="flex items-center gap-2">
              <Calendar size={18} />
              Posting Schedule
            </CardTitle>
            <CardDescription>
              Next posts at: {effectiveTimes.join(", ")} ({brand.timezone})
            </CardDescription>
            <div className="mt-3 flex flex-wrap gap-2">
              {brand.enabled_platforms.map((p) => (
                <Badge key={p} tone="primary">{p}</Badge>
              ))}
            </div>
          </Card>

          <Card className="glass-strong">
            <CardTitle className="flex items-center gap-2">
              <Video size={18} />
              TikTok Profiles
            </CardTitle>
            <CardDescription>{profiles.length} profile{profiles.length === 1 ? "" : "s"} configured</CardDescription>
            {profiles.length > 0 && (
              <div className="mt-3 flex flex-wrap gap-2">
                {profiles.slice(0, 5).map((p) => (
                  <Badge key={p.id} tone="secondary">
                    @{p.username} {p.active ? "" : "(paused)"}
                  </Badge>
                ))}
                {profiles.length > 5 && (
                  <Badge tone="neutral">+{profiles.length - 5} more</Badge>
                )}
              </div>
            )}
          </Card>

          <Card className="glass-strong">
            <CardTitle className="flex items-center gap-2">
              <Users size={18} />
              Connections
            </CardTitle>
            <CardDescription>{connections.length} connection{connections.length === 1 ? "" : "s"} configured</CardDescription>
            {connections.length > 0 && (
              <div className="mt-3 flex flex-wrap gap-2">
                {connections.map((c) => (
                  <Badge key={c.id} tone={c.status === "connected" ? "success" : c.status === "expired" ? "warning" : "error"}>
                    {kindSpec(c.kind)?.title || c.kind} ({c.status})
                  </Badge>
                ))}
              </div>
            )}
          </Card>
        </TabsContent>

        {/* Schedule Tab */}
        <TabsContent value="schedule" className="mt-4 space-y-4">
          <AnimatePresence mode="wait">
            <FadeIn key="schedule">
              <form onSubmit={updateSchedule} className="space-y-4">
                <Card className="glass-strong p-4 space-y-4">
                  <CardTitle className="flex items-center gap-2">
                    <Settings size={18} />
                    Schedule Settings
                  </CardTitle>
                  <div className="grid gap-3 md:grid-cols-2">
                    <Field label="Videos per day">
                      <Input
                        type="number"
                        name="videos_per_day"
                        min={1}
                        max={6}
                        defaultValue={brand.videos_per_day}
                      />
                    </Field>
                    <Field label="Queue order">
                      <Select name="queue_mode" defaultValue={brand.queue_mode}>
                        {QUEUE_MODES.map((q) => (
                          <option key={q.value} value={q.value}>
                            {q.label} — {q.hint}
                          </option>
                        ))}
                      </Select>
                    </Field>
                  </div>
                  <Field label="Posting times" hint="Comma-separated HH:MM, 24h format">
                    <Input
                      name="posting_times"
                      defaultValue={brand.posting_times.join(", ")}
                      placeholder="09:00, 18:00"
                    />
                  </Field>
                  <Field label="Publish to">
                    <div className="flex flex-wrap gap-2">
                      {PLATFORMS.map((p) => {
                        const on = brand.enabled_platforms.includes(p.value);
                        return (
                          <label
                            key={p.value}
                            className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-sm backdrop-blur-sm transition-all cursor-pointer ${
                              on
                                ? "border-primary/50 bg-primary/15 text-text"
                                : "border-border bg-muted/[0.08] text-muted hover:text-text"
                            }`}
                          >
                            <input
                              type="checkbox"
                              name="platforms"
                              value={p.value}
                              checked={on}
                              className="sr-only peer"
                            />
                            <span className="peer-checked:border-primary/50 peer-checked:bg-primary/15">{p.label}</span>
                          </label>
                        );
                      })}
                    </div>
                  </Field>
                  <Button type="submit" disabled={busy} className="w-full md:w-auto">
                    {busy ? "Saving…" : "Save schedule"}
                  </Button>
                </Card>
              </form>

              <Card className="glass-strong p-4">
                <CardTitle className="flex items-center gap-2">
                  <Sparkles size={18} />
                  Brand Configuration (AI, Scraping, Notifications)
                </CardTitle>
                <p className="mt-2 text-sm text-muted">
                  These settings are specific to this brand and override global defaults.
                </p>
                <div className="mt-4 space-y-3">
                  {config && (
                    <>
                      <div className="grid gap-3 md:grid-cols-2">
                        <Field label="AI Provider">
                          <Select
                            defaultValue={config.ai_provider}
                            onChange={(e) => {
                              if (config) {
                                config.ai_provider = e.target.value as "openrouter" | "nvidia";
                              }
                            }}
                          >
                            <option value="openrouter">OpenRouter</option>
                            <option value="nvidia">NVIDIA NIM</option>
                          </Select>
                        </Field>
                        <Field label="Transcription Provider">
                          <Select
                            defaultValue={config.transcribe_provider}
                            onChange={(e) => {
                              if (config) config.transcribe_provider = e.target.value as "local" | "groq";
                            }}
                          >
                            <option value="local">Local (faster-whisper)</option>
                            <option value="groq">Groq (hosted Whisper)</option>
                          </Select>
                        </Field>
                      </div>
                      <div className="grid gap-3 md:grid-cols-2">
                        <Field label="Apify Actor ID">
                          <Input
                            defaultValue={config.apify_actor_id}
                            onChange={(e) => {
                              if (config) config.apify_actor_id = e.target.value;
                            }}
                          />
                        </Field>
                        <Field label="Scrape Interval (hours)">
                          <Input
                            type="number"
                            min={1}
                            max={168}
                            defaultValue={config.scrape_interval_hours}
                            onChange={(e) => {
                              if (config) config.scrape_interval_hours = Number(e.target.value);
                            }}
                          />
                        </Field>
                      </div>
                      <div className="grid gap-3 md:grid-cols-2">
                        <Field label="Primary Model (optional)">
                          <Input
                            defaultValue={config.ai_primary_model || ""}
                            onChange={(e) => {
                              if (config) config.ai_primary_model = e.target.value || null;
                            }}
                            placeholder="e.g. nvidia/nemotron-3.5-lightning:free"
                          />
                        </Field>
                        <Field label="Fallback Model (optional)">
                          <Input
                            defaultValue={config.ai_fallback_model || ""}
                            onChange={(e) => {
                              if (config) config.ai_fallback_model = e.target.value || null;
                            }}
                            placeholder="e.g. openrouter/auto"
                          />
                        </Field>
                      </div>
                      <Field label="AI Requests Per Minute">
                        <Input
                          type="number"
                          min={1}
                          max={600}
                          defaultValue={config.ai_requests_per_minute}
                          onChange={(e) => {
                            if (config) config.ai_requests_per_minute = Number(e.target.value);
                          }}
                        />
                      </Field>
                      <div className="border-t border-border pt-3 space-y-2">
                        <p className="text-xs font-medium text-muted">Notify on:</p>
                        <div className="flex flex-wrap gap-2">
                          <label className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-sm backdrop-blur-sm transition-all cursor-pointer">
                            <input
                              type="checkbox"
                              checked={config.notify_on_success}
                              onChange={(e) => {
                                if (config) config.notify_on_success = e.target.checked;
                              }}
                              className="sr-only peer"
                            />
                            <span className="peer-checked:text-success peer-checked:border-success/50 peer-checked:bg-success/15 text-muted border-border">
                              Success
                            </span>
                          </label>
                          <label className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-sm backdrop-blur-sm transition-all cursor-pointer">
                            <input
                              type="checkbox"
                              checked={config.notify_on_failure}
                              onChange={(e) => {
                                if (config) config.notify_on_failure = e.target.checked;
                              }}
                              className="sr-only peer"
                            />
                            <span className="peer-checked:text-error peer-checked:border-error/50 peer-checked:bg-error/15 text-muted border-border">
                              Failure
                            </span>
                          </label>
                          <label className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-sm backdrop-blur-sm transition-all cursor-pointer">
                            <input
                              type="checkbox"
                              checked={config.notify_summary}
                              onChange={(e) => {
                                if (config) config.notify_summary = e.target.checked;
                              }}
                              className="sr-only peer"
                            />
                            <span className="peer-checked:text-secondary peer-checked:border-secondary/50 peer-checked:bg-secondary/15 text-muted border-border">
                              Daily Summary
                            </span>
                          </label>
                        </div>
                      </div>
                      <Button onClick={updateBrandConfig} disabled={busy} className="w-full md:w-auto">
                        {busy ? "Saving…" : "Save brand config"}
                      </Button>
                    </>
                  )}
                </div>
              </Card>
            </FadeIn>
          </AnimatePresence>
        </TabsContent>

        {/* Profiles Tab */}
        <TabsContent value="profiles" className="mt-4 space-y-4">
          <AnimatePresence mode="wait">
            <FadeIn key="profiles">
              <Card className="glass-strong p-4">
                <CardTitle className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Target size={18} />
                    <span>TikTok Profiles</span>
                  </div>
                  <Button size="sm" onClick={() => {}}>
                    <Plus size={14} /> Add profile
                  </Button>
                </CardTitle>
                <CardDescription>Usernames to scrape. Each profile can have a theme for AI context.</CardDescription>
                {profiles.length === 0 ? (
                  <EmptyState
                    title="No profiles yet"
                    hint="Add TikTok usernames to start scraping videos for this brand."
                    action={
                      <form onSubmit={addProfile} className="flex gap-2">
                        <Input name="username" placeholder="username" className="w-48" required />
                        <Input name="theme" placeholder="theme (optional)" className="w-48" />
                        <Button type="submit" disabled={busy} size="sm">
                          Add
                        </Button>
                      </form>
                    }
                  />
                ) : (
                  <div className="mt-4 space-y-2">
                    {profiles.map((p) => (
                      <Card key={p.id} className="glass p-3">
                        <div className="flex items-center justify-between gap-3">
                          <div className="flex items-center gap-3 min-w-0">
                            {p.avatar_url ? (
                              // eslint-disable-next-line @next/next/no-img-element -- pre-sized CDN avatar
                              <img
                                src={transformCloudinaryUrl(p.avatar_url, { width: 80, height: 80 })}
                                alt=""
                                loading="lazy"
                                decoding="async"
                                className="h-10 w-10 shrink-0 rounded-full border border-border/60 object-cover"
                              />
                            ) : (
                              <div className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-primary/15 text-primary font-mono text-sm">
                                @
                              </div>
                            )}
                            <div className="min-w-0">
                              <p className="truncate font-medium">@{p.username}</p>
                              <p className="text-xs text-muted">
                                {p.theme ? `Theme: ${p.theme}` : "No theme set"} ·{" "}
                                {p.initial_scraped ? `Last scraped: ${new Date(p.last_scraped_at!).toLocaleDateString()}` : "Not yet scraped"}
                              </p>
                            </div>
                          </div>
                          <div className="flex shrink-0 items-center gap-2">
                            <Button
                              size="sm"
                              variant="ghost"
                              aria-expanded={avatarProfile === p.id}
                              onClick={() => setAvatarProfile(avatarProfile === p.id ? null : p.id)}
                            >
                              <ImageIcon size={13} /> Avatar
                            </Button>
                            <Badge tone={p.active ? "success" : "neutral"}>{p.active ? "Active" : "Paused"}</Badge>
                          </div>
                        </div>
                        {avatarProfile === p.id ? (
                          <div className="mt-3 border-t border-border pt-3">
                            <VisualUploader
                              kind="profile_avatar"
                              targetId={p.id}
                              currentUrl={p.avatar_url}
                              label={`@${p.username} avatar`}
                              shape="circle"
                              fallback="@"
                              onUpdated={() => refetchProfiles()}
                            />
                          </div>
                        ) : null}
                      </Card>
                    ))}
                  </div>
                )}
              </Card>
            </FadeIn>
          </AnimatePresence>
        </TabsContent>

        {/* Connections Tab */}
        <TabsContent value="connections" className="mt-4 space-y-4">
          <AnimatePresence mode="wait">
            <FadeIn key="connections">
              <Card className="glass-strong p-4">
                <CardTitle className="flex items-center gap-2">
                  <Users size={18} />
                  Connections
                </CardTitle>
                <CardDescription>
                  Each connection is per-brand. Add API keys and OAuth tokens specific to this brand.
                </CardDescription>
                {allKinds.length === 0 ? (
                  <p className="mt-4 text-sm text-muted">No connection kinds defined.</p>
                ) : (
                  <div className="mt-4 space-y-3">
                    {allKinds.map((kind) => {
                      const spec = kindSpec(kind)!;
                      const existing = connections.filter((c) => c.kind === kind);
                      return (
                        <div key={kind} className="glass rounded-xl p-3 space-y-2">
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2">
                              <Badge tone="primary">{spec.title}</Badge>
                              <span className="text-xs text-muted">{spec.help}</span>
                            </div>
                            {existing.length > 0 && (
                              <span className="text-xs text-muted">{existing.length} configured</span>
                            )}
                          </div>
                          {existing.length > 0 ? (
                            <div className="space-y-1.5">
                              {existing.map((c) => (
                                <div key={c.id} className="flex items-center justify-between gap-2 p-2 rounded-lg border border-border/50">
                                  <div className="flex items-center gap-2 min-w-0">
                                    <span className="font-mono text-xs text-muted">{c.label}</span>
                                    <Badge tone={c.status === "connected" ? "success" : c.status === "expired" ? "warning" : "error"} className="text-[10px]">
                                      {c.status}
                                    </Badge>
                                    {c.status_message && (
                                      <span className="text-[10px] text-muted max-w-xs truncate">{c.status_message}</span>
                                    )}
                                  </div>
                                  <Button variant="ghost" size="sm" onClick={() => deleteConnection(c.id)} disabled={busy}>
                                    Delete
                                  </Button>
                                </div>
                              ))}
                            </div>
                          ) : (
                            <div className="flex flex-wrap gap-2">
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => {
                                  // Show modal to add connection
                                  // For now, we'll use a simple prompt approach
                                  const values: Record<string, string> = {};
                                  for (const field of spec.secretFields) {
                                    const value = prompt(`${spec.title}: ${field.label}`);
                                    if (value === null) return;
                                    values[field.name] = value.trim();
                                    if (!value.trim()) {
                                      alert(`${field.label} is required`);
                                      return;
                                    }
                                  }
                                  for (const field of spec.metadataFields) {
                                    const value = prompt(`${spec.title}: ${field.label} (optional)`);
                                    if (value !== null) {
                                      values[field.name] = value.trim();
                                    }
                                  }
                                  addConnection(kind, values);
                                }}
                                disabled={busy}
                              >
                                <Plus size={13} /> Add {spec.title}
                              </Button>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </Card>
            </FadeIn>
          </AnimatePresence>
        </TabsContent>

        {/* Queue Tab */}
        <TabsContent value="queue" className="mt-4 space-y-4">
          <AnimatePresence mode="wait">
            <FadeIn key="queue">
              <Card className="glass-strong p-4">
                <CardTitle className="flex items-center gap-2">
                  <Upload size={18} />
                  Queue & Videos
                </CardTitle>
                <CardDescription>{queue.length} video{queue.length === 1 ? "" : "s"} in queue</CardDescription>
                {queue.length === 0 ? (
                  <EmptyState
                    title="Queue is empty"
                    hint="Videos will appear here after scraping and description generation."
                  />
                ) : (
                  <div className="mt-4 space-y-2 max-h-[60vh] overflow-y-auto">
                    {queue.map((v) => (
                      <div key={v.id} className="glass rounded-xl p-3 flex items-start gap-3">
                        <div className="h-20 w-20 overflow-hidden rounded-lg flex-shrink-0">
                          <Thumbnail src={v.thumbnail_url} alt="" width={200} height={200} />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="truncate font-medium">{v.title || "Untitled"}</p>
                          <p className="text-xs text-muted">
                            Rank: {v.queue_rank} · {new Date(v.created_at).toLocaleDateString()}
                          </p>
                          {v.description && (
                            <p className="mt-1 text-xs line-clamp-2 text-muted">{v.description}</p>
                          )}
                        </div>
                        <ExternalLink
                          href={v.video_url}
                          className="text-muted hover:text-text"
                          size={16}
                        />
                      </div>
                    ))}
                  </div>
                )}
              </Card>
            </FadeIn>
          </AnimatePresence>
        </TabsContent>

        {/* Logs Tab */}
        <TabsContent value="logs" className="mt-4 space-y-4">
          <AnimatePresence mode="wait">
            <FadeIn key="logs">
              <Card className="glass-strong p-4">
                <CardTitle className="flex items-center gap-2">
                  <Logs size={18} />
                  Activity Logs
                </CardTitle>
                <CardDescription>Recent activity for this brand</CardDescription>
                <div className="mt-4 glass rounded-xl p-3 font-mono text-xs">
                  <p className="text-muted">Logs will appear here. Connect to Supabase Realtime or use the Logs API.</p>
                  <p className="text-muted">Run: <code>npx supabase functions logs</code> to see worker logs.</p>
                </div>
              </Card>
            </FadeIn>
          </AnimatePresence>
        </TabsContent>
      </Tabs>
    </div>
  );
}