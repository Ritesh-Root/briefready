import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { POST } from "../app/api/review/route";
import { reviewSchema } from "../lib/review/schema";

function reviewRequest(body: unknown): Request {
  return new Request("http://localhost/api/review", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

function providerResponse(proposal: unknown): Response {
  return Response.json({
    candidates: [{
      finishReason: "STOP",
      content: { parts: [{ text: JSON.stringify(proposal) }] },
    }],
  });
}

beforeEach(() => {
  vi.stubEnv("GEMINI_API_KEY", "");
  vi.stubEnv("GEMINI_MODEL", "");
  vi.stubEnv("GEMINI_TIMEOUT_MS", "");
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("POST /api/review", () => {
  it.each([
    { request: "" },
    { request: "    " },
    { request: "a".repeat(5001) },
    { request: "Build a site.", projectType: "unspecified" },
  ])("rejects invalid requests without calling Gemini", async body => {
    vi.stubEnv("GEMINI_API_KEY", "test-key");
    const fetch = vi.fn();
    vi.stubGlobal("fetch", fetch);
    const response = await POST(reviewRequest(body));
    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: expect.any(String) });
    expect(fetch).not.toHaveBeenCalled();
  });

  it("rejects malformed JSON", async () => {
    const response = await POST(new Request("http://localhost/api/review", { method: "POST", body: "{" }));
    expect(response.status).toBe(400);
  });

  it("returns a rules-only review directly when credentials are absent", async () => {
    const fetch = vi.fn();
    vi.stubGlobal("fetch", fetch);
    const response = await POST(reviewRequest({ request: "Build a modern website quickly" }));
    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(reviewSchema.parse(await response.json()).mode).toBe("rules-only");
    expect(fetch).not.toHaveBeenCalled();
  });

  it("uses one structured Gemini call on success", async () => {
    vi.stubEnv("GEMINI_API_KEY", "test-key");
    vi.stubEnv("GEMINI_MODEL", "custom-gemini");
    const fetch = vi.fn<typeof globalThis.fetch>().mockResolvedValue(providerResponse({
      projectType: "website",
      findings: [{ kind: "deliverable", quote: "a pet adoption directory" }],
    }));
    vi.stubGlobal("fetch", fetch);
    const response = await POST(reviewRequest({ request: "Build a website with a pet adoption directory." }));
    const review = reviewSchema.parse(await response.json());
    expect(review.mode).toBe("gemini");
    expect(review.deliverables.map(item => item.text)).toContain("a pet adoption directory");
    expect(fetch).toHaveBeenCalledTimes(1);
    const [url, init] = fetch.mock.calls[0];
    expect(url).toBe("https://generativelanguage.googleapis.com/v1beta/models/custom-gemini:generateContent");
    expect(init?.headers).toMatchObject({ "x-goog-api-key": "test-key" });
    const { generationConfig } = JSON.parse(String(init?.body));
    expect(generationConfig).toMatchObject({
      responseMimeType: "application/json",
      responseJsonSchema: { type: "object" },
    });
  });

  it("retries a malformed proposal and accepts a valid second response", async () => {
    vi.stubEnv("GEMINI_API_KEY", "test-key");
    const fetch = vi.fn<typeof globalThis.fetch>()
      .mockResolvedValueOnce(providerResponse({ projectType: "website", findings: [{ quote: "website" }] }))
      .mockResolvedValueOnce(providerResponse({ projectType: "website", findings: [] }));
    vi.stubGlobal("fetch", fetch);
    const response = await POST(reviewRequest({ request: "Build a website." }));
    expect(reviewSchema.parse(await response.json()).mode).toBe("gemini");
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it("falls back after two invalid responses", async () => {
    vi.stubEnv("GEMINI_API_KEY", "test-key");
    const fetch = vi.fn<typeof globalThis.fetch>().mockImplementation(async () =>
      Response.json({ candidates: [{ content: { parts: [{ text: "malformed" }] } }] }),
    );
    vi.stubGlobal("fetch", fetch);
    const response = await POST(reviewRequest({ request: "Build a website." }));
    expect(reviewSchema.parse(await response.json()).mode).toBe("rules-only");
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it("aborts both timed-out attempts and falls back", async () => {
    vi.stubEnv("GEMINI_API_KEY", "test-key");
    vi.stubEnv("GEMINI_TIMEOUT_MS", "5");
    const fetch = vi.fn<typeof globalThis.fetch>().mockImplementation(() => new Promise(() => {}));
    vi.stubGlobal("fetch", fetch);
    const response = await POST(reviewRequest({ request: "Build a website." }));
    expect(reviewSchema.parse(await response.json()).mode).toBe("rules-only");
    expect(fetch).toHaveBeenCalledTimes(2);
    expect(fetch.mock.calls.every(([, init]) => init?.signal?.aborted)).toBe(true);
  });
});
