"use client";

import Link from "next/link";
import { Store } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardTitle } from "@/components/ui/controls";
import { EmptyState, ErrorNote, FadeIn, PageHeader, Spinner } from "@/components/ui/feedback";
import { useApi } from "@/lib/use-api";
import { transformCloudinaryUrl } from "@/lib/cloudinary-url";

interface BrandStat {
  id: string;
  name: string;
  paused: boolean;
  videos_per_day: number;
  enabled_platforms: string[];
  logo_url?: string;
  brand_image_url?: string;
  uploaded: number;
  queued: number;
  failed: number;
}

/** Brand cards — every card opens that brand's own scoped dashboard. */
export default function BrandsPage() {
  const { data, error, loading } = useApi<{ brands: BrandStat[] }>("/api/overview");

  if (loading) return <Spinner />;
  if (error) return <ErrorNote>{error}</ErrorNote>;

  const brands = data?.brands ?? [];

  return (
    <div>
      <PageHeader
        title="Brands"
        subtitle="Each brand has its own dashboard — click one to see only its queue, analytics, runs and connections."
      />
      {brands.length === 0 ? (
        <EmptyState
          title="No brands yet"
          hint="Create your first brand in Brands & profiles (or run the onboarding wizard), then its dashboard appears here."
          action={
            <Link
              href="/dashboard/profiles"
              className="btn-glass inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-sm font-medium"
            >
              <Store size={14} /> Create a brand
            </Link>
          }
        />
      ) : (
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {brands.map((b, i) => (
            <FadeIn key={b.id} delay={Math.min(i * 0.05, 0.3)}>
              <Link href={`/dashboard/brands/${b.id}`} className="block h-full">
                <Card className="glass-sheen glass-hover flex h-full flex-col gap-3 overflow-hidden p-5">
                  {b.brand_image_url ? (
                    // eslint-disable-next-line @next/next/no-img-element -- pre-sized CDN banner
                    <img
                      src={transformCloudinaryUrl(b.brand_image_url, { width: 640, height: 180 })}
                      alt=""
                      loading="lazy"
                      decoding="async"
                      className="-mx-5 -mt-5 mb-1 h-24 w-[calc(100%+2.5rem)] object-cover"
                    />
                  ) : null}
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-2.5">
                      {b.logo_url ? (
                        // eslint-disable-next-line @next/next/no-img-element -- pre-sized CDN logo
                        <img
                          src={transformCloudinaryUrl(b.logo_url, { width: 96, height: 96 })}
                          alt=""
                          loading="lazy"
                          decoding="async"
                          className="h-9 w-9 shrink-0 rounded-xl border border-border/60 object-cover"
                        />
                      ) : (
                        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-accent/25 bg-accent/10 text-accent">
                          <Store size={15} aria-hidden />
                        </span>
                      )}
                      <div className="min-w-0">
                      <p className="truncate text-base font-semibold tracking-tight">{b.name}</p>
                      <p className="mt-0.5 text-[11px] text-muted">
                        {b.videos_per_day} video{b.videos_per_day === 1 ? "" : "s"}/day ·{" "}
                        {(b.enabled_platforms ?? []).join(", ") || "no platforms"}
                      </p>
                      </div>
                    </div>
                    <Badge tone={b.paused ? "warning" : "success"}>{b.paused ? "paused" : "active"}</Badge>
                  </div>
                  <div className="mt-auto grid grid-cols-3 gap-2 border-t border-border/60 pt-3">
                    <div>
                      <p className="font-mono text-[9px] tracking-widest text-muted uppercase">published</p>
                      <p className="text-lg font-semibold tabular-nums text-success">{b.uploaded}</p>
                    </div>
                    <div>
                      <p className="font-mono text-[9px] tracking-widest text-muted uppercase">queued</p>
                      <p className="text-lg font-semibold tabular-nums text-accent">{b.queued}</p>
                    </div>
                    <div>
                      <p className="font-mono text-[9px] tracking-widest text-muted uppercase">failed</p>
                      <p className={`text-lg font-semibold tabular-nums ${b.failed > 0 ? "text-error" : "text-muted"}`}>
                        {b.failed}
                      </p>
                    </div>
                  </div>
                </Card>
              </Link>
            </FadeIn>
          ))}
        </div>
      )}
      <FadeIn delay={0.3}>
        <Card className="mt-4">
          <CardTitle className="flex items-center justify-between">
            <span>Looking for profile settings?</span>
            <Link href="/dashboard/profiles" className="text-xs text-primary hover:underline">
              Brands & profiles →
            </Link>
          </CardTitle>
          <p className="mt-2 text-xs text-muted">
            TikTok sources, posting times, queue mode and per-day limits are managed on the Brands &
            profiles page; this page is the per-brand dashboards.
          </p>
        </Card>
      </FadeIn>
    </div>
  );
}
