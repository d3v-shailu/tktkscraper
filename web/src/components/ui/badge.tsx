import type { HTMLAttributes } from "react";

const TONES = {
  neutral: "glass-chip text-muted",
  primary: "bg-primary/15 text-primary border border-primary/30 backdrop-blur-sm",
  success: "bg-success/15 text-success border border-success/30 backdrop-blur-sm",
  warning: "bg-accent/15 text-accent border border-accent/30 backdrop-blur-sm",
  error: "bg-error/15 text-error border border-error/30 backdrop-blur-sm",
  secondary: "bg-secondary/15 text-secondary border border-secondary/30 backdrop-blur-sm",
} as const;

export type Tone = keyof typeof TONES;

export function Badge({
  tone = "neutral",
  className = "",
  ...props
}: HTMLAttributes<HTMLSpanElement> & { tone?: Tone }) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium ${TONES[tone]} ${className}`}
      {...props}
    />
  );
}

const PLATFORM_TONE: Record<string, Tone> = {
  uploaded: "success",
  pending: "neutral",
  failed: "error",
  skipped: "warning",
  uploading: "primary",
};

export function StatusChip({ status }: { status: string }) {
  return <Badge tone={PLATFORM_TONE[status] ?? "neutral"}>{status}</Badge>;
}