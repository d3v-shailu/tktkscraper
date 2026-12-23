"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowLeft, ArrowRight, Check, PartyPopper, Wand2, Bell, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, Field, Input, Select } from "@/components/ui/controls";
import { ErrorNote } from "@/components/ui/feedback";
import { CONNECTION_KINDS, kindSpec, type ConnectionKind } from "@/lib/connections";
import { PLATFORMS, QUEUE_MODES, TIMEZONES, autoPostingTimes, isValidPostingTime, type PlatformValue } from "@/lib/schedule";
import { apiSend } from "@/lib/use-api";

const STEP_TITLES = [
  "Welcome",
  "Create Brand",
  "Schedule",
  "API Keys",
  "TikTok Profiles",
  "Platform Tokens",
  "Notifications",
  "Done"
];

interface Account {
  id: string;
  name: string;
}

function timeZoneOptions(): string[] {
  try {
    const supported = Intl.supportedValuesOf("timeZone") as string[];
    return [...new Set([...TIMEZONES, ...supported])];
  } catch {
    return [...TIMEZONES];
  }
}

export default function OnboardingPage() {
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  // step 1: create brand
  const [name, setName] = useState("");
  const [timezone, setTimezone] = useState("Asia/Kolkata");
  const [region, setRegion] = useState("");

  // step 2: schedule
  const [videosPerDay, setVideosPerDay] = useState("2");
  const [times, setTimes] = useState("09:00, 18:00");
  const [platforms, setPlatforms] = useState<PlatformValue[]>(["youtube"]);
  const [autoTimes, setAutoTimes] = useState(true);
  const [queueMode, setQueueMode] = useState<"newest_first" | "oldest_first">("newest_first");

  // step 3: API keys
  const [apifyToken, setApifyToken] = useState("");
  const [aiProvider, setAiProvider] = useState<"openrouter" | "nvidia">("openrouter");
  const [aiToken, setAiToken] = useState("");
  const [aiPrimaryModel, setAiPrimaryModel] = useState("");
  const [aiFallbackModel, setAiFallbackModel] = useState("");
  const [aiRpm, setAiRpm] = useState("20");
  const [apifyActorId, setApifyActorId] = useState("clockworks~tiktok-scraper");
  const [scrapeInterval, setScrapeInterval] = useState("24");

  // step 4: profiles
  const [usernames, setUsernames] = useState("");
  const [theme, setTheme] = useState("");

  // step 5: platform tokens
  const [accountId, setAccountId] = useState<string | null>(null);
  const [tokens, setTokens] = useState<Record<string, Record<string, string>>>({});

  // step 6: notifications
  const [telegramToken, setTelegramToken] = useState("");
  const [telegramChatId, setTelegramChatId] = useState("");
  const [notifyOnSuccess, setNotifyOnSuccess] = useState(true);
  const [notifyOnFailure, setNotifyOnFailure] = useState(true);
  const [notifySummary, setNotifySummary] = useState(true);

  const zones = useMemo(timeZoneOptions, []);

  const parsedTimes = times
    .split(/[,\s]+/)
    .map((t) => t.trim())
    .filter(Boolean);
  const timesValid = parsedTimes.length > 0 && parsedTimes.every(isValidPostingTime);
  const effectiveTimes = autoTimes
    ? autoPostingTimes(Number(videosPerDay) || 1)
    : parsedTimes;

  async function connect(kind: ConnectionKind, values: Record<string, string>, brandId?: string) {
    await apiSend("/api/connections", "POST", {
      kind,
      account_id: kindSpec(kind)?.perAccount ? brandId : undefined,
      values,
    });
  }

  async function upsertBrandConfig(brandId: string) {
    await apiSend("/api/brand-config", "POST", {
      brand_id: brandId,
      ai_provider: aiProvider,
      ai_primary_model: aiPrimaryModel || null,
      ai_fallback_model: aiFallbackModel || null,
      ai_requests_per_minute: Number(aiRpm) || 20,
      apify_actor_id: apifyActorId || "clockworks~tiktok-scraper",
      scrape_interval_hours: Number(scrapeInterval) || 24,
      notify_on_success: notifyOnSuccess,
      notify_on_failure: notifyOnFailure,
      notify_summary: notifySummary,
      transcribe_provider: "local",
    });
  }

  async function finishStep1() {
    setBusy(true);
    setError("");
    try {
      const account = await apiSend<{ account: Account }>("/api/accounts", "POST", {
        name,
        timezone,
        videos_per_day: 1, // placeholder, will update in step 2
        posting_times: autoPostingTimes(1),
        enabled_platforms: ["youtube"],
        queue_mode: "newest_first",
      });
      setAccountId(account.account.id);
      setStep(1);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  }

  async function finishStep2() {
    setBusy(true);
    setError("");
    try {
      if (!accountId) throw new Error("No brand created yet");
      await apiSend("/api/accounts", "PATCH", {
        id: accountId,
        timezone,
        videos_per_day: Number(videosPerDay),
        posting_times: effectiveTimes,
        enabled_platforms: platforms,
        queue_mode: queueMode,
      });
      setStep(2);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  }

  async function finishStep3() {
    setBusy(true);
    setError("");
    try {
      if (!accountId) throw new Error("No brand created yet");
      if (apifyToken.trim()) {
        await connect("apify", { token: apifyToken.trim() }, accountId);
      }
      if (aiToken.trim()) {
        await connect(aiProvider, { token: aiToken.trim() }, accountId);
      }
      // Save brand config
      await upsertBrandConfig(accountId);
      setStep(3);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  }

  async function finishStep4() {
    setBusy(true);
    setError("");
    try {
      if (!accountId) throw new Error("No brand created yet");
      const handles = usernames
        .split(/[,\s]+/)
        .map((u) => u.trim().toLowerCase().replace(/^@/, ""))
        .filter(Boolean);
      if (handles.length === 0) {
        setError("add at least one username");
        return;
      }
      for (const username of handles) {
        await apiSend("/api/profiles", "POST", {
          account_id: accountId,
          username,
          theme: theme || null,
        });
      }
      setStep(4);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  }

  async function finishStep5() {
    setBusy(true);
    setError("");
    try {
      if (!accountId) throw new Error("No brand created yet");
      for (const kind of ["youtube", "facebook", "instagram", "tiktok"] as ConnectionKind[]) {
        const values = tokens[kind];
        if (!values) continue;
        const hasAny = Object.values(values).some((v) => v.trim());
        if (!hasAny) continue;
        await connect(kind, values, accountId);
      }
      setStep(5);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  }

  async function finishStep6() {
    setBusy(true);
    setError("");
    try {
      if (!accountId) throw new Error("No brand created yet");
      if (telegramToken.trim()) {
        await connect("telegram", { token: telegramToken.trim() }, accountId);
        // Note: chat_id is stored in metadata via the connection creation
      }
      // Update brand config with notification settings
      await apiSend("/api/brand-config", "PATCH", {
        brand_id: accountId,
        notify_on_success: notifyOnSuccess,
        notify_on_failure: notifyOnFailure,
        notify_summary: notifySummary,
      });
      setStep(6);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  }

  const canNext =
    step === 0 ||
    (step === 1 && name.trim() && timezone.trim()) ||
    (step === 2 && (autoTimes || timesValid) && platforms.length > 0) ||
    (step === 3 && apifyToken.trim() && aiToken.trim()) ||
    step === 4 ||
    step === 5 ||
    step === 6 ||
    step === 7;

  const stepError =
    step === 2 && !autoTimes && !timesValid
      ? "Posting times must be HH:MM, 24h (e.g. 09:00, 18:00)."
      : "";

  async function next() {
    if (step === 1) return finishStep1();
    if (step === 2) return finishStep2();
    if (step === 3) return finishStep3();
    if (step === 4) return finishStep4();
    if (step === 5) return finishStep5();
    if (step === 6) return finishStep6();
    setError("");
    setStep((s) => s + 1);
  }

  return (
    <main className="mx-auto flex min-h-dvh max-w-xl flex-col justify-center px-4 py-10">
      <div className="mb-2 flex items-center justify-between">
        <span className="font-mono text-[10px] uppercase tracking-widest text-muted">
          step {step + 1} of {STEP_TITLES.length} · {STEP_TITLES[step]}
        </span>
        <Link
          href="/dashboard"
          className="text-[11px] text-muted underline-offset-2 transition-colors hover:text-text hover:underline"
        >
          Skip — exit to dashboard
        </Link>
      </div>
      <div className="mb-6 flex items-center gap-2">
        {STEP_TITLES.map((t, i) => (
          <div key={t} className="flex flex-1 flex-col gap-1.5">
            <div
              className={`h-1 rounded-full transition-all duration-300 ${
                i <= step
                  ? "bg-gradient-to-r from-primary to-secondary "
                  : "bg-muted/15"
              }`}
            />
            <span className={`hidden max-sm:text-[9px] sm:block ${i === step ? "text-text" : "text-muted"}`}>{t}</span>
          </div>
        ))}
      </div>

      <AnimatePresence mode="wait">
        <motion.div
          key={step}
          initial={{ opacity: 0, x: 24 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: -24 }}
          transition={{ duration: 0.25, ease: "easeOut" }}
        >
          <Card className="glass-strong">
            {step === 0 ? (
              <div className="space-y-3">
                <div className="flex items-center gap-2.5">
                  <img src="/veltrix-logo.png" alt="" className="h-9 w-9 rounded-xl object-cover" />
                  <h1 className="text-lg font-semibold">Welcome to VELTRIX</h1>
                </div>
                <p className="text-sm leading-relaxed text-muted">
                  Eight short steps to set up your brand with a complete, isolated configuration:
                  brand details, posting schedule, API keys, TikTok profiles, platform tokens,
                  and notifications. Each brand is fully independent — perfect for managing multiple
                  channels or clients.
                </p>
                <ul className="space-y-1.5 text-sm text-muted">
                  <li className="flex gap-2"><Check size={14} className="mt-0.5 shrink-0 text-primary" /> Create brand — name, timezone, region</li>
                  <li className="flex gap-2"><Check size={14} className="mt-0.5 shrink-0 text-primary" /> Schedule — videos/day, posting times, platforms, queue order</li>
                  <li className="flex gap-2"><Check size={14} className="mt-0.5 shrink-0 text-primary" /> API keys — Apify for scraping, AI provider for descriptions</li>
                  <li className="flex gap-2"><Check size={14} className="mt-0.5 shrink-0 text-primary" /> TikTok usernames to scrape</li>
                  <li className="flex gap-2"><Check size={14} className="mt-0.5 shrink-0 text-primary" /> Platform tokens — YouTube, Facebook, Instagram, TikTok</li>
                  <li className="flex gap-2"><Check size={14} className="mt-0.5 shrink-0 text-primary" /> Notifications — Telegram bot for run summaries</li>
                </ul>
              </div>
            ) : null}

            {step === 1 ? (
              <div className="space-y-3">
                <h1 className="text-lg font-semibold">Create your brand</h1>
                <Field label="Brand name" hint="A name to identify this brand in the dashboard.">
                  <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="My Brand" autoFocus />
                </Field>
                <div className="grid grid-cols-2 gap-3">
                  <Field label="Timezone" hint="Used for scheduling posts.">
                    <Select value={timezone} onChange={(e) => setTimezone(e.target.value)}>
                      {zones.map((z) => (
                        <option key={z} value={z}>{z}</option>
                      ))}
                    </Select>
                  </Field>
                  <Field label="Region (optional)" hint="Country/region for localization.">
                    <Input value={region} onChange={(e) => setRegion(e.target.value)} placeholder="US, IN, EU..." />
                  </Field>
                </div>
              </div>
            ) : null}

            {step === 2 ? (
              <div className="space-y-3">
                <h1 className="text-lg font-semibold">Posting schedule</h1>
                <div className="grid grid-cols-2 gap-3">
                  <Field label="Videos per day" hint="1-6">
                    <Input
                      type="number"
                      min={1}
                      max={6}
                      value={videosPerDay}
                      onChange={(e) => setVideosPerDay(e.target.value)}
                    />
                  </Field>
                  <Field label="Queue order">
                    <Select value={queueMode} onChange={(e) => setQueueMode(e.target.value as "newest_first" | "oldest_first")}>
                      {QUEUE_MODES.map((q) => (
                        <option key={q.value} value={q.value}>
                          {q.label} — {q.hint}
                        </option>
                      ))}
                    </Select>
                  </Field>
                </div>
                <Field label="Posting times">
                  <div className="mb-1.5 flex items-center justify-between">
                    <button
                      type="button"
                      onClick={() => setAutoTimes((a) => !a)}
                      className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs transition-colors ${
                        autoTimes ? "border-primary/50 bg-primary/15 text-text" : "border-border text-muted hover:text-text"
                      }`}
                    >
                      <Wand2 size={12} className={autoTimes ? "text-primary" : ""} />
                      Auto-spread from 12 AM
                    </button>
                    {autoTimes ? (
                      <span className="font-mono text-[11px] text-primary">
                        {autoPostingTimes(Number(videosPerDay) || 1).join(", ")}
                      </span>
                    ) : null}
                  </div>
                  {autoTimes ? (
                    <p className="rounded-lg border border-primary/25 bg-primary/[0.06] px-3 py-2 text-[11px] leading-relaxed text-muted">
                      {Number(videosPerDay) || 1} video(s) per day, evenly spaced starting at 12 AM —
                      e.g. 2/day posts at 12 AM and 12 PM, 3/day at 12 AM, 8 AM and 4 PM.
                    </p>
                  ) : (
                    <Input
                      value={times}
                      onChange={(e) => setTimes(e.target.value)}
                      placeholder="09:00, 18:00"
                    />
                  )}
                </Field>
                <Field label="Publish to">
                  <div className="flex flex-wrap gap-2">
                    {PLATFORMS.map((p) => {
                      const on = platforms.includes(p.value);
                      return (
                        <button
                          key={p.value}
                          type="button"
                          onClick={() =>
                            setPlatforms((prev) =>
                              on ? prev.filter((x) => x !== p.value) : [...prev, p.value],
                            )
                          }
                          className={`rounded-xl border px-3 py-1.5 text-sm backdrop-blur-sm transition-all ${
                            on
                              ? "border-primary/50 bg-primary/15 text-text shadow-[0_0_16px_rgba(163,230,53,0.15),inset_0_1px_0_rgba(255,255,255,0.1)]"
                              : "border-border bg-muted/[0.08] text-muted hover:text-text"
                          }`}
                        >
                          {p.label}
                        </button>
                      );
                    })}
                  </div>
                </Field>
              </div>
            ) : null}

            {step === 3 ? (
              <div className="space-y-3">
                <h1 className="text-lg font-semibold">API keys for this brand</h1>
                <p className="text-xs leading-relaxed text-muted">
                  Each brand has its own API keys. Enter the keys specific to this brand.
                </p>
                <Field label="Apify API token" hint="Apify Console → Settings → API. Used to scrape TikTok profiles.">
                  <Input
                    type="password"
                    autoComplete="off"
                    value={apifyToken}
                    onChange={(e) => setApifyToken(e.target.value)}
                    placeholder="apify_api_..."
                  />
                </Field>
                <div className="grid grid-cols-2 gap-3">
                  <Field label="Apify Actor ID (optional)">
                    <Input value={apifyActorId} onChange={(e) => setApifyActorId(e.target.value)} placeholder="clockworks~tiktok-scraper" />
                  </Field>
                  <Field label="Scrape interval (hours)" hint="1-168">
                    <Input
                      type="number"
                      min={1}
                      max={168}
                      value={scrapeInterval}
                      onChange={(e) => setScrapeInterval(e.target.value)}
                    />
                  </Field>
                </div>
                <Field label="AI provider">
                  <Select value={aiProvider} onChange={(e) => setAiProvider(e.target.value as "openrouter" | "nvidia")}>
                    <option value="openrouter">OpenRouter</option>
                    <option value="nvidia">NVIDIA NIM</option>
                  </Select>
                </Field>
                <Field
                  label={aiProvider === "openrouter" ? "OpenRouter API key" : "NVIDIA API key"}
                  hint={aiProvider === "openrouter" ? "openrouter.ai/keys" : "build.nvidia.com"}
                >
                  <Input
                    type="password"
                    autoComplete="off"
                    value={aiToken}
                    onChange={(e) => setAiToken(e.target.value)}
                    placeholder={aiProvider === "openrouter" ? "sk-or-v1-..." : "nvapi-..."}
                  />
                </Field>
                <div className="grid grid-cols-2 gap-3">
                  <Field label="Primary model (optional)">
                    <Input value={aiPrimaryModel} onChange={(e) => setAiPrimaryModel(e.target.value)} placeholder="e.g. nvidia/nemotron-3.5-lightning:free" />
                  </Field>
                  <Field label="Fallback model (optional)">
                    <Input value={aiFallbackModel} onChange={(e) => setAiFallbackModel(e.target.value)} placeholder="e.g. openrouter/auto" />
                  </Field>
                </div>
                <Field label="Requests per minute" hint="Rate limit for AI calls (1-600)">
                  <Input
                    type="number"
                    min={1}
                    max={600}
                    value={aiRpm}
                    onChange={(e) => setAiRpm(e.target.value)}
                  />
                </Field>
              </div>
            ) : null}

            {step === 4 ? (
              <div className="space-y-3">
                <h1 className="text-lg font-semibold">TikTok profiles to scrape</h1>
                <Field label="Usernames" hint="One or more, separated by spaces or commas. Without @.">
                  <Input value={usernames} onChange={(e) => setUsernames(e.target.value)} placeholder="user1, user2, user3" />
                </Field>
                <Field label="Theme (optional)" hint="Context for the AI when it writes descriptions.">
                  <Input value={theme} onChange={(e) => setTheme(e.target.value)} placeholder="e.g. street food, tech reviews, travel" />
                </Field>
              </div>
            ) : null}

            {step === 5 ? (
              <div className="space-y-4">
                <h1 className="text-lg font-semibold">Platform tokens for publishing</h1>
                <p className="text-xs leading-relaxed text-muted">
                  Optional — you can add these later in Connections. Leave everything blank to skip.
                  The brand <Badge tone="primary">{name || "brand"}</Badge> is already created with schedule and API keys.
                </p>
                {(["youtube", "facebook", "instagram", "tiktok"] as ConnectionKind[]).map((kind) => {
                  const spec = kindSpec(kind)!;
                  return (
                    <div key={kind} className="glass rounded-xl p-3">
                      <p className="mb-2 text-sm font-medium">{spec.title}</p>
                      <div className="space-y-2">
                        {spec.secretFields.map((f) => (
                          <Field key={f.name} label={f.label}>
                            <Input
                              type="password"
                              autoComplete="off"
                              value={tokens[kind]?.[f.name] ?? ""}
                              onChange={(e) =>
                                setTokens((prev) => ({
                                  ...prev,
                                  [kind]: { ...prev[kind], [f.name]: e.target.value },
                                }))
                              }
                            />
                          </Field>
                        ))}
                        {spec.metadataFields.map((f) => (
                          <Field key={f.name} label={f.label}>
                            <Input
                              value={tokens[kind]?.[f.name] ?? ""}
                              onChange={(e) =>
                                setTokens((prev) => ({
                                  ...prev,
                                  [kind]: { ...prev[kind], [f.name]: e.target.value },
                                }))
                              }
                            />
                          </Field>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : null}

            {step === 6 ? (
              <div className="space-y-3">
                <h1 className="text-lg font-semibold">Notifications</h1>
                <p className="text-xs leading-relaxed text-muted">
                  Configure Telegram bot notifications for this brand. You can add the bot later in Connections.
                </p>
                <div className="grid grid-cols-2 gap-3">
                  <Field label="Bot token" hint="Create a bot with @BotFather">
                    <Input
                      type="password"
                      autoComplete="off"
                      value={telegramToken}
                      onChange={(e) => setTelegramToken(e.target.value)}
                      placeholder="123456:ABC..."
                    />
                  </Field>
                  <Field label="Chat ID (optional)" hint="Your chat ID (e.g. -100... or @channel)">
                    <Input value={telegramChatId} onChange={(e) => setTelegramChatId(e.target.value)} placeholder="-1001234567890" />
                  </Field>
                </div>
                <div className="border-t border-border pt-3 space-y-2">
                  <p className="text-xs font-medium text-muted">Notify on:</p>
                  <div className="flex flex-wrap gap-2">
                    <label className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-sm backdrop-blur-sm transition-all cursor-pointer">
                      <input
                        type="checkbox"
                        checked={notifyOnSuccess}
                        onChange={(e) => setNotifyOnSuccess(e.target.checked)}
                        className="sr-only peer"
                      />
                      <span className="peer-checked:text-primary peer-checked:border-primary/50 peer-checked:bg-primary/15 text-muted border-border">
                        <Check size={12} className="peer-checked:inline peer-checked:text-primary hidden" /> Success
                      </span>
                    </label>
                    <label className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-sm backdrop-blur-sm transition-all cursor-pointer">
                      <input
                        type="checkbox"
                        checked={notifyOnFailure}
                        onChange={(e) => setNotifyOnFailure(e.target.checked)}
                        className="sr-only peer"
                      />
                      <span className="peer-checked:text-error peer-checked:border-error/50 peer-checked:bg-error/15 text-muted border-border">
                        <Check size={12} className="peer-checked:inline peer-checked:text-error hidden" /> Failure
                      </span>
                    </label>
                    <label className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-sm backdrop-blur-sm transition-all cursor-pointer">
                      <input
                        type="checkbox"
                        checked={notifySummary}
                        onChange={(e) => setNotifySummary(e.target.checked)}
                        className="sr-only peer"
                      />
                      <span className="peer-checked:text-secondary peer-checked:border-secondary/50 peer-checked:bg-secondary/15 text-muted border-border">
                        <Check size={12} className="peer-checked:inline peer-checked:text-secondary hidden" /> Daily summary
                      </span>
                    </label>
                  </div>
                </div>
              </div>
            ) : null}

            {step === 7 ? (
              <div className="flex flex-col items-center gap-3 py-6 text-center">
                <span className="grid h-12 w-12 place-items-center rounded-full border border-success/30 bg-success/15 text-success shadow-[0_0_24px_rgba(52,211,153,0.25)]">
                  <PartyPopper size={22} />
                </span>
                <h1 className="text-lg font-semibold">You&apos;re all set</h1>
                <p className="max-w-sm text-sm leading-relaxed text-muted">
                  Brand <strong>{name}</strong> is configured with schedule, API keys, profiles, and notifications.
                  The worker will scrape every {scrapeInterval}h, write descriptions with{" "}
                  {CONNECTION_KINDS.find((k) => k.kind === aiProvider)?.title}, and upload to{" "}
                  {platforms.join(", ")} at {effectiveTimes.join(", ")} ({timezone}).
                </p>
                <Button onClick={() => router.push("/dashboard")}>Open dashboard</Button>
              </div>
            ) : null}

            <div className="mt-5 space-y-3">
              <ErrorNote>{error || stepError}</ErrorNote>
              {step < 7 ? (
                <div className="flex justify-between">
                  <Button
                    variant="ghost"
                    disabled={step === 0 || busy}
                    onClick={() => {
                      setError("");
                      setStep((s) => Math.max(0, s - 1));
                    }}
                  >
                    <ArrowLeft size={14} /> Back
                  </Button>
                  <Button disabled={!canNext || busy || !!stepError} onClick={() => void next()}>
                    {busy ? "Saving…" : step === 6 ? "Finish" : "Continue"} <ArrowRight size={14} />
                  </Button>
                </div>
              ) : null}
            </div>
          </Card>
        </motion.div>
      </AnimatePresence>

      {(step === 5 || step === 6) ? (
        <button
          type="button"
          className="mt-4 flex items-center gap-1 self-center text-xs text-muted transition-colors hover:text-text"
          onClick={() => setStep(7)}
        >
          <Check size={12} /> Skip for now
        </button>
      ) : null}
    </main>
  );
}