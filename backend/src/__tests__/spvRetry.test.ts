/**
 * SPV gateway timeout, retry and degraded-mode logging (issue #711).
 */
jest.mock("../config/env", () => ({
  env: {
    PINATA_GATEWAY_URL: "https://gateway.invalid/ipfs",
    SPV_FETCH_TIMEOUT_MS: 30_000,
    SPV_FETCH_MAX_RETRIES: 2,
    SPV_MAX_MEDIA_BYTES: 1_000_000,
    SPV_MAX_MANIFEST_BYTES: 100_000,
  },
}));

import crypto from "crypto";
import { Keypair } from "@stellar/stellar-sdk";
import { CidFetchError, CidFetchService } from "../services/cidFetch.service";
import { SpvBridgeError, SpvBridgeService } from "../services/spvBridge.service";
import logger from "../utils/logger";

const MEDIA_CID = "QmYwAPJzv5CZsnA625s3Xf2nemtYgPpHdWEz79ojWnPbdG";
const MANIFEST_CID = "bafybeigdyrzt5sfp7udm7hu76uh7y26nf3efuylqabf3oclgtqy55fbzdi";

let warn: jest.SpyInstance;

beforeEach(() => {
  warn = jest.spyOn(logger, "warn").mockImplementation(() => logger);
});
afterEach(() => warn.mockRestore());

const degradedLogs = () => warn.mock.calls.map((call) => call[1] as Record<string, unknown>);

function service(fetchFn: jest.Mock, timeoutMs = 1_000): CidFetchService {
  return new CidFetchService(
    {
      gatewayUrl: "https://gateway.invalid/ipfs",
      timeoutMs,
      maxMediaBytes: 1_000,
      maxManifestBytes: 1_000,
      retryDelayMs: 1,
    },
    fetchFn as unknown as typeof fetch
  );
}

/** Never answers; settles only when the request is aborted. */
const hang = (_url: string, init: RequestInit): Promise<Response> =>
  new Promise((_resolve, reject) => {
    init.signal?.addEventListener("abort", () => reject(init.signal?.reason));
  });

describe("SPV retry policy", () => {
  it("recovers on the third attempt and logs each degraded one", async () => {
    const fetchFn = jest
      .fn()
      .mockRejectedValueOnce(new TypeError("fetch failed"))
      .mockResolvedValueOnce(new Response(null, { status: 503 }))
      .mockResolvedValueOnce(new Response("ok"));

    await expect(service(fetchFn).fetchMedia(MEDIA_CID)).resolves.toMatchObject({ size: 2 });

    expect(fetchFn).toHaveBeenCalledTimes(3);
    expect(degradedLogs()).toEqual([
      expect.objectContaining({ event: "spv_degraded", cid: MEDIA_CID, attempt: 1, maxAttempts: 3, willRetry: true }),
      expect.objectContaining({ attempt: 2, willRetry: true, reason: expect.stringContaining("503") }),
    ]);
  });

  it("times out each attempt and gives up after two retries", async () => {
    const fetchFn = jest.fn(hang);

    const error = await service(fetchFn, 20).fetchMedia(MEDIA_CID).catch((e: unknown) => e);

    expect(error).toBeInstanceOf(CidFetchError);
    expect(fetchFn).toHaveBeenCalledTimes(3);
    expect(new Set(fetchFn.mock.calls.map(([, init]) => init.signal)).size).toBe(3);
    expect(degradedLogs()).toHaveLength(3);
    expect(degradedLogs()[2]).toMatchObject({ attempt: 3, willRetry: false, timedOut: true });
  });

  it("retries a body that fails part-way through", async () => {
    const broken = new Response(
      new ReadableStream({ start: (controller) => controller.error(new Error("socket hang up")) })
    );
    const fetchFn = jest.fn().mockResolvedValueOnce(broken).mockResolvedValueOnce(new Response("ok"));

    await expect(service(fetchFn).fetchMedia(MEDIA_CID)).resolves.toMatchObject({ size: 2 });
  });

  it.each([
    ["an HTTP 403", () => new Response(null, { status: 403 })],
    ["an oversized object", () => new Response("x".repeat(2_000))],
  ])("neither retries nor logs %s", async (_label, response) => {
    const fetchFn = jest.fn(async () => response());

    await expect(service(fetchFn).fetchMedia(MEDIA_CID)).rejects.toBeInstanceOf(CidFetchError);

    expect(fetchFn).toHaveBeenCalledTimes(1);
    expect(warn).not.toHaveBeenCalled();
  });

  it("applies the same policy to the SPV bridge", async () => {
    const fetchFn = jest.fn().mockResolvedValue(new Response(null, { status: 502 }));
    const bridge = new SpvBridgeService(
      {
        enableMockFallback: false,
        networkGatewayUrl: "https://gateway.invalid/ipfs",
        fetchTimeoutMs: 1_000,
        maxMediaBytes: 1_000,
        maxManifestBytes: 1_000,
        retryDelayMs: 1,
      },
      fetchFn as unknown as typeof fetch
    );

    await expect(
      bridge.verify({
        mediaCid: MEDIA_CID,
        manifestCid: MANIFEST_CID,
        requester: Keypair.fromRawEd25519Seed(crypto.randomBytes(32)).publicKey(),
      })
    ).rejects.toBeInstanceOf(SpvBridgeError);

    expect(fetchFn).toHaveBeenCalledTimes(3);
    expect(degradedLogs()).toHaveLength(3);
  });
});
