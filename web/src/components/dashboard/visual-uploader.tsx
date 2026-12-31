"use client";

import { useRef, useState, type ReactNode } from "react";
import { ImagePlus, Link2, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/controls";
import { transformCloudinaryUrl } from "@/lib/cloudinary-url";

type VisualKind = "brand_logo" | "brand_image" | "profile_avatar";

const SHAPES = {
  square: { box: "h-16 w-16 rounded-2xl", fit: "object-cover", req: 160 },
  circle: { box: "h-12 w-12 rounded-full", fit: "object-cover", req: 128 },
  wide: { box: "h-24 w-full max-w-xs rounded-2xl", fit: "object-cover", req: 480 },
} as const;

/** Upload (or link) a brand logo, brand banner or profile avatar.
 *
 *  Sends the file to /api/visuals which stores it on Cloudinary (or the public
 *  Storage bucket when Cloudinary is not configured) and writes only the URL
 *  to the row. The server validates type + size. */
export function VisualUploader({
  kind,
  targetId,
  currentUrl,
  label,
  shape = "square",
  fallback,
  onUpdated,
}: {
  kind: VisualKind;
  targetId: string;
  currentUrl?: string | null;
  label: string;
  shape?: keyof typeof SHAPES;
  fallback?: ReactNode;
  onUpdated?: (url: string) => void;
}) {
  const [url, setUrl] = useState(currentUrl ?? "");
  const [link, setLink] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);
  const spec = SHAPES[shape];
  const preview = url || currentUrl || "";

  async function send(payload: FormData | Record<string, string>) {
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/visuals", {
        method: "POST",
        body: payload instanceof FormData ? payload : JSON.stringify(payload),
        headers: payload instanceof FormData ? undefined : { "content-type": "application/json" },
      });
      const body = (await res.json().catch(() => ({}))) as { url?: string; error?: string };
      if (!res.ok) throw new Error(body.error || `upload failed (${res.status})`);
      const next = body.url ?? "";
      setUrl(next);
      setLink("");
      onUpdated?.(next);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  function onFile(file: File | null) {
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setError("please choose an image file");
      return;
    }
    const form = new FormData();
    form.set("kind", kind);
    form.set(kind === "profile_avatar" ? "profile_id" : "account_id", targetId);
    form.set("file", file);
    void send(form);
  }

  function useLink() {
    const value = link.trim();
    if (!value) return;
    void send({
      kind,
      [kind === "profile_avatar" ? "profile_id" : "account_id"]: targetId,
      url: value,
    });
  }

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-start gap-3">
        <div
          className={`relative grid shrink-0 place-items-center overflow-hidden border border-border/60 bg-surface-2/70 ${spec.box}`}
        >
          {preview ? (
            // eslint-disable-next-line @next/next/no-img-element -- Cloudinary/CDN image, pre-sized
            <img
              src={transformCloudinaryUrl(preview, { width: spec.req, height: spec.req })}
              alt={label}
              loading="lazy"
              decoding="async"
              className={`h-full w-full ${spec.fit}`}
            />
          ) : (
            <span className="text-muted">{fallback ?? <ImagePlus size={18} aria-hidden />}</span>
          )}
          {busy ? (
            <span className="absolute inset-0 grid place-items-center bg-bg/60">
              <Loader2 size={16} className="animate-spin text-accent" aria-hidden />
            </span>
          ) : null}
        </div>
        <div className="min-w-0 flex-1 space-y-1.5">
          <p className="text-xs font-medium text-text">{label}</p>
          <div className="flex flex-wrap items-center gap-2">
            <input
              ref={fileRef}
              type="file"
              accept="image/jpeg,image/png,image/webp,image/gif,image/avif"
              className="sr-only"
              onChange={(e) => onFile(e.target.files?.[0] ?? null)}
            />
            <Button
              type="button"
              size="sm"
              variant="subtle"
              disabled={busy}
              onClick={() => fileRef.current?.click()}
            >
              <ImagePlus size={12} aria-hidden />
              {preview ? "Replace image" : "Upload image"}
            </Button>
            <span className="text-[10px] text-muted">JPG · PNG · WebP · up to 5 MB</span>
          </div>
          <div className="flex items-center gap-1.5">
            <Input
              value={link}
              onChange={(e) => setLink(e.target.value)}
              placeholder="…or paste an image URL"
              aria-label={`${label} image URL`}
              className="h-8 text-xs"
            />
            <Button
              type="button"
              size="sm"
              variant="ghost"
              disabled={busy || !link.trim()}
              onClick={useLink}
            >
              <Link2 size={12} aria-hidden />
              Use URL
            </Button>
          </div>
          {error ? <p className="text-[11px] leading-relaxed text-err">{error}</p> : null}
        </div>
      </div>
    </div>
  );
}
