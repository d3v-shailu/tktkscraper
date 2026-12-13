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

## Mobile responsiveness + email verification fixes (2026, third pass)
- Email confirmation link pointed at localhost:3000: signUp now passes
  emailRedirectTo (window.location.origin); middleware exchanges ?code= for a
  session so the confirm link signs the user straight in. USER STILL NEEDS:
  Supabase dashboard -> Authentication -> URL Configuration -> set Site URL to
  the deployment URL and add the deployment URL to Redirect URLs.
- Mobile fixes verified on a real logged-in session (local Supabase + seeded
  data) at 390px: queue card grid blowout fixed (min-w-0 on FadeIn grid items
  - truncate/line-clamp min-content was widening the track), docs page long
  tokens now wrap (overflow-wrap anywhere), connections pipeline card stacks
  on mobile with full-width buttons, mobile nav panel is fixed + scrollable,
  overview runs rows wrap, hero got glass-ring + aurora-grid (landing theme),
  queue thumbnail smaller below sm.
- Verified: DOM overflow scans clean on all 9 dashboard pages + landing +
  login + docs at 390px with populated data; vision-model screenshot checks;
  tsc clean; vitest 30 passed; next build clean; worker 186 tests pass.
- Local stack: supabase CLI 3.6 uses sb_publishable/sb_secret keys - local
  .env and web/.env.local were switched to those (LOCAL ONLY). Demo user
  demo@reelflow.test / demo-pass-123 seeded with one video + statuses +
  metrics + logs. Migration 0015 verified against a real reset (drop+create
  of public_status was required - OUT-parameter row types cannot be altered).

## Free-model live picker (2026, third pass)
- New GET /api/models?provider=openrouter|nvidia: live catalog fetch,
  FREE-only filter (OpenRouter zero/zero pricing; NVIDIA hosted trial minus
  non-chat endpoints), one ⭐ recommended per provider (preference list:
  nemotron-3.5-lightning first on both).
- Settings UI: ModelPicker component for primary + fallback - dropdown of
  free models with context size, ⭐ recommended auto-picked for the primary,
  "Custom model id…" escape hatch, reload button, requires the matching
  connection key first (clear message otherwise).
- Worker defaults updated (dead models): openrouter ->
  nvidia/nemotron-3.5-lightning:free, nvidia ->
  nvidia/nemotron-3.5-lightning-30b-a3b.
- Verified live with demo user: openrouter connection -> 12 free models
  listed, nvidia -> 17, recommended auto-picked, save persisted to
  user_settings. tsc/vitest/build/worker tests all green.
