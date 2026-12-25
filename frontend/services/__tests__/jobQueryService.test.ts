import { DEVELOPER_JOBS_URL, JobQueryError, listDeveloperJobs } from "../jobQueryService";
import { DEFAULT_JOB_FILTERS, DEFAULT_JOB_SORT } from "@/utils/jobFilters";

const MOCK_JOB = {
  _id: "65a000000000000000000001",
  ownerPublicKey: "GABC123",
  contentHash: "abc123",
  status: "completed" as const,
  createdAt: "2026-12-10T00:00:00.000Z",
  updatedAt: "2026-12-10T00:01:00.000Z",
};

describe("jobQueryService", () => {
  const originalFetch = global.fetch;

  afterEach(() => {
    global.fetch = originalFetch;
    jest.restoreAllMocks();
  });

  it("requests developer jobs with bearer token and query params", async () => {
    const fetchMock = jest.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({
        success: true,
        data: [MOCK_JOB],
        total: 1,
        page: 1,
        limit: 20,
        totalPages: 1,
      }),
    });
    global.fetch = fetchMock as unknown as typeof fetch;

    const controller = new AbortController();
    const result = await listDeveloperJobs({
      token: "jwt-token",
      filters: { ...DEFAULT_JOB_FILTERS, statuses: ["completed"] },
      sort: DEFAULT_JOB_SORT,
      pagination: { page: 1, limit: 20 },
      signal: controller.signal,
    });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url.startsWith(`${DEVELOPER_JOBS_URL}?`)).toBe(true);
    expect(url).toContain("status=completed");
    expect(url).toContain("sortBy=createdAt");
    expect(url).toContain("sortOrder=desc");
    expect(init.headers).toEqual({
      Accept: "application/json",
      Authorization: "Bearer jwt-token",
    });
    expect(init.signal).toBe(controller.signal);
    expect(result.items).toEqual([MOCK_JOB]);
    expect(result.total).toBe(1);
  });

  it("throws JobQueryError when API returns an error envelope", async () => {
    global.fetch = jest.fn().mockResolvedValue({
      ok: false,
      status: 400,
      json: async () => ({ success: false, error: "Invalid status value" }),
    }) as unknown as typeof fetch;

    await expect(
      listDeveloperJobs({
        token: "jwt-token",
        filters: DEFAULT_JOB_FILTERS,
        sort: DEFAULT_JOB_SORT,
      }),
    ).rejects.toMatchObject({
      name: "JobQueryError",
      message: "Invalid status value",
      status: 400,
    });
  });

  it("wraps network failures in JobQueryError", async () => {
    global.fetch = jest
      .fn()
      .mockRejectedValue(new TypeError("Failed to fetch")) as unknown as typeof fetch;

    await expect(
      listDeveloperJobs({
        token: "jwt-token",
        filters: DEFAULT_JOB_FILTERS,
        sort: DEFAULT_JOB_SORT,
      }),
    ).rejects.toBeInstanceOf(JobQueryError);
  });
});
