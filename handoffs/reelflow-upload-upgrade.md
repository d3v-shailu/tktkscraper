# ReelFlow upload publishers upgraded (uploadAutomation parity) - 2026

## What was done
Rewrote the worker publishers to mirror the uploadAutomation reference script
(github.com/d3v-shailu/uploadAutomation), fixing large-file upload failures:

1. **youtube.py** - chunked resumable upload (1 MiB chunks), retriable HTTP
   500/502/503/504 + network errors with exponential backoff+jitter
   (MAX_RETRIES=10), and a `Content-Range: bytes */total` resume probe so a
   dropped connection continues where the API left off instead of restarting.
2. **facebook.py** - Graph resumable session upload (upload_phase
   start/transfer/finish, 4 MiB chunks, offsets taken from the API response).
   Optional MetaTokenManager-style token rotation: if the connection secret
   also stores {"user_token","app_id","app_secret"}, a Graph code 190
   auto-refreshes via fb_exchange_token -> /me/accounts page token and
   persists the rotated secret. Without those fields it fails with a clear
   error (user reconnects manually).
3. **instagram.py** - transient 5xx retries on media create/publish + real
   permalink fetch after publish (the old code built a fake /reel/{id} URL).
4. **publishers/base.py** - shared RETRIABLE_STATUS_CODES, retry_wait_seconds,
   graph_error helpers.
5. **publishers/__init__.py** - passes secret_saver to FacebookPublisher so
   rotated tokens persist (same mechanism TikTok already used).

## Verification
- worker: 186 tests pass, mypy clean, ruff clean
- smoke tests: multi-chunk YouTube upload with 503 retry + 308 resume works;
  Facebook chunk/resume/refresh flows tested via MockTransport.

## Still open
- av>=11,<19 pin (pyproject.toml) fixes the faster-whisper transcription
  TypeError - takes effect on next worker rebuild.
- Local Supabase (Docker) was down, so live error logs could not be checked.
- Facebook/Instagram tokens still expire if secret lacks app credentials;
  consider building an OAuth connect flow that stores user_token + app_id +
  app_secret so rotation is fully automatic.
- The two public GitHub repos (uploadAutomation, GoogleSheetsUpdate) contain
  real credentials (.env, service_account.json, youtube tokens, FB tokens,
  Telethon session) - rotate all of them and remove from git history.

## UI/UX overhaul (2026, second pass)
- Design system: rounded-2xl cards, .skeleton shimmer loaders, toast system
  (ToastProvider in root layout, useToast hook), global :focus-visible ring.
- Landing: live stats strip (public_status RPC now returns aggregate
  videos/uploads counts), free-forever pricing block in CTA, mobile grid
  blowout fixed (min-w-0).
- Dashboard: labeled sidebar (Videos page added), overview stat cards now
  Scraped / Published / Pending / Failed (+ `scraped` in /api/overview),
  PageSkeleton loaders.
- Queue: rewritten as thumbnail cards (VideoCard component) with AI
  title/description preview, per-platform toggles (PATCH /api/queue now
  accepts platforms[] - service-role write after ownership check, uploaded
  rows never deleted), bulk select + bulk delete/retry, upload form collapsed
  into <details>, toasts everywhere.
- New /dashboard/videos library page (grid, thumbnails, metrics, status).
- Connections: platform status cards for YouTube/Instagram/Facebook with
  one-click OAuth + disconnect + setup steps.
- Migration 0015_video_thumbnails.sql: videos.thumbnail_url column +
  public_status() totals. Worker maps Apify cover fields -> ScrapedItem
  .thumbnail_url and stores it after enqueue (best effort).
- Verified: tsc clean, vitest 30 passed, next build clean, worker 186 tests
  pass, browser screenshots (desktop + 390px mobile) + auth redirect intact.
