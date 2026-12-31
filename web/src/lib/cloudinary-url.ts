/** Cloudinary URL helpers safe for both browser and server bundles (no node APIs).
 *
 *  Images uploaded to Cloudinary are delivered pre-sized and auto-formatted
 *  (f_auto, q_auto) so a 4 GB phone downloads a ~20 KB WebP instead of a 2 MB
 *  original. Non-Cloudinary URLs are returned untouched. */

const TRANSFORM_KEYS = new Set([
  "w", "h", "c", "f", "q", "dpr", "g", "e", "l", "t", "b", "ar", "r", "bo",
  "co", "a", "o", "x", "y", "z", "u", "pg", "dn", "fl", "cs", "ac", "af",
  "br", "du", "eo", "dl", "so", "sp", "vs", "vc", "ki", "p", "vd",
]);

function isTransformSegment(segment: string): boolean {
  if (!segment || (!segment.includes(",") && !segment.includes("_"))) return false;
  for (const part of segment.split(",")) {
    const idx = part.indexOf("_");
    if (idx <= 0 || !TRANSFORM_KEYS.has(part.slice(0, idx))) return false;
  }
  return true;
}

export interface TransformOptions {
  width?: number;
  height?: number;
  crop?: string;
  quality?: string;
}

export function transformCloudinaryUrl(url: string | null | undefined, opts: TransformOptions = {}): string {
  const raw = (url ?? "").trim();
  if (!raw) return "";
  const marker = "/image/upload/";
  const at = raw.indexOf(marker);
  if (at < 0) return raw;
  const prefix = raw.slice(0, at);
  const rest = raw.slice(at + marker.length);
  const qAt = rest.indexOf("?");
  const pathPart = qAt >= 0 ? rest.slice(0, qAt) : rest;
  const query = qAt >= 0 ? rest.slice(qAt) : "";
  const slash = pathPart.indexOf("/");
  const first = slash >= 0 ? pathPart.slice(0, slash) : pathPart;
  if (slash > 0 && isTransformSegment(first)) return raw;

  const parts = ["f_auto", `q_${opts.quality ?? "auto"}`];
  if (opts.width) parts.push(`w_${Math.round(opts.width)}`);
  if (opts.height) {
    parts.push(`h_${Math.round(opts.height)}`);
    parts.push(`c_${opts.crop ?? "fill"}`);
  } else if (opts.width) {
    parts.push("c_limit");
  }
  if (parts.length <= 2) return raw;
  const transform = parts.join(",");
  let nextPath: string;
  if (slash > 0 && /^v\d+$/.test(first)) {
    nextPath = `${transform}/${first}/${pathPart.slice(slash + 1)}`;
  } else {
    nextPath = `${transform}/${pathPart}`;
  }
  return `${prefix}${marker}${nextPath}${query}`;
}

export function isCloudinaryUrl(url: string | null | undefined): boolean {
  return Boolean(url && url.includes("res.cloudinary.com/"));
}
