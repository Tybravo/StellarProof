import {
  DEFAULT_JOB_FILTERS,
  JOB_STATUSES,
  type DeveloperJob,
  type JobFilters,
  type JobSortField,
  type JobSortOrder,
  type JobStatusFilter,
  type ListJobsResult,
} from "@/services/jobService";

export interface JobManagementState {
  jobs: DeveloperJob[];
  selectedJob: DeveloperJob | null;
  filters: JobFilters;
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  isLoading: boolean;
  error: string | null;
}

export const INITIAL_JOB_MANAGEMENT_STATE: JobManagementState = {
  jobs: [],
  selectedJob: null,
  filters: { ...DEFAULT_JOB_FILTERS },
  total: 0,
  page: DEFAULT_JOB_FILTERS.page,
  limit: DEFAULT_JOB_FILTERS.limit,
  totalPages: 1,
  isLoading: false,
  error: null,
};

export type JobManagementAction =
  | { type: "FETCH_START" }
  | { type: "FETCH_SUCCESS"; payload: ListJobsResult }
  | { type: "FETCH_ERROR"; error: string }
  | { type: "SET_FILTERS"; payload: Partial<JobFilters> }
  | { type: "RESET_FILTERS" }
  | { type: "SELECT_JOB"; job: DeveloperJob | null };

export function jobManagementReducer(
  state: JobManagementState,
  action: JobManagementAction,
): JobManagementState {
  switch (action.type) {
    case "FETCH_START":
      return {
        ...state,
        isLoading: true,
        error: null,
      };
    case "FETCH_SUCCESS":
      return {
        ...state,
        isLoading: false,
        error: null,
        jobs: action.payload.data,
        total: action.payload.total,
        page: action.payload.page,
        limit: action.payload.limit,
        totalPages: action.payload.totalPages,
      };
    case "FETCH_ERROR":
      return {
        ...state,
        isLoading: false,
        error: action.error,
      };
    case "SET_FILTERS": {
      const nextFilters: JobFilters = {
        ...state.filters,
        ...action.payload,
        page:
          action.payload.page !== undefined
            ? action.payload.page
            : 1,
      };
      return {
        ...state,
        filters: nextFilters,
      };
    }
    case "RESET_FILTERS":
      return {
        ...state,
        filters: { ...DEFAULT_JOB_FILTERS },
      };
    case "SELECT_JOB":
      return {
        ...state,
        selectedJob: action.job,
      };
    default:
      return state;
  }
}

const VALID_SORT_FIELDS: readonly JobSortField[] = ["createdAt", "status", "updatedAt"];
const VALID_SORT_ORDERS: readonly JobSortOrder[] = ["asc", "desc"];

export function parseJobFiltersFromSearchParams(
  params: URLSearchParams,
  defaults: JobFilters = DEFAULT_JOB_FILTERS,
): JobFilters {
  const rawStatus = params.get("status") ?? defaults.status;
  const status: JobStatusFilter = (JOB_STATUSES as readonly string[]).includes(rawStatus)
    ? (rawStatus as JobStatusFilter)
    : defaults.status;

  const rawSortBy = params.get("sortBy") ?? defaults.sortBy;
  const sortBy: JobSortField = (VALID_SORT_FIELDS as readonly string[]).includes(rawSortBy)
    ? (rawSortBy as JobSortField)
    : defaults.sortBy;

  const rawSortOrder = params.get("sortOrder") ?? defaults.sortOrder;
  const sortOrder: JobSortOrder = (VALID_SORT_ORDERS as readonly string[]).includes(rawSortOrder)
    ? (rawSortOrder as JobSortOrder)
    : defaults.sortOrder;

  const parsedPage = Number.parseInt(params.get("page") ?? "", 10);
  const page = Number.isFinite(parsedPage) && parsedPage >= 1 ? parsedPage : defaults.page;

  const parsedLimit = Number.parseInt(params.get("limit") ?? "", 10);
  const limit =
    Number.isFinite(parsedLimit) && parsedLimit >= 1 && parsedLimit <= 200
      ? parsedLimit
      : defaults.limit;

  return {
    status,
    jobType: (params.get("jobType") ?? defaults.jobType).trim(),
    appId: (params.get("appId") ?? defaults.appId).trim(),
    createdFrom: params.get("createdFrom") ?? defaults.createdFrom,
    createdTo: params.get("createdTo") ?? defaults.createdTo,
    sortBy,
    sortOrder,
    page,
    limit,
  };
}

export function jobFiltersToSearchParams(filters: Partial<JobFilters>): URLSearchParams {
  const params = new URLSearchParams();
  if (filters.status && filters.status !== "all") params.set("status", filters.status);
  if (filters.jobType?.trim()) params.set("jobType", filters.jobType.trim());
  if (filters.appId?.trim()) params.set("appId", filters.appId.trim());
  if (filters.createdFrom) params.set("createdFrom", filters.createdFrom);
  if (filters.createdTo) params.set("createdTo", filters.createdTo);
  if (filters.sortBy && filters.sortBy !== DEFAULT_JOB_FILTERS.sortBy) {
    params.set("sortBy", filters.sortBy);
  }
  if (filters.sortOrder && filters.sortOrder !== DEFAULT_JOB_FILTERS.sortOrder) {
    params.set("sortOrder", filters.sortOrder);
  }
  if (filters.page && filters.page > 1) params.set("page", String(filters.page));
  if (filters.limit && filters.limit !== DEFAULT_JOB_FILTERS.limit) {
    params.set("limit", String(filters.limit));
  }
  return params;
}
