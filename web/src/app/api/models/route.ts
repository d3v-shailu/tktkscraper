import { NextResponse } from "next/server";
import { requireUser, badRequest, serverError, unauthorized } from "@/lib/api";

export const dynamic = "force-dynamic";

/**
 * GET /api/models?provider=openrouter|nvidia
 *
 * Live model catalog for the user's chosen AI provider, filtered to FREE
 * models only, with one marked as recommended. Requires a stored connection
 * of that kind first (matching the user's mental model: key → models).
 *
 * - OpenRouter: public /models endpoint, keep only zero-input AND
 *   zero-output pricing (the `:free` tier).
 * - NVIDIA NIM: the hosted catalog at integrate.api.nvidia.com is free-trial
 *   for every listed endpoint; we drop the non-chat ones (embeddings,
 *   rerankers, guards, ASR, ...) so the picker stays useful.
 */

const OPENROUTER_MODELS_URL = "https://openrouter.ai/api/v1/models";
const NVIDIA_MODELS_URL = "https://integrate.api.nvidia.com/v1/models";

const PROVIDERS = new Set(["openrouter", "nvidia"]);

/** Preference order for the "most recommended" badge — first match wins. */
const RECOMMENDED: Record<string, string[]> = {
  openrouter: [
    "nvidia/nemotron-3.5-lightning:free", // fast, 1M context, free tier
    "meta/muse-ember-1.1:free",
    "google/gemma-4-31b-it:free",
  ],
  nvidia: [
    "nvidia/nemotron-3.5-lightning-30b-a3b", // fastest hosted NIM, free trial
    "nvidia/nemotron-3.5-super-vl-120b-a12b",
    "moonshotai/kimi-k3.1-pro",
  ],
};

/** OpenRouter ids that are free but NOT chat models for descriptions. */
const OPENROUTER_EXCLUDE = /lyria|scoring|classifier|whisper|image|video/i;

/** NVIDIA hosted ids that are not chat-completion models. */
const NVIDIA_NON_CHAT =
  /embed|rerank|guard|safety|detector|parse|transcribe|calibration|pii|nemoretriever|topic-control|nvclip|riva-translate|decider/i;

interface ModelInfo {
  id: string;
  context_length: number | null;
}

async function fetchJson(url: string, timeoutMs = 15_000): Promise<unknown> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { signal: controller.signal, cache: "no-store" });
    if (!res.ok) throw new Error(`${url} responded ${res.status}`);
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

async function openRouterFreeModels(): Promise<ModelInfo[]> {
  const body = (await fetchJson(OPENROUTER_MODELS_URL)) as {
    data?: {
      id?: string;
      context_length?: number;
      pricing?: { prompt?: string; completion?: string };
    }[];
  };
  return (body.data ?? [])
    .filter((m) => typeof m.id === "string")
    .filter((m) => {
      const prompt = Number(m.pricing?.prompt ?? "1");
      const completion = Number(m.pricing?.completion ?? "1");
      return prompt === 0 && completion === 0;
    })
    .filter((m) => !OPENROUTER_EXCLUDE.test(m.id!))
    .map((m) => ({ id: m.id!, context_length: m.context_length ?? null }))
    .sort((a, b) => a.id.localeCompare(b.id));
}

async function nvidiaChatModels(): Promise<ModelInfo[]> {
  const body = (await fetchJson(NVIDIA_MODELS_URL)) as {
    data?: { id?: string; context_window?: number }[];
  };
  return (body.data ?? [])
    .filter((m) => typeof m.id === "string")
    .filter((m) => !NVIDIA_NON_CHAT.test(m.id!))
    .map((m) => ({ id: m.id!, context_length: m.context_window ?? null }))
    .sort((a, b) => a.id.localeCompare(b.id));
}

export async function GET(request: Request) {
  const auth = await requireUser();
  if (!auth) return unauthorized();

  const provider = new URL(request.url).searchParams.get("provider") ?? "";
  if (!PROVIDERS.has(provider)) return badRequest("provider must be openrouter or nvidia");

  // The picker is only meaningful once the matching API key is connected.
  const { data: conns, error } = await auth.db
    .from("connections")
    .select("id")
    .eq("kind", provider)
    .limit(1);
  if (error) return serverError(error.message);
  if (!conns || conns.length === 0) {
    return badRequest(`connect a ${provider} API key first (Connections page)`);
  }

  try {
    const models = provider === "openrouter" ? await openRouterFreeModels() : await nvidiaChatModels();
    const recommended =
      RECOMMENDED[provider]?.find((id) => models.some((m) => m.id === id)) ?? models[0]?.id ?? null;
    return NextResponse.json({ provider, models, recommended });
  } catch (err) {
    return serverError(`could not fetch ${provider} model list: ${
      err instanceof Error ? err.message : String(err)
    }`);
  }
}
