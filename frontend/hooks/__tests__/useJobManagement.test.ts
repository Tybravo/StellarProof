import {
  INITIAL_JOB_MANAGEMENT_STATE,
  jobFiltersToSearchParams,
  jobManagementReducer,
  parseJobFiltersFromSearchParams,
} from "../useJobManagement";
import { DEFAULT_JOB_FILTERS, type DeveloperJob } from "@/services/jobService";

const MOCK_JOB: DeveloperJob = {
  _id: "job-1",
  ownerPublicKey: "GKEY",
  contentHash: "0xabc",
  status: "processing",
  createdAt: "2026-12-20T00:00:00.000Z",
  updatedAt: "2026-12-20T00:01:00.000Z",
};

describe("jobManagementReducer", () => {
  it("transitions to loading and clears error on FETCH_START", () => {
    const prev = { ...INITIAL_JOB_MANAGEMENT_STATE, error: "Previous error" };
    const next = jobManagementReducer(prev, { type: "FETCH_START" });
    expect(next.isLoading).toBe(true);
    expect(next.error).toBeNull();
  });

  it("stores jobs and pagination metadata on FETCH_SUCCESS", () => {
    const loading = { ...INITIAL_JOB_MANAGEMENT_STATE, isLoading: true };
    const next = jobManagementReducer(loading, {
      type: "FETCH_SUCCESS",
      payload: {
        data: [MOCK_JOB],
        total: 25,
        page: 2,
        limit: 10,
        totalPages: 3,
      },
    });
    expect(next.isLoading).toBe(false);
    expect(next.error).toBeNull();
    expect(next.jobs).toEqual([MOCK_JOB]);
    expect(next.total).toBe(25);
    expect(next.page).toBe(2);
    expect(next.limit).toBe(10);
    expect(next.totalPages).toBe(3);
  });

  it("stores error and stops loading on FETCH_ERROR", () => {
    const loading = { ...INITIAL_JOB_MANAGEMENT_STATE, isLoading: true };
    const next = jobManagementReducer(loading, {
      type: "FETCH_ERROR",
      error: "Network timeout",
    });
    expect(next.isLoading).toBe(false);
    expect(next.error).toBe("Network timeout");
  });

  it("resets page to 1 when non-page filter changes via SET_FILTERS", () => {
    const paged = {
      ...INITIAL_JOB_MANAGEMENT_STATE,
      filters: { ...DEFAULT_JOB_FILTERS, page: 4 },
    };
    const next = jobManagementReducer(paged, {
      type: "SET_FILTERS",
      payload: { status: "failed", jobType: "spv" },
    });
    expect(next.filters.status).toBe("failed");
    expect(next.filters.jobType).toBe("spv");
    expect(next.filters.page).toBe(1);
  });

  it("preserves explicit page in SET_FILTERS", () => {
    const next = jobManagementReducer(INITIAL_JOB_MANAGEMENT_STATE, {
      type: "SET_FILTERS",
      payload: { page: 3 },
    });
    expect(next.filters.page).toBe(3);
  });

  it("restores defaults on RESET_FILTERS", () => {
    const filtered = {
      ...INITIAL_JOB_MANAGEMENT_STATE,
      filters: {
        ...DEFAULT_JOB_FILTERS,
        status: "failed" as const,
        appId: "app-1",
        page: 5,
      },
    };
    const next = jobManagementReducer(filtered, { type: "RESET_FILTERS" });
    expect(next.filters).toEqual(DEFAULT_JOB_FILTERS);
  });

  it("sets and clears selectedJob on SELECT_JOB", () => {
    const selected = jobManagementReducer(INITIAL_JOB_MANAGEMENT_STATE, {
      type: "SELECT_JOB",
      job: MOCK_JOB,
    });
    expect(selected.selectedJob).toEqual(MOCK_JOB);

    const cleared = jobManagementReducer(selected, {
      type: "SELECT_JOB",
      job: null,
    });
    expect(cleared.selectedJob).toBeNull();
  });
});

describe("job filter URL search param helpers", () => {
  it("parses valid URLSearchParams and falls back on invalid values", () => {
    const params = new URLSearchParams(
      "status=completed&jobType=%20spv%20&appId=app-9&createdFrom=2026-12-01&sortBy=status&sortOrder=asc&page=3&limit=50",
    );
    expect(parseJobFiltersFromSearchParams(params)).toEqual({
      status: "completed",
      jobType: "spv",
      appId: "app-9",
      createdFrom: "2026-12-01",
      createdTo: "",
      sortBy: "status",
      sortOrder: "asc",
      page: 3,
      limit: 50,
    });

    const invalid = new URLSearchParams("status=bogus&sortBy=unknown&sortOrder=sideways&page=-2&limit=999");
    expect(parseJobFiltersFromSearchParams(invalid)).toEqual(DEFAULT_JOB_FILTERS);
  });

  it("serializes only non-default filters to URLSearchParams", () => {
    expect(jobFiltersToSearchParams(DEFAULT_JOB_FILTERS).toString()).toBe("");

    const qs = jobFiltersToSearchParams({
      ...DEFAULT_JOB_FILTERS,
      status: "failed",
      jobType: "spv",
      page: 2,
      sortOrder: "asc",
    }).toString();

    expect(qs).toBe("status=failed&jobType=spv&sortOrder=asc&page=2");
  });
});
