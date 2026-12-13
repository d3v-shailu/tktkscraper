<div align="center">

# ReelFlow

**Scrape TikTok profiles, write titles & descriptions with AI, and publish to
YouTube, Instagram and Facebook — on a schedule, from your own infrastructure.**

[![CI](https://github.com/d3v-shailu/TikTokUploader/actions/workflows/ci.yml/badge.svg)](../../actions)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![Next.js 15](https://img.shields.io/badge/Next.js-15-black)](https://nextjs.org)
[![Python 3.12](https://img.shields.io/badge/Python-3.12-3776AB)](https://www.python.org)

</div>

ReelFlow is a self-hosted content automation platform. You connect your TikTok
profiles, an AI provider and your publishing accounts — ReelFlow handles the
rest: deduplication, queueing, AI metadata, scheduling windows and multi-platform
publishing, with a full dashboard to run and observe it.

**Bring your own keys.** Supabase, Apify, OpenRouter or NVIDIA NIM, your own
platform tokens — nothing is shared, nothing is pooled, and every secret is
encrypted at rest with AES-256-GCM.

---

## ✨ Features

- **Scheduled scraping** — TikTok profiles scraped on your interval via your
  Apify actor, deduplicated and queued by the database
- **AI descriptions** — titles & descriptions from OpenRouter or NVIDIA NIM,
  with a live free-model picker, per-profile themes and a fallback model
- **Multi-platform publishing** — YouTube (resumable, chunked), Facebook
  (Graph resumable + automatic token rotation), Instagram Reels, TikTok
- **Scheduling that owns itself** — daily caps, minimum gaps and timezones
  enforced atomically in SQL, safe with multiple workers
- **Full dashboard** — overview with live stats, queue with platform toggles
  and bulk actions, video library with thumbnails, connections, activity logs,
  team, billing
- **Optional transcription** — local speech-to-text via faster-whisper to
  improve AI descriptions
- **Notifications** — Telegram digests for runs, failures and scrapes
- **Mobile companion** — Expo/React Native app (`reelflowapp/`)

## 🏗️ Architecture

```
   ┌──────────┐        ┌──────────────────────────────────────────┐
   │ Next.js  │◄──────►│        Supabase (Postgres + RLS)         │
   │  web     │        │  videos · queue · connections · logs     │
   └──────────┘        └───────────────────┬──────────────────────┘
                                           │ service-role polling
   ┌───────────────────────────────────────▼──────────────────────┐
   │                worker  (scrape → describe → upload)          │
   └───────┬────────────────┬─────────────────────┬───────────────┘
         Apify          OpenRouter /          YouTube · Instagram
         scraper        NVIDIA NIM            Facebook (Graph APIs)
```

The database owns the queue — claiming, leases, deduplication, retries and
scheduling windows all live in Postgres functions, so multi-worker deployments
stay correct and the state is inspectable with plain SQL.

Read more: [architecture](docs/architecture.md) · [security model](docs/security.md)

## 🚀 Quick start

### 1. Create a Supabase project

Cloud or local (`supabase start`). Then apply the schema — paste
`supabase/bundle.sql` into the SQL editor, or run `supabase/migrations/` in
order.

### 2. Create the storage bucket

Supabase → Storage → new **public** bucket named `videos` (or set
`STORAGE_BUCKET`). Instagram publishing needs it to host videos at a public
URL.

### 3. Configure

```bash
cp .env.example .env
openssl rand -base64 32      # → ENCRYPTION_KEY (back this up!)
```

Fill `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` from
*Project Settings → API*. Full reference: [CONFIGURATION.md](CONFIGURATION.md).

### 4. Run

```bash
docker compose up --build
```

Web: http://localhost:3000 · worker health: http://127.0.0.1:8080/readyz

Verify without Docker:

```bash
cd worker && pip install -e ".[dev]" && python -m reelflow_worker doctor
```

## ☁️ Deployment

| Part | Options |
|---|---|
| Web | Vercel (set the env vars from `.env.example`, `NEXT_PUBLIC_APP_URL` = your URL) |
| Worker | Any Docker host, a Hugging Face Docker Space (see `worker/space-README.md`), or Render (`render.yaml` included) |
| Database | Supabase cloud or self-hosted |

## 🔌 Connections

| Kind | Secret (encrypted) | Metadata |
|---|---|---|
| `youtube` | `refresh_token`, `client_id`, `client_secret` | `channel_title` |
| `facebook` | `access_token` + optional `user_token`/`app_id`/`app_secret` for auto token rotation | `page_id` |
| `instagram` | `access_token` | `ig_user_id` |
| `tiktok` | `refresh_token`, `client_key`, `client_secret` | `tiktok_username` |
| `apify` / `openrouter` / `nvidia` / `telegram` | raw token | — |

YouTube and Meta support one-click OAuth from the dashboard; the operator must
configure their own Google Cloud project and Meta app.

## 🧪 Development

```bash
bash scripts/check-all.sh      # DB tests + worker lint/types/tests + web types/tests/build
```

- **Database** — real-Postgres suite: queue ordering, atomic claiming across
  workers, retries, timezone scheduling, RLS isolation, secret column
  protection, cross-tenant FKs (`scripts/test-db.sh`, needs local Postgres 15+)
- **Worker** — pytest with strict `mypy` + `ruff`
- **Web** — vitest, `tsc --noEmit`, production build

## 📁 Repository layout

```
web/            Next.js dashboard + API routes
worker/         Python worker (scheduler, publishers, scraper, AI)
supabase/       SQL migrations, bundle schema, DB tests
reelflowapp/    Expo mobile companion app
docs/           architecture & security docs
scripts/        dev tooling (checks, DB tests, schema bundle)
```

## ⚠️ Before you rely on it

- **Platform credentials are yours to create.** Each self-hoster needs their
  own Google Cloud project (YouTube Data API) and Meta app. YouTube may force
  videos from unaudited API projects to private — plan for Google's API audit.
- **Respect content rights and platform policy.** Republishing other creators'
  videos can violate copyright and YouTube/Meta originality rules. Only
  automate content you own or are licensed to post.
- **Back up `ENCRYPTION_KEY`.** Without it, stored tokens cannot be decrypted.

## 🤝 Contributing

PRs are welcome — see [CONTRIBUTING.md](CONTRIBUTING.md). For bugs and feature
requests, open an issue. Security reports: [SECURITY.md](SECURITY.md).

## 📄 License

[MIT](LICENSE)
