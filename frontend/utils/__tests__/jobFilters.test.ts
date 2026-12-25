import type { DeveloperJob, JobFilterState } from "@/types/developerJob";
import {
  DEFAULT_JOB_FILTERS,
  buildDeveloperJobsQueryParams,
  countActiveJobFilters,
  filterAndSortJobs,
  filterJobs,
  formatJobDuration,
  hasActiveJobFilters,
  isDateRangeInvalid,
  resolveJobDurationMs,
  resolveJobFileType,
  sortJobs,
} from "../jobFilters";

const BASE_JOBS: DeveloperJob[] = [
  {
    _id: "65a000000000000000000001",
    ownerPublicKey: "GABC123",
    contentHash: "aaa111222333",
    status: "pending",
    createdAt: "2026-12-01T10:00:00.000Z",
    updatedAt: "2026-12-01T10:00:05.000Z",
    filename: "hero-banner.png",
    requestId: "REQ-001",
  },
  {
    _id: "65a000000000000000000002",
    ownerPublicKey: "GABC123",
    contentHash: "bbb444555666",
    status: "completed",
    createdAt: "2026-12-05T12:00:00.000Z",
    updatedAt: "2026-12-05T12:00:12.000Z",
    filename: "launch-trailer.mp4",
    mimeType: "video/mp4",
    requestId: "REQ-002",
  },
  {
    _id: "65a000000000000000000003",
    ownerPublicKey: "GABC123",
    contentHash: "ccc777888999",
    status: "failed",
    createdAt: "2026-12-10T08:30:00.000Z",
    updatedAt: "2026-12-10T08:31:00.000Z",
    filename: "contract-audit.pdf",
    durationMs: 60000,
    requestId: "REQ-003",
  },
  {
    _id: "65a000000000000000000004",
    ownerPublicKey: "GABC123",
    contentHash: "ddd000111222",
    status: "tee_verifying",
    createdAt: "2026-12-15T23:59:59.000Z",
    updatedAt: "2026-12-16T00:00:04.000Z",
    filename: "podcast-ep12.mp3",
    timeline: [
      { stage: "pending", at: "2026-12-15T23:59:59.000Z", actor: "user" },
      { stage: "tee_verifying", at: "2026-12-16T00:00:04.000Z", actor: "oracle" },
    ],
  },
  {
    _id: "65a000000000000000000005",
    ownerPublicKey: "GABC123",
    contentHash: "eee333444555",
    status: "minting",
    createdAt: "2026-12-20T09:00:00.000Z",
    updatedAt: "2026-12-20T09:00:10.000Z",
    filename: "release-bundle.zip",
  },
];

function makeFilters(overrides: Partial<JobFilterState>): JobFilterState {
  return { ...DEFAULT_JOB_FILTERS, ...overrides };
}

describe("jobFilters utilities", () => {
  describe("resolveJobFileType", () => {
    it("prefers explicit fileType and mimeType before extension", () => {
      expect(
        resolveJobFileType({
          ...BASE_JOBS[0],
          fileType: "archive",
          filename: "looks-like-image.png",
        }),
      ).toBe("archive");
      expect(
        resolveJobFileType({
          ...BASE_JOBS[0],
          mimeType: "application/pdf",
          filename: "noext",
        }),
      ).toBe("document");
    });

    it("infers file type from filename extension and falls back to other", () => {
      expect(resolveJobFileType(BASE_JOBS[0])).toBe("image");
      expect(resolveJobFileType(BASE_JOBS[1])).toBe("video");
      expect(resolveJobFileType(BASE_JOBS[2])).toBe("document");
      expect(resolveJobFileType(BASE_JOBS[3])).toBe("audio");
      expect(resolveJobFileType(BASE_JOBS[4])).toBe("archive");
      expect(
        resolveJobFileType({
          ...BASE_JOBS[0],
          filename: "unknown.bin",
          fileType: undefined,
          mimeType: undefined,
        }),
      ).toBe("other");
    });
  });

  describe("resolveJobDurationMs & formatJobDuration", () => {
    it("resolves explicit durationMs, timeline span, and terminal timestamps", () => {
      expect(resolveJobDurationMs(BASE_JOBS[2])).toBe(60000);
      expect(resolveJobDurationMs(BASE_JOBS[3])).toBe(5000);
      expect(resolveJobDurationMs(BASE_JOBS[1])).toBe(12000);
      expect(resolveJobDurationMs(BASE_JOBS[0])).toBeNull();
    });

    it("formats durations cleanly", () => {
      expect(formatJobDuration(null)).toBe("—");
      expect(formatJobDuration(420)).toBe("420 ms");
      expect(formatJobDuration(12340)).toBe("12.3 s");
      expect(formatJobDuration(65000)).toBe("1m 5s");
      expect(formatJobDuration(3720000)).toBe("1h 2m");
    });
  });

  describe("filterJobs", () => {
    it("returns all jobs when default filters are active", () => {
      expect(filterJobs(BASE_JOBS, DEFAULT_JOB_FILTERS)).toHaveLength(5);
      expect(hasActiveJobFilters(DEFAULT_JOB_FILTERS)).toBe(false);
    });

    it("filters by single and multiple statuses", () => {
      expect(
        filterJobs(BASE_JOBS, makeFilters({ statuses: ["completed"] })).map(
          (j) => j._id,
        ),
      ).toEqual(["65a000000000000000000002"]);

      expect(
        filterJobs(
          BASE_JOBS,
          makeFilters({ statuses: ["pending", "failed"] }),
        ).map((j) => j._id),
      ).toEqual(["65a000000000000000000001", "65a000000000000000000003"]);
    });

    it("filters by inclusive UTC date range and rejects inverted ranges", () => {
      const range = filterJobs(
        BASE_JOBS,
        makeFilters({ dateFrom: "2026-12-05", dateTo: "2026-12-15" }),
      );
      expect(range.map((j) => j._id)).toEqual([
        "65a000000000000000000002",
        "65a000000000000000000003",
        "65a000000000000000000004",
      ]);

      expect(isDateRangeInvalid("2026-12-20", "2026-12-01")).toBe(true);
      expect(
        filterJobs(
          BASE_JOBS,
          makeFilters({ dateFrom: "2026-12-20", dateTo: "2026-12-01" }),
        ),
      ).toEqual([]);
    });

    it("filters by file type", () => {
      expect(
        filterJobs(BASE_JOBS, makeFilters({ fileType: "video" })).map(
          (j) => j._id,
        ),
      ).toEqual(["65a000000000000000000002"]);
      expect(
        filterJobs(BASE_JOBS, makeFilters({ fileType: "archive" })).map(
          (j) => j._id,
        ),
      ).toEqual(["65a000000000000000000005"]);
    });

    it("searches case-insensitively by job ID, filename, contentHash, or requestId", () => {
      expect(
        filterJobs(BASE_JOBS, makeFilters({ search: "00000000003" })).map(
          (j) => j._id,
        ),
      ).toEqual(["65a000000000000000000003"]);
      expect(
        filterJobs(BASE_JOBS, makeFilters({ search: "  HERO-BANNER  " })).map(
          (j) => j._id,
        ),
      ).toEqual(["65a000000000000000000001"]);
      expect(
        filterJobs(BASE_JOBS, makeFilters({ search: "bbb444" })).map(
          (j) => j._id,
        ),
      ).toEqual(["65a000000000000000000002"]);
      expect(
        filterJobs(BASE_JOBS, makeFilters({ search: "req-003" })).map(
          (j) => j._id,
        ),
      ).toEqual(["65a000000000000000000003"]);
    });
  });

  describe("sortJobs & filterAndSortJobs", () => {
    it("sorts by created time asc and desc", () => {
      expect(
        sortJobs(BASE_JOBS, { sortBy: "createdAt", sortOrder: "asc" })[0]._id,
      ).toBe("65a000000000000000000001");
      expect(
        sortJobs(BASE_JOBS, { sortBy: "createdAt", sortOrder: "desc" })[0]._id,
      ).toBe("65a000000000000000000005");
    });

    it("sorts by duration and always puts missing durations last", () => {
      const ascIds = sortJobs(BASE_JOBS, {
        sortBy: "duration",
        sortOrder: "asc",
      }).map((j) => j._id);
      expect(ascIds.slice(0, 3)).toEqual([
        "65a000000000000000000004", // 5s
        "65a000000000000000000002", // 12s
        "65a000000000000000000003", // 60s
      ]);
      expect(new Set(ascIds.slice(3))).toEqual(
        new Set(["65a000000000000000000001", "65a000000000000000000005"]),
      );

      const descIds = sortJobs(BASE_JOBS, {
        sortBy: "duration",
        sortOrder: "desc",
      }).map((j) => j._id);
      expect(descIds.slice(0, 3)).toEqual([
        "65a000000000000000000003", // 60s
        "65a000000000000000000002", // 12s
        "65a000000000000000000004", // 5s
      ]);
    });

    it("sorts by lifecycle status order", () => {
      const ascStatuses = sortJobs(BASE_JOBS, {
        sortBy: "status",
        sortOrder: "asc",
      }).map((j) => j.status);
      expect(ascStatuses).toEqual([
        "pending",
        "tee_verifying",
        "minting",
        "completed",
        "failed",
      ]);
    });

    it("combines filter and sort cleanly", () => {
      const combined = filterAndSortJobs(
        BASE_JOBS,
        makeFilters({
          statuses: ["completed", "failed", "tee_verifying"],
          dateFrom: "2026-12-01",
          dateTo: "2026-12-31",
        }),
        { sortBy: "duration", sortOrder: "desc" },
      );
      expect(combined.map((j) => j._id)).toEqual([
        "65a000000000000000000003",
        "65a000000000000000000002",
        "65a000000000000000000004",
      ]);
    });
  });

  describe("countActiveJobFilters & buildDeveloperJobsQueryParams", () => {
    it("counts active filter dimensions accurately", () => {
      const active = makeFilters({
        search: "audit",
        statuses: ["completed", "failed"],
        dateFrom: "2026-12-01",
        fileType: "document",
      });
      expect(countActiveJobFilters(active)).toBe(5);
      expect(hasActiveJobFilters(active)).toBe(true);
    });

    it("maps supported query params and avoids unsupported duration sortBy", () => {
      const params = buildDeveloperJobsQueryParams(
        makeFilters({
          statuses: ["completed"],
          dateFrom: "2026-12-01",
          dateTo: "2026-12-10",
        }),
        { sortBy: "duration", sortOrder: "asc" },
        { page: 2, limit: 50 },
      );
      expect(params.get("page")).toBe("2");
      expect(params.get("limit")).toBe("50");
      expect(params.get("status")).toBe("completed");
      expect(params.get("createdFrom")).toBe("2026-12-01T00:00:00.000Z");
      expect(params.get("createdTo")).toBe("2026-12-10T23:59:59.999Z");
      expect(params.get("sortBy")).toBe("createdAt");
      expect(params.get("sortOrder")).toBe("asc");

      const multiStatusParams = buildDeveloperJobsQueryParams(
        makeFilters({ statuses: ["pending", "failed"] }),
        { sortBy: "status", sortOrder: "desc" },
      );
      expect(multiStatusParams.get("status")).toBeNull();
      expect(multiStatusParams.get("sortBy")).toBe("status");
      expect(multiStatusParams.get("sortOrder")).toBe("desc");
    });
  });
});
