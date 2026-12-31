import { createHash } from "node:crypto";
import { serverEnv, type ServerEnv } from "./env";

export interface CloudinaryConfig {
  cloudName: string;
  apiKey: string;
  apiSecret: string;
  folder: string;
}

/** Cloudinary settings from the validated server env, or null when unset. */
export function cloudinaryConfig(env: ServerEnv = serverEnv()): CloudinaryConfig | null {
  const cloudName = env.CLOUDINARY_CLOUD_NAME?.trim();
  const apiKey = env.CLOUDINARY_API_KEY?.trim();
  const apiSecret = env.CLOUDINARY_API_SECRET?.trim();
  if (!cloudName || !apiKey || !apiSecret) return null;
  return {
    cloudName,
    apiKey,
    apiSecret,
    folder: env.CLOUDINARY_FOLDER?.trim() || "veltrix",
  };
}

/** Cloudinary request signature: sha1 of sorted `key=value` pairs + api_secret. */
export function signCloudinaryParams(params: Record<string, string>, apiSecret: string): string {
  const joined = Object.keys(params)
    .filter((key) => params[key] !== undefined && params[key] !== "")
    .sort()
    .map((key) => `${key}=${params[key]}`)
    .join("&");
  return createHash("sha1").update(joined + apiSecret).digest("hex");
}

export interface CloudinaryUploadResult {
  url: string;
  publicId: string;
  bytes: number;
}

/** Signed upload of one image buffer. Throws with a safe message on failure. */
export async function uploadImageToCloudinary(
  config: CloudinaryConfig,
  bytes: Uint8Array,
  options: { filename: string; contentType: string; folder?: string; fetchImpl?: typeof fetch },
): Promise<CloudinaryUploadResult> {
  const timestamp = String(Math.floor(Date.now() / 1000));
  const folder = options.folder
    ? `${config.folder}/${options.folder.replace(/^\/+|\/+$/g, "")}`
    : config.folder;
  const signature = signCloudinaryParams({ folder, timestamp }, config.apiSecret);
  const form = new FormData();
  form.append("file", new Blob([new Uint8Array(bytes)], { type: options.contentType }), options.filename);
  form.append("api_key", config.apiKey);
  form.append("timestamp", timestamp);
  form.append("folder", folder);
  form.append("signature", signature);

  const doFetch = options.fetchImpl ?? fetch;
  let response: Response;
  try {
    response = await doFetch(`https://api.cloudinary.com/v1_1/${config.cloudName}/image/upload`, {
      method: "POST",
      body: form,
    });
  } catch {
    throw new Error("cannot reach Cloudinary");
  }
  if (!response.ok) {
    let detail = "";
    try {
      const body = (await response.json()) as { error?: { message?: string } };
      detail = body.error?.message ?? "";
    } catch {
      // ignore non-JSON error bodies
    }
    throw new Error(`Cloudinary upload failed (HTTP ${response.status})${detail ? `: ${detail}` : ""}`);
  }
  const body = (await response.json()) as { secure_url?: string; public_id?: string; bytes?: number };
  if (!body.secure_url || !body.public_id) {
    throw new Error("Cloudinary returned an unexpected response");
  }
  return { url: body.secure_url, publicId: body.public_id, bytes: Number(body.bytes ?? bytes.byteLength) };
}
