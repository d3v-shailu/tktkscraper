# Architecture

ReelFlow is a three-part system that turns TikTok profiles into scheduled
cross-platform publishes. PostgreSQL (Supabase) is the single source of truth;
both the web app and the worker are stateless clients of it.

```
                       ┌──────────────────────────────────────────┐
                       │                Supabase                  │
                       │  Postgres + RLS · Auth · Storage         │
                       │                                          │
   ┌──────────┐        │  accounts · tiktok_profiles · videos     │
   │ Next.js  │◄──────►│  video_platform_status · connections     │
   │ web (Vercel)      │  activity_logs · runs · run_requests     │
   └──────────┘        └───────────────┬──────────────────────────┘
        dashboard,                     │ service-role polling
        auth, onboarding               ▼
   ┌──────────────────────────────────────────┐
   │            worker (Docker / Space / Render)│
   │  scrape ──► describe ──► upload            │
   └──────────────────────────────────────────┘
        │             │              │
      Apify      OpenRouter /     YouTube · Instagram
      scraper    NVIDIA NIM       Facebook (Graph APIs)
```

## Components

| Part | Stack | Role |
|---|---|---|
| `web/` | Next.js 15, React 19, Tailwind 4 | Landing page, Supabase auth, onboarding wizard, dashboard (queue, videos, connections, logs, billing, team), OAuth flows for Google/Meta, Stripe billing |
| `worker/` | Python 3.12, APScheduler, httpx | Four background cycles on a loop: scrape, describe, upload, plus connections/metrics/hygiene jobs |
| `supabase/` | SQL migrations | Schema, RLS policies, queue functions, leases, billing tables |
| `reelflowapp/` | Expo / React Native | Mobile companion (live Supabase mode + labelled demo mode) |

## Data flow

1. **Scrape** — for each account with an Apify token, every active TikTok
   profile whose interval is due is scraped via the configured Apify actor.
   New videos are inserted through the `enqueue_video` SQL function, which
   owns deduplication and queue-rank ordering.
2. **Describe** — queued videos without a title/description are sent to the
   user's chosen AI provider (OpenRouter or NVIDIA NIM) with the profile
   theme as context. Free-model discovery is served live from the provider
   catalogs.
3. **Upload** — when the account's posting window allows (daily cap +
   minimum gap in the account timezone), the next queued video is claimed
   atomically (`claim_next_upload` with worker leases + `SKIP LOCKED`),
   downloaded once with yt-dlp, then published to every enabled platform.
   Instagram requires a public URL, so the video is first hosted in the
   Supabase Storage bucket.

Every result lands in `video_platform_status` (per platform) and in the
`activity_logs` / `*_runs` tables that power the dashboard.

## The database owns the queue

All queue mechanics live in Postgres functions (`supabase/migrations/`),
not in application code:

- atomic claim with leases and stale-claim recovery,
- deferred-unique queue ranks so rebalancing is a single `UPDATE`,
- scheduling window computed per account timezone,
- retry and reset functions used by both the dashboard and the worker.

This keeps multi-worker deployments safe and makes the state inspectable
with plain SQL.

## Key modules

| Path | Purpose |
|---|---|
| `worker/reelflow_worker/scheduler.py` | scrape / describe / upload cycles |
| `worker/reelflow_worker/publishers/` | YouTube (chunked resumable), Facebook (Graph resumable + token rotation), Instagram (Reels), TikTok |
| `worker/reelflow_worker/apify.py` | tolerant Apify actor client |
| `worker/reelflow_worker/local_transcribe.py` | optional faster-whisper transcription |
| `web/src/app/api/` | route handlers (auth-scoped, service role only for cross-checks) |
| `web/src/lib/` | cipher (AES-256-GCM), env validation, oauth, billing |

See [security.md](security.md) for the threat model and credential handling.
