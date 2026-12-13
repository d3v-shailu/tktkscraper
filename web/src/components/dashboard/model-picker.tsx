"use client";

import { useEffect, useState } from "react";
import { RefreshCw, Sparkles } from "lucide-react";
import { Field, Input, Select } from "@/components/ui/controls";

interface ModelInfo {
  id: string;
  context_length: number | null;
}

/**
 * Live model picker for OpenRouter / NVIDIA NIM: loads the provider's FREE
 * models from /api/models (server-side filter), marks the recommended one,
 * and still allows a manual override via the "custom" option.
 */
export function ModelPicker({
  provider,
  label,
  hint,
  value,
  onChange,
  autoPick = false,
}: {
  provider: string;
  label: string;
  hint?: string;
  value: string;
  onChange: (model: string) => void;
  /** When the list loads and the field is empty, adopt the recommended model. */
  autoPick?: boolean;
}) {
  const [models, setModels] = useState<ModelInfo[] | null>(null);
  const [recommended, setRecommended] = useState<string | null>(null);
  const [loadError, setLoadError] = useState("");
  const [loading, setLoading] = useState(false);
  const [custom, setCustom] = useState(false);

  const supported = provider === "openrouter" || provider === "nvidia";

  async function load() {
    if (!supported) return;
    setLoading(true);
    setLoadError("");
    try {
      const res = await fetch(`/api/models?provider=${provider}`, { cache: "no-store" });
      const body = (await res.json().catch(() => ({}))) as {
        models?: ModelInfo[];
        recommended?: string | null;
        error?: string;
      };
      if (!res.ok) throw new Error(body.error || `request failed (${res.status})`);
      setModels(body.models ?? []);
      setRecommended(body.recommended ?? null);
      if (autoPick && !value && body.recommended) onChange(body.recommended);
    } catch (err) {
      setModels(null);
      setLoadError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (supported) void load();
    else {
      setModels(null);
      setRecommended(null);
      setLoadError("");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- reload on provider change
  }, [provider]);

  const isCustom = custom || (models !== null && models.length > 0 && !models.some((m) => m.id === value) && value !== "");

  if (!supported) {
    return (
      <Field label={label} hint={hint ?? "Model list loads for the OpenRouter and NVIDIA NIM providers."}>
        <Input value={value} onChange={(e) => onChange(e.target.value)} placeholder="provider/model-id" />
      </Field>
    );
  }

  return (
    <div className="space-y-1.5">
      <Field
        label={label}
        hint={
          loadError
            ? undefined
            : models && models.length > 0
              ? `${models.length} free models available${recommended ? " · ⭐ = recommended" : ""}`
              : hint
        }
      >
        <div className="flex items-center gap-2">
          {models && models.length > 0 ? (
            <Select value={isCustom ? "__custom__" : value} onChange={(e) => {
              if (e.target.value === "__custom__") {
                setCustom(true);
                return;
              }
              setCustom(false);
              onChange(e.target.value);
            }}>
              {value === "" ? <option value="">— choose a model —</option> : null}
              {models.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.id === recommended ? "⭐ " : ""}
                  {m.id}
                  {m.context_length ? ` · ${Math.round(m.context_length / 1000)}k ctx` : ""}
                </option>
              ))}
              <option value="__custom__">Custom model id…</option>
            </Select>
          ) : (
            <Input
              value={value}
              onChange={(e) => onChange(e.target.value)}
              placeholder={loadError ? "type a model id (list unavailable)" : "loading models…"}
            />
          )}
          <button
            type="button"
            onClick={() => void load()}
            className="glass-chip grid h-9 w-9 shrink-0 place-items-center rounded-xl text-muted transition-colors hover:text-text"
            aria-label="Reload model list"
            title="Reload model list"
          >
            <RefreshCw size={13} className={loading ? "animate-spin" : ""} aria-hidden />
          </button>
        </div>
      </Field>
      {isCustom && models && models.length > 0 ? (
        <Input
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder="provider/model-id"
          aria-label={`${label} custom model id`}
        />
      ) : null}
      {recommended && !isCustom && value === recommended ? (
        <p className="flex items-center gap-1 text-[11px] text-ok">
          <Sparkles size={11} aria-hidden /> Most recommended for title &amp; description generation.
        </p>
      ) : null}
      {loadError ? (
        <p className="text-[11px] text-warn">{loadError} — you can still type a model id manually.</p>
      ) : null}
    </div>
  );
}
