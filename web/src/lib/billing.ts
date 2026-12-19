/** Plan metadata for the dashboard. The authoritative numbers come from the
 *  database `plans` table via /api/billing; these constants only drive display
 *  copy when the API is unreachable. */

export type PlanId = "free" | "pro" | "business";

export interface PlanDisplay {
  id: PlanId;
  name: string;
  price: string;
  blurb: string;
}

export const PLAN_DISPLAY: Record<PlanId, PlanDisplay> = {
  free: {
    id: "free",
    name: "Free",
    price: "$0",
    blurb: "3 brands, 10 TikTok profiles per brand, 2 videos/day. For trying VELTRIX out.",
  },
  pro: {
    id: "pro",
    name: "Pro",
    price: "$19/mo",
    blurb: "10 brands, 25 profiles per brand, 6 videos/day. For serious cross-posters.",
  },
  business: {
    id: "business",
    name: "Business",
    price: "$49/mo",
    blurb: "50 brands, 50 profiles per brand, 6 videos/day. For agencies and teams.",
  },
};

export const PAID_PLANS: PlanId[] = ["pro", "business"];

export function planDisplay(plan: string): PlanDisplay {
  return PLAN_DISPLAY[plan as PlanId] ?? PLAN_DISPLAY.free;
}
