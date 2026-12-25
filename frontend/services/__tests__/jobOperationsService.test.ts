import type { ActionableJob } from "@/types/jobOperations";
import {
  DEVELOPER_JOBS_LIST_URL,
  DEVELOPER_USAGE_SUMMARY_URL,
  JobOperationsError,
  VERIFICATION_JOBS_URL,
  cancelVerificationJob,
  computeAverageProcessingTimeMs,
  executeBatchJobAction,
  fetchJobMetrics,
  formatDurationMs,
  getEligibleJobsForAction,
  normalizeSuccessRatePercent,
  retryVerificationJob,
} from "../jobOperationsService";

const JOBS: ActionableJob[] = [
  {
    _id: "65b000000000000000000001",
    ownerPublicKey: "GABC123",
    contentHash: "hash-1",
    status: "failed",
    createdAt: "2026-12-10T10:00:00.000Z",
    updatedAt: "2026-12-10T10:00:20.000Z",
  },
  {
    _id: "65b000000000000000000002",
    ownerPublicKey: "GABC123",
    contentHash: "hash-2",
    status: "pending",
    createdAt: "2026-12-11T10:00:00.000Z",
    updatedAt: "2026-12-11T10:00:05.000Z",
  },
  {
    _id: "65b000000000000000000003",
    ownerPublicKey: "GABC123",
    contentHash: "hash-3",
    status: "completed",
    createdAt: "2026-12-12T10:00:00.000Z",
    updatedAt: "2026-12-12T10:00:10.000Z",
  },
  {
    _id: "65b000000000000000000004",
    ownerPublicKey: "GABC123",
    contentHash: "hash-4",
    status: "processing",
    createdAt: "2026-12-13T10:00:00.000Z",
    updatedAt: "2026-12-13T10:00:02.000Z",
  },
];

describe("jobOperationsService", () => {
  const originalFetch = global.fetch;

  afterEach(() => {
    global.fetch = originalFetch;
    jest.restoreAllMocks();
  });

  describe("pure helpers", () => {
    it("computes average processing time from terminal and explicit durationMs jobs", () => {
      const result = computeAverageProcessingTimeMs([
        JOBS[0], // 20s
        JOBS[1], // pending, excluded
        JOBS[2], // 10s
      ]);
      expect(result).toEqual({ avgMs: 15000, sampleCount: 2 });

      expect(
        computeAverageProcessingTimeMs([JOBS[1]]),
      ).toEqual({ avgMs: null, sampleCount: 0 });
    });

    it("formats durations and normalizes success rates", () => {
      expect(formatDurationMs(null)).toBe("—");
      expect(formatDurationMs(350)).toBe("350 ms");
      expect(formatDurationMs(15000)).toBe("15.0 s");
      expect(formatDurationMs(125000)).toBe("2m 5s");
      expect(normalizeSuccessRatePercent(0.9459, "ratio")).toBe(94.59);
      expect(normalizeSuccessRatePercent(82.4, "percent")).toBe(82.4);
      expect(normalizeSuccessRatePercent(140, "percent")).toBe(100);
    });

    it("filters eligible jobs per action including pausedIds", () => {
      const paused = new Set([JOBS[3]._id]);
      expect(getEligibleJobsForAction(JOBS, "retry", paused).map((j) => j._id)).toEqual([
        JOBS[0]._id,
      ]);
      expect(getEligibleJobsForAction(JOBS, "cancel", paused).map((j) => j._id)).toEqual([
        JOBS[1]._id,
        JOBS[3]._id,
      ]);
      expect(getEligibleJobsForAction(JOBS, "pause", paused).map((j) => j._id)).toEqual([
        JOBS[1]._id,
      ]);
      expect(getEligibleJobsForAction(JOBS, "resume", paused).map((j) => j._id)).toEqual([
        JOBS[3]._id,
      ]);
    });
  });

  describe("fetchJobMetrics", () => {
    it("loads usage summary and computes average processing time from recent jobs", async () => {
      const fetchMock = jest.fn(async (url: string) => {
        if (url.startsWith(DEVELOPER_USAGE_SUMMARY_URL)) {
          return {
            ok: true,
            status: 200,
            json: async () => ({
              success: true,
              data: {
                period: {
                  from: "2026-11-23T00:00:00.000Z",
                  to: "2026-12-23T00:00:00.000Z",
                },
                totalJobs: 10,
                statusCounts: { queued: 1, running: 2, succeeded: 6, failed: 1 },
                successRate: 85.71,
              },
            }),
          };
        }
        if (url.startsWith(DEVELOPER_JOBS_LIST_URL)) {
          return {
            ok: true,
            status: 200,
            json: async () => ({
              success: true,
              data: JOBS,
            }),
          };
        }
        throw new Error(`Unexpected URL: ${url}`);
      });
      global.fetch = fetchMock as unknown as typeof fetch;

      const metrics = await fetchJobMetrics({ token: "jwt", periodDays: 30 });
      expect(metrics).toMatchObject({
        totalJobs: 10,
        successRate: 85.71,
        avgProcessingTimeMs: 15000,
        processingTimeSampleCount: 2,
        failedCount: 1,
        queuedCount: 1,
        runningCount: 2,
        succeededCount: 6,
      });
    });

    it("throws JobOperationsError when summary API fails", async () => {
      global.fetch = jest.fn().mockResolvedValue({
        ok: false,
        status: 500,
        json: async () => ({ success: false, error: "Server error" }),
      }) as unknown as typeof fetch;

      await expect(
        fetchJobMetrics({ token: "jwt", periodDays: 7 }),
      ).rejects.toMatchObject({
        name: "JobOperationsError",
        message: "Server error",
        status: 500,
      });
    });
  });

  describe("job actions", () => {
    it("retries a failed job and cancels an active job with reason", async () => {
      const fetchMock = jest
        .fn()
        .mockResolvedValueOnce({
          ok: true,
          status: 201,
          json: async () => ({
            success: true,
            data: { ...JOBS[0], _id: "65b000000000000000000099", status: "pending" },
          }),
        })
        .mockResolvedValueOnce({
          ok: true,
          status: 200,
          json: async () => ({
            success: true,
            data: { ...JOBS[1], status: "failed", errorMessage: "User stop" },
          }),
        });
      global.fetch = fetchMock as unknown as typeof fetch;

      const retried = await retryVerificationJob(JOBS[0]._id, "jwt");
      expect(retried.status).toBe("pending");
      expect(fetchMock.mock.calls[0][0]).toBe(
        `${VERIFICATION_JOBS_URL}/${JOBS[0]._id}/retry`,
      );
      expect((fetchMock.mock.calls[0][1] as RequestInit).method).toBe("POST");

      const cancelled = await cancelVerificationJob(JOBS[1]._id, "jwt", "User stop");
      expect(cancelled.status).toBe("failed");
      expect(fetchMock.mock.calls[1][0]).toBe(
        `${VERIFICATION_JOBS_URL}/${JOBS[1]._id}/status`,
      );
      expect((fetchMock.mock.calls[1][1] as RequestInit).method).toBe("PATCH");
      expect(JSON.parse(String((fetchMock.mock.calls[1][1] as RequestInit).body))).toEqual({
        status: "failed",
        errorMessage: "User stop",
      });
    });

    it("executes batch actions with partial failures and reports 501 for pause without handler", async () => {
      global.fetch = jest
        .fn()
        .mockResolvedValueOnce({
          ok: true,
          status: 200,
          json: async () => ({ success: true, data: { ...JOBS[1], status: "failed" } }),
        })
        .mockResolvedValueOnce({
          ok: false,
          status: 409,
          json: async () => ({ success: false, error: "Transition conflict" }),
        }) as unknown as typeof fetch;

      const cancelResult = await executeBatchJobAction({
        action: "cancel",
        jobs: JOBS,
        token: "jwt",
      });
      expect(cancelResult.succeeded).toHaveLength(1);
      expect(cancelResult.failed).toHaveLength(1);
      expect(cancelResult.failed[0].message).toBe("Transition conflict");

      const pauseResult = await executeBatchJobAction({
        action: "pause",
        jobs: [JOBS[1]],
        token: "jwt",
      });
      expect(pauseResult.succeeded).toHaveLength(0);
      expect(pauseResult.failed).toHaveLength(1);
      expect(pauseResult.failed[0].message).toMatch(/not yet enabled/i);

      // With custom handler, pause succeeds
      const onPause = jest.fn().mockResolvedValue(undefined);
      const customPause = await executeBatchJobAction({
        action: "pause",
        jobs: [JOBS[1]],
        token: "jwt",
        onPause,
      });
      expect(onPause).toHaveBeenCalledWith(JOBS[1]._id);
      expect(customPause.succeeded).toHaveLength(1);
      expect(JobOperationsError).toBeDefined();
    });
  });
});
