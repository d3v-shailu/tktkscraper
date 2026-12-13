# Security model

## Credentials are encrypted at rest

Every stored token lives in the `connections` table as
`secret_ciphertext`, sealed with **AES-256-GCM** (`web/src/lib/cipher.ts`,
`worker/reelflow_worker/crypto.py`):

- the encryption key is the operator's `ENCRYPTION_KEY` env var — back it
  up, without it stored tokens are unrecoverable,
- each ciphertext is bound to its own row id as associated data, so a
  ciphertext cannot be moved between rows,
- key rotation is supported via `ENCRYPTION_KEY_PREVIOUS`,
- cross-implementation test vectors (`test-vectors/crypto-v1.json`) prove
  the Python and TypeScript implementations stay compatible.

Secrets are never returned to the browser after creation — the dashboard
shows only labels, metadata and status.

## Row Level Security

All user-facing tables have RLS enabled. The pattern is consistent:

- **user tables** (`videos`, `connections`, `activity_logs`, ...) —
  `user_id = auth.uid()`,
- **agency tables** (`organizations`, `memberships`, `plans`) — access via
  membership checks,
- **service-role only** (`worker_status`, `audit_log` writes).

The web app talks to Postgres with the user's JWT where possible. The
service role is used only for narrow, audited operations (retry RPCs,
platform-status toggles after an ownership check, billing webhooks).
Function EXECUTE and table grants are revoked from the public default and
granted explicitly (see `supabase/migrations/0008`, `0010`, `0011`).

## Auth & OAuth

- Sign-in is Supabase Auth (magic-link / password). Session cookies are
  handled by `@supabase/ssr`; the Next.js middleware refreshes them and
  exchanges email-confirmation codes.
- YouTube and Meta connections use the OAuth code flow with a signed,
  encrypted `state` parameter (HMAC over the connection id, user id and
  nonce) to prevent CSRF and callback tampering.
- Third-party secrets (Google/Meta client secrets, Stripe keys) never
  reach the client — only a boolean "is this provider configured" is
  exposed.

## Audit & abuse controls

- `audit_log` records sensitive actions (connections, team, billing,
  deletions) with actor, target and coarse details — never secret material.
- Every API route requires a session; sensitive routes additionally run
  behind a per-IP rate limit (`src/lib/rate-limit.ts`).
- Run requests ("Run now") are claimed atomically with
  `FOR UPDATE SKIP LOCKED`, so a dashboard click cannot double-run the
  pipeline.

## Operational notes

- Back up `ENCRYPTION_KEY`.
- Platform API terms apply: YouTube uploads from unaudited API projects
  may be forced private; re-publishing content you do not own can violate
  copyright and platform originality rules — see the README disclaimer.
- Report vulnerabilities per [SECURITY.md](../SECURITY.md).
