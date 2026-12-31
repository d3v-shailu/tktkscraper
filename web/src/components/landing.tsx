"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { motion, useReducedMotion, useScroll, useSpring } from "framer-motion";
import {
  ArrowRight,
  ArrowUpRight,
  CheckCircle2,
  Clapperboard,
  Cloud,
  KeyRound,
  Lock,
  Play,
  Sparkles,
} from "lucide-react";
import { FadeIn } from "@/components/ui/feedback";
import { compactNumber } from "@/lib/format";
import { ThemeToggle, useTheme } from "@/components/theme-provider";
import { TiltCard } from "@/components/ui/glass";
import { FacebookIcon, InstagramIcon, YoutubeIcon } from "@/components/ui/brand-icons";

const HeroScene = dynamic(() => import("@/components/ui/hero-scene"), {
  ssr: false,
  loading: () => null,
});

/** Scene colors per theme. */
import type { SceneColors } from "@/components/ui/hero-scene";

const SCENE_COLORS: Record<"lunar" | "solar", SceneColors> = {
  lunar: { accent: "#ffb020", accent2: "#f59e0b", accent3: "#ffc24b" },
  solar: { accent: "#f59e0b", accent2: "#d97706", accent3: "#f7a81b" },
};

const rise = {
  hidden: { opacity: 0, y: 24 },
  show: (i: number) => ({
    opacity: 1,
    y: 0,
    transition: { duration: 0.55, delay: 0.08 * i, ease: [0.21, 0.6, 0.35, 1] as const },
  }),
};

function ScrollProgress() {
  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, { stiffness: 140, damping: 26, mass: 0.3 });
  return <motion.div aria-hidden className="scroll-progress" style={{ scaleX }} />;
}

/* ------------------------------------------------ product mock — fake queue -- */

const MOCK_ROWS = [
  { t: "morning routine that rewired my focus", s: "uploaded", p: "YT · IG · FB" },
  { t: "3 camera tricks every creator steals", s: "queued", p: "—", dim: true },
  { t: "why your edits feel slow (fix in 10s)", s: "queued", p: "—", dim: true },
  { t: "the posting schedule nobody talks about", s: "uploading", p: "YT", dim: true },
];

function ProductMock() {
  return (
    <div className="glass-strong relative overflow-hidden rounded-2xl text-left">
      <div className="flex items-center justify-between border-b border-border/60 px-4 py-2.5">
        <div className="flex items-center gap-2">
          <span className="h-2.5 w-2.5 rounded-full bg-error/70" />
          <span className="h-2.5 w-2.5 rounded-full bg-accent/70" />
          <span className="h-2.5 w-2.5 rounded-full bg-success/70" />
        </div>
        <span className="font-mono text-[10px] uppercase tracking-widest text-muted">veltrix · queue</span>
        <span className="font-mono text-[10px] text-accent">live</span>
      </div>
      <div className="divide-y divide-border/60">
        {MOCK_ROWS.map((r, i) => (
          <motion.div
            key={r.t}
            initial={{ opacity: 0, x: -12 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true }}
            transition={{ delay: 0.5 + i * 0.15, duration: 0.4 }}
            className="flex items-center gap-3 px-4 py-3"
          >
            <span className={`grid h-7 w-7 shrink-0 place-items-center rounded-lg border ${r.dim ? "border-border text-muted" : "border-accent/40 bg-accent/10 text-accent"}`}>
              <Clapperboard size={12} />
            </span>
            <span className={`min-w-0 flex-1 truncate text-sm ${r.dim ? "text-muted" : "text-text"}`}>{r.t}</span>
            <span className="hidden font-mono text-[10px] text-muted sm:block">{r.p}</span>
            <span
              className={`rounded-full border px-2 py-0.5 font-mono text-[10px] ${
                r.s === "uploaded"
                  ? "border-success/30 bg-success/10 text-success"
                  : r.s === "uploading"
                    ? "border-secondary/30 bg-secondary/10 text-secondary"
                    : "border-border text-muted"
              }`}
            >
              {r.s}
            </span>
          </motion.div>
        ))}
      </div>
      <div className="flex items-center justify-between border-t border-border/60 px-4 py-2.5 font-mono text-[10px] text-muted">
        <span>worker · scrape → describe → publish</span>
        <span className="flex items-center gap-1.5">
          <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-accent" />
          next window 14:00 IST
        </span>
      </div>
    </div>
  );
}

/* ----------------------------------------------------------------- content -- */

const PIPELINE = [
  {
    n: "01",
    icon: Clapperboard,
    title: "Scrape on schedule",
    body: "Each active TikTok profile is scraped via your Apify actor when it comes due. New videos are deduplicated and enqueued by the database.",
  },
  {
    n: "02",
    icon: Sparkles,
    title: "Describe with AI",
    body: "Your chosen model writes a title and description per video, following each profile's theme and your rate limit. Fallback model included.",
  },
  {
    n: "03",
    icon: Play,
    title: "Publish everywhere",
    body: "When the account's window opens — daily cap, minimum gap, right timezone — the video is downloaded once and pushed to every enabled platform.",
  },
];

const FEATURES = [
  { icon: KeyRound, title: "Bring your own keys", body: "Apify, OpenRouter or NVIDIA, and your own platform tokens. Nothing is shared, nothing is pooled." },
  { icon: Lock, title: "Encrypted at rest", body: "Every token is sealed with AES-256-GCM, bound to its own row id. Keys rotate without downtime." },
  { icon: Cloud, title: "Supabase inside", body: "Auth, database with row-level security and storage — one project, no extra servers to run." },
  { icon: CheckCircle2, title: "Smart queue", body: "Daily caps, minimum gaps and timezones enforced atomically in SQL — not in someone's cron job." },
] as const;

const MARQUEE = [
  "YouTube", "Instagram", "Facebook", "TikTok", "Apify",
  "OpenRouter", "NVIDIA NIM", "Supabase", "Telegram", "Stripe",
];

function Marquee() {
  const items = [...MARQUEE, ...MARQUEE];
  return (
    <div className="marquee mx-auto max-w-5xl" aria-hidden>
      <div className="marquee-track items-center gap-3 pr-3">
        {items.map((name, i) => (
          <span key={`${name}-${i}`} className="glass-chip flex items-center gap-2 whitespace-nowrap rounded-full px-4 py-1.5 font-mono text-[11px] text-muted">
            <span className="h-1 w-1 rounded-full bg-accent/70" />
            {name}
          </span>
        ))}
      </div>
    </div>
  );
}

/* ------------------------------------------------------- live status strip -- */

interface PublicStatus {
  database: string;
  worker_seen_seconds: number | null;
  totals?: { videos?: number; uploads?: number } | null;
}

function LiveStats() {
  const [status, setStatus] = useState<PublicStatus | null>(null);
  useEffect(() => {
    let cancelled = false;
    fetch("/api/status", { cache: "no-store" })
      .then((r) => r.json() as Promise<PublicStatus>)
      .then((s) => {
        if (!cancelled) setStatus(s);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  const workerLive = status?.worker_seen_seconds !== null && (status?.worker_seen_seconds ?? Infinity) < 900;
  const stats: { label: string; value: string }[] = [
    { label: "videos processed", value: status?.totals?.videos != null ? compactNumber(status.totals.videos) : "—" },
    { label: "posts published", value: status?.totals?.uploads != null ? compactNumber(status.totals.uploads) : "—" },
    { label: "worker", value: status === null ? "…" : workerLive ? "live" : "idle" },
    { label: "database", value: status === null ? "…" : status.database === "ok" ? "healthy" : "down" },
  ];
  return (
    <section aria-label="Live platform stats" className="mx-auto max-w-6xl px-6 pb-4">
      <FadeIn>
        <div className="glass mx-auto grid max-w-4xl grid-cols-2 gap-px overflow-hidden rounded-2xl border border-border bg-divider sm:grid-cols-4">
          {stats.map((s) => (
            <div key={s.label} className="bg-bg px-5 py-4 text-center">
              <p
                className={`text-xl font-semibold tracking-tight tabular-nums ${
                  s.label === "worker" && workerLive ? "text-success" : ""
                }`}
              >
                {s.value}
              </p>
              <p className="mt-0.5 font-mono text-[10px] uppercase tracking-widest text-muted">{s.label}</p>
            </div>
          ))}
        </div>
      </FadeIn>
    </section>
  );
}

export default function Landing({ loggedIn }: { loggedIn: boolean }) {
  const reduce = useReducedMotion();
  const { resolvedMode } = useTheme();
  return (
    <main className="hero-surface relative min-h-dvh overflow-hidden">
      <ScrollProgress />

      <div aria-hidden className="pointer-events-none absolute inset-0 -z-[5]">
        <div className="hero-glow absolute inset-0" />
        <div className="aurora-grid absolute inset-0 opacity-60" />
        <div className="absolute left-[-10%] top-[-20%] h-[420px] w-[420px] rounded-full bg-gold/[0.07] blur-3xl" />
        <div className="absolute right-[-15%] top-[30%] h-[380px] w-[380px] rounded-full bg-gold-ink/[0.05] blur-3xl" />
      </div>

      {/* nav */}
      <FadeIn className="sticky top-0 z-40">
        <nav className="glass-strong glass-sheen mx-auto mt-4 flex max-w-6xl items-center justify-between rounded-2xl px-5 py-3">
          <Link href="/" className="flex items-center gap-2.5 text-lg font-semibold tracking-tight">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/veltrix-logo.png" alt="VELTRIX logo" className="h-8 w-8 rounded-xl object-cover shadow-md" />
            VELTRIX
          </Link>
          <div className="flex items-center gap-3 sm:gap-5">
            <a href="#how" className="hidden text-sm text-muted transition-colors hover:text-text sm:block">How it works</a>
            <a href="#features" className="hidden text-sm text-muted transition-colors hover:text-text sm:block">Features</a>
            <Link href="/docs" className="hidden text-sm text-muted transition-colors hover:text-text sm:block">Docs</Link>
            <ThemeToggle />
            <Link
              href={loggedIn ? "/dashboard" : "/login"}
              className="btn-glass inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-sm"
            >
              {loggedIn ? "Open dashboard" : "Sign in"}
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </nav>
      </FadeIn>

      {/* ------------------------------------------------------------- hero -- */}
      <section className="relative mx-auto max-w-6xl px-6 pb-16 pt-16 sm:pt-24">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 -z-[1] opacity-50 [mask-image:radial-gradient(ellipse_70%_60%_at_60%_30%,black,transparent)]"
        >
          <HeroScene colors={SCENE_COLORS[resolvedMode]} />
        </div>

        <div className="grid items-center gap-14 lg:grid-cols-[1.05fr_0.95fr]">
          {/* left: copy */}
          <div className="min-w-0">
            <motion.div variants={rise} initial="hidden" animate="show" custom={0}>
              <span className="glass-chip inline-flex items-center gap-2 rounded-full px-4 py-1.5 font-mono text-[11px] tracking-wide text-muted-strong">
                <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-gold" />
                OPEN SOURCE · SELF-HOSTED · BYO KEYS
              </span>
            </motion.div>
            <motion.h1
              variants={rise}
              initial="hidden"
              animate="show"
              custom={1}
              className="mt-7 text-5xl font-semibold leading-[1.02] tracking-tighter sm:text-6xl"
            >
              TikTok profiles in.
              <br />
              <span className="text-gradient">Scheduled posts out.</span>
            </motion.h1>
            <motion.p
              variants={rise}
              initial="hidden"
              animate="show"
              custom={2}
              className="mt-6 max-w-lg text-base leading-relaxed text-muted sm:text-lg"
            >
              VELTRIX scrapes the profiles you follow, writes titles and descriptions with AI,
              and publishes to YouTube, Instagram and Facebook on a schedule you control.
            </motion.p>
            <motion.div
              variants={rise}
              initial="hidden"
              animate="show"
              custom={3}
              className="mt-9 flex flex-wrap items-center gap-3"
            >
              <Link
                href={loggedIn ? "/dashboard" : "/login"}
                className="btn-glass group inline-flex items-center gap-2 rounded-lg px-6 py-3 text-sm"
              >
                {loggedIn ? "Open dashboard" : "Start free"}
                <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
              </Link>
              <a
                href="#how"
                className="btn-glass-soft inline-flex items-center gap-2 rounded-lg px-6 py-3 text-sm font-medium"
              >
                See how it works
                <ArrowUpRight className="h-4 w-4" />
              </a>
            </motion.div>
            <motion.p
              variants={rise}
              initial="hidden"
              animate="show"
              custom={4}
              className="mt-8 font-mono text-[10px] leading-relaxed tracking-widest text-muted uppercase [text-wrap:balance] sm:text-[11px]"
            >
              SQL-owned queue · AES-256-GCM · your own Supabase
            </motion.p>
          </div>

          {/* right: product mock */}
          <motion.div
            initial={{ opacity: 0, y: 40 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, delay: 0.4, ease: [0.21, 0.6, 0.35, 1] }}
            className="relative min-w-0"
          >
            <div aria-hidden className="absolute -inset-6 rounded-3xl bg-gold/[0.08] blur-2xl" />
            <div className={reduce ? "" : "float-slow"}>
              <ProductMock />
            </div>
          </motion.div>
        </div>

        <div className="mt-20">
          <Marquee />
        </div>
      </section>

      {/* -------------------------------------------------- live stats strip -- */}
      <LiveStats />

      {/* --------------------------------------------------- how: editorial rows -- */}
      <section id="how" className="mx-auto max-w-6xl scroll-mt-24 px-6 py-24">
        <FadeIn>
          <p className="kicker">How it works</p>
          <h2 className="mt-3 max-w-lg text-3xl font-semibold tracking-tight sm:text-4xl">
            Three cycles. <span className="text-gradient">Zero babysitting.</span>
          </h2>
          <p className="mt-4 max-w-xl text-sm text-muted">
            The worker runs scrape → describe → upload on a loop. The database owns the queue,
            the caps and the retries.
          </p>
        </FadeIn>
        <div className="mt-12 border-t border-border">
          {PIPELINE.map((s, i) => {
            const Icon = s.icon;
            return (
              <motion.div
                key={s.n}
                variants={rise}
                initial="hidden"
                whileInView="show"
                viewport={{ once: true, margin: "-80px" }}
                custom={i}
                className="group grid gap-4 border-b border-border py-8 transition-colors sm:grid-cols-[90px_1fr_2fr] sm:items-start"
              >
                <span className="font-mono text-3xl font-semibold text-faint transition-colors group-hover:text-accent/60">
                  {s.n}
                </span>
                <span className="flex items-center gap-3 text-lg font-semibold">
                  <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg border border-border text-muted transition-colors group-hover:border-accent/40 group-hover:text-accent">
                    <Icon size={15} />
                  </span>
                  {s.title}
                </span>
                <p className="text-sm leading-relaxed text-muted">{s.body}</p>
              </motion.div>
            );
          })}
        </div>
      </section>

      {/* -------------------------------------------------- features: hairlines -- */}
      <section id="features" className="mx-auto max-w-6xl scroll-mt-24 px-6 py-10">
        <FadeIn>
          <p className="kicker">Why VELTRIX</p>
          <h2 className="mt-3 text-3xl font-semibold tracking-tight sm:text-4xl">
            Boring where it counts.
          </h2>
        </FadeIn>
        <div className="mt-12 grid gap-px overflow-hidden rounded-2xl border border-border bg-divider sm:grid-cols-2">
          {FEATURES.map((f, i) => {
            const Icon = f.icon;
            return (
              <motion.div
                key={f.title}
                variants={rise}
                initial="hidden"
                whileInView="show"
                viewport={{ once: true, margin: "-60px" }}
                custom={i}
                className="group bg-bg p-6 transition-colors hover:bg-surface"
              >
                <span className="grid h-9 w-9 place-items-center rounded-lg border border-border text-accent transition-colors group-hover:border-accent/40">
                  <Icon className="h-4 w-4" />
                </span>
                <h3 className="mt-4 text-sm font-semibold">{f.title}</h3>
                <p className="mt-1.5 text-xs leading-relaxed text-muted">{f.body}</p>
              </motion.div>
            );
          })}
        </div>
      </section>

      {/* ------------------------------------------------------------- CTA -- */}
      <section className="mx-auto max-w-6xl px-6 pb-24 pt-16">
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-80px" }}
          transition={{ duration: 0.6 }}
          className="glass-strong glass-ring relative overflow-hidden rounded-2xl p-12 text-center sm:p-16"
        >
          <div className="relative">
            <p className="kicker">Get started</p>
            <h2 className="mx-auto mt-4 max-w-xl text-3xl font-semibold tracking-tight sm:text-4xl">
              Your content, on schedule, everywhere.
            </h2>
            <p className="mx-auto mt-4 max-w-md text-sm text-muted">
              Set it up once — profiles, themes, posting windows — and let the worker do the rest.
            </p>

            {/* free-forever pricing */}
            <div className="glass mx-auto mt-8 max-w-sm rounded-2xl p-5 text-left">
              <div className="flex items-baseline justify-between">
                <p className="text-sm font-semibold">Open source</p>
                <p className="text-3xl font-semibold tracking-tight">
                  $0<span className="text-sm font-normal text-muted">/forever</span>
                </p>
              </div>
              <ul className="mt-3 space-y-1.5 text-xs text-muted">
                {["Unlimited brands & profiles", "All platforms included", "Your own API keys — you pay providers directly", "Self-hosted or one-click deploy"].map((line) => (
                  <li key={line} className="flex items-center gap-2">
                    <CheckCircle2 size={12} className="shrink-0 text-success" aria-hidden /> {line}
                  </li>
                ))}
              </ul>
            </div>

            <Link
              href={loggedIn ? "/dashboard" : "/login"}
              className="btn-glass mt-8 inline-flex items-center gap-2 rounded-lg px-6 py-3 text-sm"
            >
              {loggedIn ? "Open dashboard" : "Sign in to get started"}
              <ArrowRight className="h-4 w-4" />
            </Link>
            <div className="mt-10 flex items-center justify-center gap-6 text-muted">
              <YoutubeIcon className="h-5 w-5" />
              <InstagramIcon className="h-5 w-5" />
              <FacebookIcon className="h-5 w-5" />
            </div>
          </div>
        </motion.div>
      </section>

      {/* ---------------------------------------------------------- footer -- */}
      <footer className="border-t border-border/60">
        <div className="mx-auto grid max-w-6xl gap-8 px-6 py-10 sm:grid-cols-3">
          <div>
            <span className="flex items-center gap-2 text-sm font-semibold tracking-tight">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/veltrix-logo.png" alt="" className="h-7 w-7 rounded-lg object-cover" />
              VELTRIX
            </span>
            <p className="mt-3 max-w-xs text-xs leading-relaxed text-muted">
              Open-source short-video publishing automation. MIT licensed — bring your own keys, keep your data.
            </p>
          </div>
          <div className="text-sm">
            <p className="kicker">Product</p>
            <div className="mt-3 flex flex-col gap-2">
              <a href="#how" className="text-muted transition-colors hover:text-text">How it works</a>
              <a href="#features" className="text-muted transition-colors hover:text-text">Features</a>
              <Link href="/status" className="text-muted transition-colors hover:text-text">System status</Link>
            </div>
          </div>
          <div className="text-sm">
            <p className="kicker">Resources</p>
            <div className="mt-3 flex flex-col gap-2">
              <Link href="/docs" className="text-accent transition-colors hover:underline">API keys &amp; credentials</Link>
              <Link href="/legal/privacy" className="text-muted transition-colors hover:text-text">Privacy policy</Link>
              <Link href="/legal/terms" className="text-muted transition-colors hover:text-text">Terms of service</Link>
            </div>
          </div>
        </div>
        <div className="border-t border-border/60 py-5 text-center text-[11px] text-muted">
          © {new Date().getFullYear()} VELTRIX · bring your own keys, keep your data
        </div>
      </footer>
    </main>
  );
}
