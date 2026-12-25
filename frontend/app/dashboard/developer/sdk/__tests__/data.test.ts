/** @jest-environment node */
import { fetchRateLimit } from "../data";
import { highlightSample, languages, samples } from "../samples";

afterEach(() => jest.restoreAllMocks());

test("normalizes server counts without confusing exhausted and unavailable limits", async () => {
  const fetch = jest.spyOn(globalThis, "fetch")
    .mockResolvedValueOnce(Response.json({ data: { limit: 100, remaining: 0, resetSeconds: "7" } }))
    .mockResolvedValueOnce(Response.json({ data: { limit: null, remaining: null, resetSeconds: null } }));
  const signal = new AbortController().signal;
  await expect(fetchRateLimit({ token: "test-session" }, signal)).resolves.toEqual({
    limit: 100, remaining: 0, resetSeconds: 7,
  });
  await expect(fetchRateLimit({ token: "test-session" }, signal)).resolves.toBeNull();
  expect(fetch).toHaveBeenCalledWith(expect.stringContaining("/developer/rate-limit"), expect.objectContaining({
    headers: { Authorization: "Bearer test-session" },
  }));
});

test("uses the rate-limit headers on a 429 and prevents redirects when verifying a key", async () => {
  const fetch = jest.spyOn(globalThis, "fetch")
    .mockResolvedValueOnce(new Response(null, {
      status: 429,
      headers: { "RateLimit-Limit": "10", "RateLimit-Remaining": "0", "RateLimit-Reset": "15" },
    }))
    .mockResolvedValueOnce(new Response(null, { status: 401 }));
  const signal = new AbortController().signal;
  await expect(fetchRateLimit({ token: "test-session" }, signal)).resolves.toEqual({
    limit: 10, remaining: 0, resetSeconds: 15,
  });
  await expect(fetchRateLimit({ apiKey: "test-placeholder" }, signal)).rejects.toThrow("could not be authenticated");
  expect(fetch).toHaveBeenLastCalledWith(expect.stringContaining("/developer/sdk/rate-limit"), expect.objectContaining({
    redirect: "error",
    headers: { "X-Api-Key": "test-placeholder" },
  }));
});

test.each(languages)("highlights the placeholder-based $label example", ({ id }) => {
  expect(samples[id]).toContain("STELLARPROOF_API_KEY");
  expect(samples[id]).toContain("/api/v1/developer/sdk/rate-limit");
  expect(highlightSample(id)).toContain('<span class="token');
});
