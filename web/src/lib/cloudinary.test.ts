import { describe, expect, it } from "vitest";
import { cloudinaryConfig, signCloudinaryParams, uploadImageToCloudinary } from "./cloudinary";
import { isCloudinaryUrl, transformCloudinaryUrl } from "./cloudinary-url";

describe("cloudinary-url", () => {
  it("adds auto format/quality + width to upload URLs", () => {
    const url = "https://res.cloudinary.com/demo/image/upload/v1700/veltrix/a.jpg";
    expect(transformCloudinaryUrl(url, { width: 320 })).toBe(
      "https://res.cloudinary.com/demo/image/upload/f_auto,q_auto,w_320,c_limit/v1700/veltrix/a.jpg",
    );
  });

  it("adds fill crop when width and height are given", () => {
    const url = "https://res.cloudinary.com/demo/image/upload/veltrix/a.png?x=1";
    expect(transformCloudinaryUrl(url, { width: 160, height: 90 })).toBe(
      "https://res.cloudinary.com/demo/image/upload/f_auto,q_auto,w_160,h_90,c_fill/veltrix/a.png?x=1",
    );
  });

  it("leaves already-transformed and foreign URLs alone", () => {
    const already = "https://res.cloudinary.com/demo/image/upload/w_100/veltrix/a.jpg";
    expect(transformCloudinaryUrl(already, { width: 50 })).toBe(already);
    expect(transformCloudinaryUrl("https://cdn.example.com/a.jpg", { width: 50 })).toBe(
      "https://cdn.example.com/a.jpg",
    );
    expect(transformCloudinaryUrl(null, { width: 50 })).toBe("");
    expect(transformCloudinaryUrl("https://res.cloudinary.com/demo/image/upload/a.jpg")).toBe(
      "https://res.cloudinary.com/demo/image/upload/a.jpg",
    );
  });

  it("detects Cloudinary URLs", () => {
    expect(isCloudinaryUrl("https://res.cloudinary.com/demo/image/upload/a.jpg")).toBe(true);
    expect(isCloudinaryUrl("https://cdn.example.com/a.jpg")).toBe(false);
    expect(isCloudinaryUrl(undefined)).toBe(false);
  });
});

describe("cloudinary server helpers", () => {
  it("reads config only when all three values are present", () => {
    const base = {
      CLOUDINARY_CLOUD_NAME: "demo",
      CLOUDINARY_API_KEY: "key",
      CLOUDINARY_API_SECRET: "secret",
    };
    expect(cloudinaryConfig(base as never)).toEqual({
      cloudName: "demo",
      apiKey: "key",
      apiSecret: "secret",
      folder: "veltrix",
    });
    expect(cloudinaryConfig({ ...base, CLOUDINARY_API_SECRET: " " } as never)).toBeNull();
    expect(cloudinaryConfig({} as never)).toBeNull();
  });

  it("signs sorted params with sha1 + secret and skips empty values", () => {
    const sig = signCloudinaryParams({ timestamp: "1700000000", folder: "veltrix/x", empty: "" }, "secret");
    expect(sig).toMatch(/^[0-9a-f]{40}$/);
    expect(sig).toBe(signCloudinaryParams({ folder: "veltrix/x", timestamp: "1700000000" }, "secret"));
    expect(sig).not.toBe(signCloudinaryParams({ folder: "veltrix/y", timestamp: "1700000000" }, "secret"));
  });

  it("uploads bytes and returns secure url + public id", async () => {
    let captured: { url: string; body: FormData } | null = null;
    const fakeFetch = (async (url: string, init?: RequestInit) => {
      captured = { url: String(url), body: init?.body as FormData };
      return new Response(
        JSON.stringify({
          secure_url: "https://res.cloudinary.com/demo/image/upload/v1/veltrix/o/a.jpg",
          public_id: "veltrix/o/a",
          bytes: 4,
        }),
        { status: 200, headers: { "content-type": "application/json" } },
      );
    }) as typeof fetch;
    const result = await uploadImageToCloudinary(
      { cloudName: "demo", apiKey: "key", apiSecret: "secret", folder: "veltrix" },
      new Uint8Array([1, 2, 3, 4]),
      { filename: "a.jpg", contentType: "image/jpeg", folder: "org", fetchImpl: fakeFetch },
    );
    expect(result.url).toContain("res.cloudinary.com/demo");
    expect(result.publicId).toBe("veltrix/o/a");
    expect(captured).not.toBeNull();
    const { url, body } = captured!;
    expect(url).toBe("https://api.cloudinary.com/v1_1/demo/image/upload");
    expect(body.get("api_key")).toBe("key");
    expect(body.get("folder")).toBe("veltrix/org");
    expect(body.get("signature")).toMatch(/^[0-9a-f]{40}$/);
  });

  it("throws a readable error on an HTTP failure", async () => {
    const fakeFetch = (async () =>
      new Response(JSON.stringify({ error: { message: "Invalid Signature" } }), {
        status: 401,
        headers: { "content-type": "application/json" },
      })) as typeof fetch;
    await expect(
      uploadImageToCloudinary(
        { cloudName: "demo", apiKey: "key", apiSecret: "secret", folder: "veltrix" },
        new Uint8Array([1]),
        { filename: "a.jpg", contentType: "image/jpeg", fetchImpl: fakeFetch },
      ),
    ).rejects.toThrow(/HTTP 401.*Invalid Signature/);
  });
});
