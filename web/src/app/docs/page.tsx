import Link from "next/link";

/* Every credential ReelFlow uses: where it comes from, and how to get it.
   Two layers: deployment keys (.env, set by whoever hosts the app) and
   connections (entered per user in the dashboard, encrypted at rest). */

interface Step {
  title: string;
  body: string[];
  code?: string;
}

interface Guide {
  id: string;
  title: string;
  who: string;
  intro: string;
  steps: Step[];
  note?: string;
}

const GUIDES: Guide[] = [
  {
    id: "supabase",
    title: "Supabase keys (required)",
    who: "Self-hoster · .env",
    intro:
      "ReelFlow stores everything in Supabase (database, auth, file storage). You need one Supabase project and four values from it.",
    steps: [
      {
        title: "Create a Supabase project",
        body: [
          "Go to supabase.com, sign in and click New project. Pick a name, region and a strong database password (you will not need the password day-to-day).",
          "Wait until the project is provisioned (1–2 minutes).",
        ],
      },
      {
        title: "Copy the API values",
        body: [
          "Open Project Settings → API (gear icon in the left sidebar).",
          "Copy the Project URL — this is SUPABASE_URL and NEXT_PUBLIC_SUPABASE_URL.",
          "Copy the anon / public key — this is SUPABASE_ANON_KEY and NEXT_PUBLIC_SUPABASE_ANON_KEY.",
          "Copy the service_role secret key — this is SUPABASE_SERVICE_ROLE_KEY. It bypasses all row-level security: server-side only, never commit it, never expose it to the browser.",
        ],
      },
      {
        title: "Create the storage bucket",
        body: [
          "In Supabase → Storage, create a public bucket named videos (or change STORAGE_BUCKET in .env to match). Instagram publishing needs the bucket to be public so it can host the video at a public URL.",
        ],
      },
      {
        title: "Apply the database schema",
        body: [
          "Open Supabase → SQL Editor and paste the contents of supabase/bundle.sql from the repository, then run it. This creates every table, RLS policy and queue function.",
        ],
      },
    ],
  },
  {
    id: "encryption",
    title: "Encryption key (required)",
    who: "Self-hoster · .env",
    intro:
      "Every platform token you save in the dashboard is encrypted with AES-256-GCM using ENCRYPTION_KEY. The web app and the worker must share the same key.",
    steps: [
      {
        title: "Generate a 32-byte key",
        body: ["Run one of these and put the output in ENCRYPTION_KEY:"],
        code: "openssl rand -base64 32\n# or, from the worker package:\npython -m reelflow_worker gen-key",
      },
      {
        title: "Back it up",
        body: [
          "Losing the key means every saved credential must be re-entered — there is no recovery. Store it in your password manager.",
          "When rotating later, move the old key into ENCRYPTION_KEY_PREVIOUS (comma-separated) so old ciphertexts stay readable until each connection is re-saved.",
        ],
      },
    ],
  },
  {
    id: "apify",
    title: "Apify API token (required for scraping)",
    who: "Each user · Dashboard → Connections",
    intro:
      "ReelFlow scrapes the TikTok profiles you follow with an Apify actor, using your own Apify account.",
    steps: [
      {
        title: "Create an Apify account",
        body: ["Sign up at apify.com (a free plan is enough to start)."],
      },
      {
        title: "Copy your API token",
        body: [
          "Go to Apify Console → Settings → API & Integrations.",
          "Copy the personal API token (starts with apify_api_…).",
        ],
      },
      {
        title: "Add it in ReelFlow",
        body: [
          "Dashboard → Connections → kind Apify → paste the token → Save. It is account-wide: one token covers every brand you own.",
          "The default scraper is clockworks~tiktok-scraper; power users can change it per user in Settings (apify_actor_id).",
        ],
      },
    ],
  },
  {
    id: "ai",
    title: "AI provider key (for titles & descriptions)",
    who: "Each user · Dashboard → Connections",
    intro:
      "Video titles and descriptions are written by an AI model. Pick one provider and add its key — OpenRouter (default) or NVIDIA NIM.",
    steps: [
      {
        title: "Option A — OpenRouter (default)",
        body: [
          "Sign in at openrouter.ai and open openrouter.ai/keys.",
          "Click Create key, name it (e.g. reelflow) and copy it (starts with sk-or-v1-…).",
          "Add some credits on the Credits page — models are pay-per-use; cheap models like gpt-4o-mini cost fractions of a cent per description.",
        ],
      },
      {
        title: "Option B — NVIDIA NIM",
        body: [
          "Sign in at build.nvidia.com with an NVIDIA account.",
          "On any model page click Get API Key (starts with nvapi-…).",
          "Select NVIDIA as your provider on Dashboard → Settings and pick a model (default: meta/llama-3.1-70b-instruct).",
        ],
      },
    ],
  },
  {
    id: "youtube",
    title: "YouTube (upload destination)",
    who: "Self-hoster sets up OAuth · each user connects a brand",
    intro:
      "YouTube connections belong to a brand (account). The self-hoster creates one Google Cloud project; every user then connects their channel with one click.",
    steps: [
      {
        title: "Create a Google Cloud project",
        body: [
          "Go to console.cloud.google.com, sign in and create a project (e.g. reelflow).",
        ],
      },
      {
        title: "Enable the YouTube Data API v3",
        body: [
          "In the project, open APIs & Services → Library, search for YouTube Data API v3 and click Enable.",
        ],
      },
      {
        title: "Configure the OAuth consent screen",
        body: [
          "APIs & Services → OAuth consent screen → External → fill in the app name and your email.",
          "Add the scopes …/auth/youtube.upload and …/auth/youtube.readonly.",
          "Add yourself as a test user while the app is unverified.",
        ],
      },
      {
        title: "Create an OAuth client",
        body: [
          "APIs & Services → Credentials → Create credentials → OAuth client ID → Web application.",
          "Add an Authorized redirect URI pointing at your deployment: https://YOUR-DOMAIN/api/oauth/google/callback (for local testing: http://localhost:3000/api/oauth/google/callback).",
          "Copy the Client ID and Client secret into the .env of your deployment as GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET, then restart. The Connect with Google button now appears on the Connections page.",
        ],
      },
      {
        title: "Connect your channel",
        body: [
          "Dashboard → Connections → pick your brand → kind YouTube → Connect with Google → approve the upload and read scopes.",
          "Prefer tokens over OAuth? Create the client as above and enter the refresh_token, client_id and client_secret manually in the same form.",
        ],
      },
    ],
    note: "Uploads from unaudited Google projects may be forced private by Google. For public uploads, plan for Google's API verification/audit, or keep test uploads private.",
  },
  {
    id: "meta",
    title: "Facebook & Instagram (upload destinations)",
    who: "Self-hoster sets up OAuth · each user connects a brand",
    intro:
      "Both Facebook pages and Instagram business accounts publish through one Meta app. Instagram additionally requires a Business/Creator account linked to a Facebook page.",
    steps: [
      {
        title: "Create a Meta app",
        body: [
          "Go to developers.facebook.com → My Apps → Create App → type Business.",
          "Add the Facebook Login product to the app.",
        ],
      },
      {
        title: "Set the redirect URI",
        body: [
          "In Facebook Login → Settings, add https://YOUR-DOMAIN/api/oauth/meta/callback as a Valid OAuth Redirect URI.",
          "Copy the App ID and App secret into .env as META_APP_ID and META_APP_SECRET, then restart.",
        ],
      },
      {
        title: "Facebook: connect your page",
        body: [
          "Dashboard → Connections → pick your brand → kind Facebook → Connect with Meta. Approve the pages_manage_posts and pages_show_list permissions and pick your page.",
          "Manual path: generate a user token with pages_manage_posts, exchange it for a long-lived token, then request a page token for the target page — enter that token plus the page_id in the form.",
        ],
      },
      {
        title: "Instagram: prerequisites and connect",
        body: [
          "Your Instagram account must be a Business or Creator account linked to a Facebook page (check in the Instagram app → Settings → Business tools).",
          "Connect with Meta on the Connections page with kind Instagram; ReelFlow stores the access token and the Instagram business account ID (ig_user_id).",
          "The Meta app needs the instagram_content_publish permission; the account must be in the app's roles (for unreviewed apps you must be an admin/developer/tester of the app that owns the page).",
        ],
      },
    ],
    note: "If an Instagram upload fails, verify the videos Storage bucket exists and is public, and that the IG account is Business/Creator linked to the connected page.",
  },
  {
    id: "tiktok",
    title: "TikTok (upload destination)",
    who: "Self-hoster / each user · per brand",
    intro:
      "TikTok publishing uses the Content Posting API from your own TikTok developer app.",
    steps: [
      {
        title: "Create a TikTok developer app",
        body: [
          "Sign in at developers.tiktok.com and create an app.",
          "Add the Content Posting API product and request the video.publish scope.",
        ],
      },
      {
        title: "Enter the credentials",
        body: [
          "Copy the client key and client secret from the app.",
          "Dashboard → Connections → pick your brand → kind TikTok and follow the OAuth connect flow (or paste the refresh_token, client_key and client_secret manually).",
        ],
      },
    ],
    note: "Apps that have not passed TikTok's audit can only post privately (SELF_ONLY). Public posting requires TikTok's app audit.",
  },
  {
    id: "telegram",
    title: "Telegram bot token (optional notifications)",
    who: "Each user · Dashboard → Connections",
    intro: "Get upload and scrape results delivered to a Telegram chat.",
    steps: [
      {
        title: "Create a bot",
        body: [
          "Message @BotFather on Telegram → /newbot → follow the prompts.",
          "Copy the bot token (looks like 123456:ABC-DEF…).",
        ],
      },
      {
        title: "Get your chat id and connect",
        body: [
          "Send any message to your bot, then fetch your chat id (e.g. via the bot API getUpdates endpoint or @userinfobot). Group chats use a negative id like -100….",
          "Dashboard → Connections → kind Telegram: paste the token, put the chat id in the metadata field, Save.",
        ],
      },
    ],
  },
];

function Guide({ guide }: { guide: Guide }) {
  return (
    <section id={guide.id} className="scroll-mt-6 rounded-2xl border border-white/10 bg-white/[0.03] p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-lg font-semibold text-text">{guide.title}</h2>
        <span className="rounded-full border border-white/10 px-2.5 py-0.5 text-[11px] text-muted">{guide.who}</span>
      </div>
      <p className="mt-2 text-sm leading-relaxed text-muted">{guide.intro}</p>
      <ol className="mt-4 space-y-4">
        {guide.steps.map((step, i) => (
          <li key={step.title} className="flex gap-3">
            <span className="mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full bg-accent/15 text-xs font-semibold text-accent">
              {i + 1}
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium text-text">{step.title}</p>
              <ul className="mt-1 list-disc space-y-1 pl-5 text-sm leading-relaxed text-muted">
                {step.body.map((line) => (
                  <li key={line}>{line}</li>
                ))}
              </ul>
              {step.code && (
                <pre className="mt-2 overflow-x-auto rounded-lg border border-white/10 bg-black/40 p-3 text-xs text-text">
                  <code>{step.code}</code>
                </pre>
              )}
            </div>
          </li>
        ))}
      </ol>
      {guide.note && (
        <p className="mt-4 rounded-lg border border-amber-400/20 bg-amber-400/5 px-3 py-2 text-xs leading-relaxed text-muted">
          <span className="font-medium text-text">Note: </span>
          {guide.note}
        </p>
      )}
    </section>
  );
}

export const metadata = { title: "API keys & credentials — ReelFlow" };

export default function DocsPage() {
  return (
    <article className="mx-auto max-w-3xl px-4 py-14 text-sm leading-relaxed text-muted">
      <h1 className="text-2xl font-semibold text-text">API keys &amp; credentials</h1>
      <p className="mt-2 text-sm">
        Where every key comes from and how to get it. ReelFlow is bring-your-own-keys: nothing runs
        through our accounts, and everything you paste is encrypted (AES-256-GCM) before it is stored.
      </p>

      <div className="mt-6 rounded-2xl border border-white/10 bg-white/[0.03] p-5">
        <h2 className="text-base font-medium text-text">Two layers of configuration</h2>
        <ul className="mt-2 list-disc space-y-1.5 pl-5">
          <li>
            <span className="font-medium text-text">Deployment keys (.env)</span> — set once by whoever
            hosts ReelFlow: Supabase keys, the encryption key, and the Google/Meta OAuth app credentials
            that power the one-click connect buttons.
          </li>
          <li>
            <span className="font-medium text-text">Connections (dashboard)</span> — added by each user
            under Dashboard → Connections: Apify, AI provider, YouTube/Meta/TikTok channels and pages,
            Telegram. Platform connections belong to a brand; Apify/AI/Telegram are account-wide.
          </li>
        </ul>
      </div>

      <nav className="mt-6 flex flex-wrap gap-2" aria-label="Guides">
        {GUIDES.map((g) => (
          <a key={g.id} href={`#${g.id}`} className="rounded-full border border-white/10 px-3 py-1 text-xs text-muted transition-colors hover:border-accent/40 hover:text-text">
            {g.title}
          </a>
        ))}
      </nav>

      <div className="mt-8 space-y-8">
        {GUIDES.map((g) => (
          <Guide key={g.id} guide={g} />
        ))}
      </div>

      <section className="rounded-2xl border border-white/10 bg-white/[0.03] p-5">
        <h2 className="text-lg font-semibold text-text">Security &amp; rotation</h2>
        <ul className="mt-2 list-disc space-y-1.5 pl-5">
          <li>Secrets are encrypted at rest; the key never leaves the server environment and secrets are never shown again after entry.</li>
          <li>Row-level security limits every database row to its organization; sensitive actions land in an append-only audit log.</li>
          <li>Rotate the encryption key: generate a new one, move the old key to ENCRYPTION_KEY_PREVIOUS, restart, re-save each connection, then drop the old key.</li>
          <li>A connection whose ciphertext cannot be decrypted is marked error and skipped — one bad row never stops the account.</li>
        </ul>
      </section>

      <p className="mt-10 text-xs">
        See also the <Link href="/legal/privacy" className="text-accent hover:underline">privacy policy</Link> and{" "}
        <Link href="/legal/terms" className="text-accent hover:underline">terms of service</Link>.
      </p>
    </article>
  );
}
