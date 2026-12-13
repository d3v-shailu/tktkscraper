/** Brands (accounts) + TikTok profiles service.
 *
 *  The database grants full CRUD on `public.accounts` and
 *  `public.tiktok_profiles` to authenticated users with owner-scoped RLS, so
 *  the mobile app can create a brand, edit its publishing plan, manage the
 *  source profiles and pause/resume automation without the web dashboard. */

import { getBrands } from "./api";
import { assertWritable, readError } from "./config";
import { isLiveMode, supabase } from "./supabase";

export const ALL_PLATFORMS = ["youtube", "instagram", "facebook", "tiktok"] as const;

export type QueueMode = "newest_first" | "oldest_first";

export interface Brand {
  id: string;
  name: string;
  slug: string;
  timezone: string;
  videos_per_day: number;
  posting_times: string[];
  enabled_platforms: string[];
  queue_mode: string;
  paused: boolean;
}

export interface BrandProfile {
  id: string;
  account_id: string;
  username: string;
  theme: string | null;
  video_limit: number;
  active: boolean;
  last_scraped_at: string | null;
}

export interface BrandInput {
  name: string;
  slug: string;
  timezone: string;
  videos_per_day: number;
  posting_times: string[];
  enabled_platforms: string[];
  queue_mode: QueueMode;
  paused?: boolean;
}

const COLS =
  "id,name,slug,timezone,videos_per_day,posting_times,enabled_platforms,queue_mode,paused";

/** "Street Food India" → "street-food-india" (matches the DB slug check). */
export function slugify(name: string): string {
  return name
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
}

/** "07:30:00" → "07:30" for display and form input. */
export function shortTime(value: string): string {
  return value.slice(0, 5);
}

/** Accepts 7:5, 07:5, 0730, 07:30 → "07:30"; null when invalid. */
export function normalizeTime(input: string): string | null {
  const raw = input.trim().replace(/[^0-9:]/g, "");
  if (!raw) return null;
  const digits = raw.replace(":", "");
  if (digits.length < 3 || digits.length > 4) return null;
  const padded = digits.padStart(4, "0");
  const hours = Number(padded.slice(0, 2));
  const minutes = Number(padded.slice(2));
  if (hours > 23 || minutes > 59) return null;
  return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}`;
}

/** 3 posting times for 3/day, derived from the current plan. */
export function suggestTimes(perDay: number): string[] {
  const spreads: Record<number, string[]> = {
    1: ["09:00"],
    2: ["09:00", "18:00"],
    3: ["08:00", "13:00", "19:00"],
    4: ["07:00", "11:00", "15:00", "20:00"],
    5: ["07:00", "10:00", "13:00", "17:00", "21:00"],
    6: ["06:00", "09:00", "12:00", "15:00", "18:00", "21:00"],
  };
  return spreads[perDay] ?? ["09:00"];
}

function asBrands(rows: unknown): Brand[] {
  return (rows as Brand[]).map((b) => ({
    ...b,
    posting_times: (b.posting_times ?? []).map(shortTime),
    enabled_platforms: b.enabled_platforms ?? [],
  }));
}

export async function listBrands(): Promise<Brand[]> {
  if (!isLiveMode) {
    const demo = await getBrands();
    return demo.map((b) => ({
      ...b,
      slug: slugify(b.name),
      posting_times: (b.posting_times ?? []).map(shortTime),
    }));
  }
  const { data, error } = await supabase!
    .from("accounts")
    .select(COLS)
    .order("created_at");
  if (error) throw new Error(readError(error, "Could not load your brands."));
  return asBrands(data ?? []);
}

export async function getBrand(id: string): Promise<Brand> {
  const rows = await listBrands();
  const found = rows.find((b) => b.id === id);
  if (!found) throw new Error("That brand no longer exists.");
  return found;
}

export async function createBrand(input: BrandInput): Promise<Brand> {
  assertWritable(isLiveMode);
  const { data, error } = await supabase!
    .from("accounts")
    .insert({
      name: input.name.trim(),
      slug: input.slug,
      timezone: input.timezone,
      videos_per_day: input.videos_per_day,
      posting_times: input.posting_times,
      enabled_platforms: input.enabled_platforms,
      queue_mode: input.queue_mode,
      paused: input.paused ?? false,
    })
    .select(COLS)
    .single();
  if (error) {
    if (error.code === "23505") {
      throw new Error("You already have a brand with that name. Pick another name.");
    }
    throw new Error(readError(error, "Could not create the brand."));
  }
  return asBrands([data])[0];
}

export async function updateBrand(
  id: string,
  patch: Partial<BrandInput>,
): Promise<void> {
  assertWritable(isLiveMode);
  const body: Record<string, unknown> = { ...patch };
  if (typeof body.name === "string") body.name = (body.name as string).trim();
  if (Array.isArray(body.posting_times)) {
    body.posting_times = (body.posting_times as string[]).filter(Boolean);
  }
  const { error } = await supabase!.from("accounts").update(body).eq("id", id);
  if (error) throw new Error(readError(error, "Could not save this brand."));
}

export async function setBrandPaused(id: string, paused: boolean): Promise<void> {
  assertWritable(isLiveMode);
  const { error } = await supabase!.from("accounts").update({ paused }).eq("id", id);
  if (error) throw new Error(readError(error, "Could not change the brand state."));
}

/** Deleting a brand cascades to its profiles, queued videos and platform
 *  status rows — the UI warns before calling this. */
export async function deleteBrand(id: string): Promise<void> {
  assertWritable(isLiveMode);
  const { error } = await supabase!.from("accounts").delete().eq("id", id);
  if (error) throw new Error(readError(error, "Could not delete this brand."));
}

export async function listProfiles(accountId?: string): Promise<BrandProfile[]> {
  if (!isLiveMode) return [];
  let q = supabase!
    .from("tiktok_profiles")
    .select("id,account_id,username,theme,video_limit,active,last_scraped_at")
    .order("created_at");
  if (accountId) q = q.eq("account_id", accountId);
  const { data, error } = await q;
  if (error) throw new Error(readError(error, "Could not load profiles."));
  return (data ?? []) as BrandProfile[];
}

export async function createProfile(input: {
  account_id: string;
  username: string;
  video_limit?: number;
  theme?: string | null;
}): Promise<void> {
  assertWritable(isLiveMode);
  const username = input.username
    .trim()
    .replace(/^@/, "")
    .toLowerCase();
  if (!/^[a-z0-9._]{1,64}$/.test(username)) {
    throw new Error("Use a TikTok handle: letters, numbers, dots and underscores only.");
  }
  const { error } = await supabase!.from("tiktok_profiles").insert({
    account_id: input.account_id,
    username,
    video_limit: input.video_limit ?? 500,
    theme: input.theme?.trim() || null,
  });
  if (error) {
    if (error.code === "23505") throw new Error("That profile is already added.");
    throw new Error(readError(error, "Could not add the profile."));
  }
}

export async function updateProfile(
  id: string,
  patch: Partial<Pick<BrandProfile, "active" | "video_limit" | "theme">>,
): Promise<void> {
  assertWritable(isLiveMode);
  const { error } = await supabase!
    .from("tiktok_profiles")
    .update(patch)
    .eq("id", id);
  if (error) throw new Error(readError(error, "Could not update the profile."));
}

export async function deleteProfile(id: string): Promise<void> {
  assertWritable(isLiveMode);
  const { error } = await supabase!.from("tiktok_profiles").delete().eq("id", id);
  if (error) throw new Error(readError(error, "Could not remove the profile."));
}
