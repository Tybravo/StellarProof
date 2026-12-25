import {
  CANCELLED_MESSAGE,
  JOBS_ENDPOINT,
  JobApiError,
  canCancelJob,
  cancelJob,
  exportJobs,
  fetchJobs,
  retryJob,
  type Job,
} from "../jobManagementService";

const options = { token: "jwt-token" };
const fetchMock = jest.fn();

function job(id: string, extra: Partial<Job> = {}): Job {
  return {
    _id: id,
    ownerPublicKey: "GOWNER",
    contentHash: "ab".repeat(32),
    status: "pending",
    createdAt: "2026-12-01T00:00:00.000Z",
    updatedAt: "2026-12-01T00:00:00.000Z",
    ...extra,
  };
}

function reply(body: unknown, status = 200) {
  return Promise.resolve({ ok: status < 400, status, json: () => Promise.resolve(body) });
}

const page = (jobs: Job[], total = jobs.length) => reply({ success: true, data: jobs, total });

beforeEach(() => {
  fetchMock.mockReset();
  global.fetch = fetchMock as unknown as typeof fetch;
});

describe("fetchJobs", () => {
  it("sends the filters and returns the page", async () => {
    fetchMock.mockReturnValueOnce(
      reply({ success: true, data: [job("1")], total: 41, limit: 10, skip: 20 }),
    );
    const result = await fetchJobs(
      { status: "failed", dateFrom: "2026-12-01", dateTo: "2026-12-31", contentHash: "ab", limit: 10, skip: 20 },
      options,
    );

    expect(result).toEqual({ jobs: [job("1")], total: 41, limit: 10, skip: 20 });
    const [url, init] = fetchMock.mock.calls[0];
    expect(url.split("?")[0]).toBe(JOBS_ENDPOINT);
    expect(Object.fromEntries(new URL(url).searchParams)).toEqual({
      status: "failed",
      dateFrom: "2026-12-01",
      dateTo: "2026-12-31",
      contentHash: "ab",
      limit: "10",
      skip: "20",
    });
    expect(init.method).toBe("GET");
    expect(init.headers.Authorization).toBe("Bearer jwt-token");
  });

  it("leaves out filters that are not set", async () => {
    fetchMock.mockReturnValueOnce(page([]));
    await fetchJobs({}, options);
    expect(fetchMock.mock.calls[0][0]).toBe(`${JOBS_ENDPOINT}?limit=20&skip=0`);
  });

  it("does not call the API without a session", async () => {
    await expect(fetchJobs({}, { token: null })).rejects.toThrow("sign in again");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("reports the API's message and status", async () => {
    fetchMock.mockReturnValueOnce(reply({ success: false, error: "Invalid query parameters" }, 400));
    const error = await fetchJobs({}, options).catch((err: unknown) => err);
    expect(error).toBeInstanceOf(JobApiError);
    expect(error).toMatchObject({ message: "Invalid query parameters", status: 400 });
  });

  it("falls back to the status code when the body is not JSON", async () => {
    fetchMock.mockResolvedValueOnce({
      ok: false,
      status: 502,
      json: () => Promise.reject(new SyntaxError("not JSON")),
    });
    await expect(fetchJobs({}, options)).rejects.toThrow("Request failed with status 502.");
  });

  it("explains a network failure but passes an abort through", async () => {
    fetchMock.mockRejectedValueOnce(new TypeError("offline"));
    await expect(fetchJobs({}, options)).rejects.toThrow("Unable to reach");

    const abort = new DOMException("Aborted", "AbortError");
    fetchMock.mockRejectedValueOnce(abort);
    await expect(fetchJobs({}, options)).rejects.toBe(abort);
  });

  it.each([{ success: true }, { success: true, data: {}, total: 1 }, { success: true, data: [] }])(
    "rejects an unexpected body %j",
    async (body) => {
      fetchMock.mockReturnValueOnce(reply(body));
      await expect(fetchJobs({}, options)).rejects.toThrow("Unexpected response shape");
    },
  );
});

describe("retryJob", () => {
  it("returns the new job", async () => {
    fetchMock.mockReturnValueOnce(reply({ success: true, data: job("new") }, 201));
    await expect(retryJob("old", options)).resolves.toEqual(job("new"));
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe(`${JOBS_ENDPOINT}/old/retry`);
    expect(init.method).toBe("POST");
  });

  it("reports a job that has not failed", async () => {
    const message = "Only failed verification jobs can be retried";
    fetchMock.mockReturnValueOnce(reply({ success: false, error: message }, 409));
    await expect(retryJob("1", options)).rejects.toMatchObject({ message, status: 409 });
  });

  it("requires an id", async () => {
    await expect(retryJob("", options)).rejects.toThrow("Job ID is required.");
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe("cancelJob", () => {
  it("moves the job to failed with the cancellation message", async () => {
    const cancelled = job("1", { status: "failed", errorMessage: CANCELLED_MESSAGE });
    fetchMock.mockReturnValueOnce(reply({ success: true, data: cancelled }));
    await expect(cancelJob(job("1"), options)).resolves.toEqual(cancelled);

    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe(`${JOBS_ENDPOINT}/1/status`);
    expect(init.method).toBe("PATCH");
    expect(init.headers["Content-Type"]).toBe("application/json");
    expect(JSON.parse(init.body)).toEqual({ status: "failed", errorMessage: CANCELLED_MESSAGE });
  });

  it.each(["pending", "processing", "tee_verifying"] as const)("allows %s", (status) => {
    expect(canCancelJob({ status })).toBe(true);
  });

  it.each(["minting", "completed", "failed"] as const)("refuses %s", async (status) => {
    await expect(cancelJob(job("1", { status }), options)).rejects.toThrow("no longer be cancelled");
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe("exportJobs", () => {
  it("collects every page with the same filters and drops repeated jobs", async () => {
    const first = Array.from({ length: 100 }, (_, i) => job(`a${i}`));
    fetchMock.mockReturnValueOnce(page(first, 102)).mockReturnValueOnce(page([first[99], job("b")], 102));

    const file = await exportJobs("json", { status: "pending" }, options);

    expect(file.count).toBe(101);
    expect(JSON.parse(file.content)).toEqual([...first, job("b")]);
    expect(file.mimeType).toBe("application/json");
    expect(file.filename).toMatch(/^verification-jobs-\d{4}-\d{2}-\d{2}\.json$/);
    const queries = fetchMock.mock.calls.map(([url]) => new URL(url).search);
    expect(queries).toEqual(["?limit=100&skip=0&status=pending", "?limit=100&skip=100&status=pending"]);
  });

  it("stops when jobs disappear during the export", async () => {
    fetchMock.mockReturnValueOnce(page([job("1")], 5)).mockReturnValueOnce(page([], 1));
    await expect(exportJobs("json", {}, options)).resolves.toMatchObject({ count: 1 });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("escapes CSV cells and neutralises formulas", async () => {
    fetchMock.mockReturnValueOnce(
      page([
        job("1", { status: "failed", errorMessage: 'Bad "hash", line\nbreak' }),
        job("2", { status: "failed", errorMessage: "=HYPERLINK(1)" }),
      ]),
    );
    const { content } = await exportJobs("csv", {}, options);
    const prefix = `failed,${"ab".repeat(32)},2026-12-01T00:00:00.000Z,2026-12-01T00:00:00.000Z,,`;
    expect(content.split("\r\n")).toEqual([
      "_id,status,contentHash,createdAt,updatedAt,certificateId,stellarTransactionHash,errorMessage",
      `1,${prefix},"Bad ""hash"", line\nbreak"`,
      `2,${prefix},'=HYPERLINK(1)`,
    ]);
  });

  it("exports only the header when there are no jobs", async () => {
    fetchMock.mockReturnValueOnce(page([]));
    const file = await exportJobs("csv", {}, options);
    expect(file.count).toBe(0);
    expect(file.content.split("\r\n")).toHaveLength(1);
  });

  it("fails instead of returning part of the jobs", async () => {
    fetchMock
      .mockReturnValueOnce(page([job("1")], 2))
      .mockReturnValueOnce(reply({ success: false, error: "Server error" }, 500));
    await expect(exportJobs("csv", {}, options)).rejects.toThrow("Server error");
  });
});
