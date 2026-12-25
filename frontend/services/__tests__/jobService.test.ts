import {
  DEVELOPER_JOBS_ENDPOINT,
  getDeveloperJobById,
  listDeveloperJobs,
  type DeveloperJob,
} from "../jobService";

function mockJsonResponse(body: unknown, status = 200) {
  return Promise.resolve({
    ok: status < 400,
    status,
    json: () => Promise.resolve(body),
  } as Response);
}

const SAMPLE_JOB: DeveloperJob = {
  _id: "65f1a2b3c4d5e6f7a8b9c0d1",
  ownerPublicKey: "GABC123",
  contentHash: "0xdeadbeef",
  status: "completed",
  createdAt: "2026-12-20T10:00:00.000Z",
  updatedAt: "2026-12-20T10:05:00.000Z",
  certificateId: "cert-1",
};

describe("jobService", () => {
  const fetchMock = jest.fn();

  beforeEach(() => {
    fetchMock.mockReset();
    global.fetch = fetchMock as unknown as typeof fetch;
  });

  describe("listDeveloperJobs", () => {
    it("serializes active filters and returns paginated jobs", async () => {
      fetchMock.mockReturnValueOnce(
        mockJsonResponse({
          success: true,
          data: [SAMPLE_JOB],
          total: 1,
          page: 2,
          limit: 10,
          totalPages: 3,
        }),
      );

      const result = await listDeveloperJobs(
        {
          status: "completed",
          jobType: "spv",
          appId: "app-42",
          createdFrom: "2026-12-01",
          createdTo: "2026-12-22",
          sortBy: "updatedAt",
          sortOrder: "asc",
          page: 2,
          limit: 10,
        },
        { token: "jwt-123" },
      );

      expect(result).toEqual({
        data: [SAMPLE_JOB],
        total: 1,
        page: 2,
        limit: 10,
        totalPages: 3,
      });

      const [calledUrl, init] = fetchMock.mock.calls[0];
      const url = new URL(calledUrl);
      expect(calledUrl.startsWith(DEVELOPER_JOBS_ENDPOINT)).toBe(true);
      expect(url.searchParams.get("status")).toBe("completed");
      expect(url.searchParams.get("jobType")).toBe("spv");
      expect(url.searchParams.get("appId")).toBe("app-42");
      expect(url.searchParams.get("createdFrom")).toBe("2026-12-01");
      expect(url.searchParams.get("createdTo")).toBe("2026-12-22");
      expect(url.searchParams.get("sortBy")).toBe("updatedAt");
      expect(url.searchParams.get("sortOrder")).toBe("asc");
      expect(url.searchParams.get("page")).toBe("2");
      expect(url.searchParams.get("limit")).toBe("10");
      expect(init.headers).toEqual({
        Accept: "application/json",
        Authorization: "Bearer jwt-123",
      });
    });

    it("omits 'all' status from query parameters", async () => {
      fetchMock.mockReturnValueOnce(
        mockJsonResponse({ success: true, data: [], total: 0, page: 1, limit: 20, totalPages: 1 }),
      );

      await listDeveloperJobs({ status: "all", page: 1 }, { token: "jwt-123" });

      const [calledUrl] = fetchMock.mock.calls[0];
      const url = new URL(calledUrl);
      expect(url.searchParams.has("status")).toBe(false);
    });

    it("throws when token is missing", async () => {
      await expect(listDeveloperJobs({}, { token: null })).rejects.toThrow("session has expired");
      expect(fetchMock).not.toHaveBeenCalled();
    });

    it("throws API error message on non-OK response", async () => {
      fetchMock.mockReturnValueOnce(
        mockJsonResponse({ success: false, error: "Invalid query parameters" }, 400),
      );

      await expect(listDeveloperJobs({}, { token: "jwt-123" })).rejects.toThrow(
        "Invalid query parameters",
      );
    });

    it("throws friendly error on network failure", async () => {
      fetchMock.mockRejectedValueOnce(new TypeError("Failed to fetch"));

      await expect(listDeveloperJobs({}, { token: "jwt-123" })).rejects.toThrow(
        "Unable to reach the StellarProof API",
      );
    });

    it("throws when response data is not an array", async () => {
      fetchMock.mockReturnValueOnce(mockJsonResponse({ success: true, data: { invalid: true } }));

      await expect(listDeveloperJobs({}, { token: "jwt-123" })).rejects.toThrow(
        "Unexpected response shape",
      );
    });
  });

  describe("getDeveloperJobById", () => {
    it("fetches a single job by ID", async () => {
      fetchMock.mockReturnValueOnce(mockJsonResponse({ success: true, data: SAMPLE_JOB }));

      const job = await getDeveloperJobById(SAMPLE_JOB._id, { token: "jwt-123" });
      expect(job).toEqual(SAMPLE_JOB);
      expect(fetchMock.mock.calls[0][0]).toBe(`${DEVELOPER_JOBS_ENDPOINT}/${SAMPLE_JOB._id}`);
    });

    it("rejects empty job ID without calling fetch", async () => {
      await expect(getDeveloperJobById("   ", { token: "jwt-123" })).rejects.toThrow(
        "Job ID is required",
      );
      expect(fetchMock).not.toHaveBeenCalled();
    });

    it("throws when job is not found", async () => {
      fetchMock.mockReturnValueOnce(
        mockJsonResponse({ success: false, error: "Job not found" }, 404),
      );

      await expect(getDeveloperJobById("missing-id", { token: "jwt-123" })).rejects.toThrow(
        "Job not found",
      );
    });
  });
});
