import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { useAuth } from "@/app/context/AuthContext";
import { fetchJobMetrics } from "@/services/jobOperationsService";
import type { JobMetricsSummary } from "@/types/jobOperations";
import { JobMetricsCards } from "../JobMetricsCards";

jest.mock("@/app/context/AuthContext", () => ({
  useAuth: jest.fn(),
}));

jest.mock("@/services/jobOperationsService", () => ({
  ...jest.requireActual("@/services/jobOperationsService"),
  fetchJobMetrics: jest.fn(),
}));

const mockedUseAuth = useAuth as jest.MockedFunction<typeof useAuth>;
const mockedFetchJobMetrics = fetchJobMetrics as jest.MockedFunction<
  typeof fetchJobMetrics
>;

const METRICS: JobMetricsSummary = {
  period: {
    from: "2026-11-23T00:00:00.000Z",
    to: "2026-12-23T00:00:00.000Z",
  },
  totalJobs: 120,
  successRate: 92.5,
  avgProcessingTimeMs: 14200,
  processingTimeSampleCount: 40,
  failedCount: 9,
  queuedCount: 3,
  runningCount: 5,
  succeededCount: 103,
  source: "usage-summary",
};

describe("JobMetricsCards", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockedUseAuth.mockReturnValue({
      token: "test-jwt",
      user: null,
      isAuthenticated: true,
      isInitialized: true,
      login: jest.fn(),
      register: jest.fn(),
      linkWallet: jest.fn(),
      logout: jest.fn(),
    });
  });

  it("renders all four summary metric cards fetched from API", async () => {
    mockedFetchJobMetrics.mockResolvedValue(METRICS);

    render(<JobMetricsCards />);

    await waitFor(() => {
      expect(screen.getByTestId("metric-card-total")).toHaveTextContent("120");
    });

    expect(screen.getByTestId("metric-card-success-rate")).toHaveTextContent("92.5%");
    expect(screen.getByTestId("metric-card-avg-time")).toHaveTextContent("14.2 s");
    expect(screen.getByTestId("metric-card-failed")).toHaveTextContent("9");
  });

  it("refetches when changing period range", async () => {
    mockedFetchJobMetrics.mockResolvedValue(METRICS);

    render(<JobMetricsCards />);
    await waitFor(() => {
      expect(mockedFetchJobMetrics).toHaveBeenCalledTimes(1);
    });

    fireEvent.click(screen.getByRole("button", { name: "7d" }));

    await waitFor(() => {
      expect(mockedFetchJobMetrics).toHaveBeenCalledTimes(2);
    });
    expect(mockedFetchJobMetrics.mock.calls[1][0]).toMatchObject({
      periodDays: 7,
    });
  });

  it("shows error banner and retries", async () => {
    mockedFetchJobMetrics
      .mockRejectedValueOnce(new Error("Metrics service offline"))
      .mockResolvedValueOnce(METRICS);

    render(<JobMetricsCards />);

    await waitFor(() => {
      expect(screen.getByRole("alert")).toHaveTextContent("Metrics service offline");
    });

    fireEvent.click(screen.getByRole("button", { name: /try again/i }));

    await waitFor(() => {
      expect(screen.getByTestId("metric-card-total")).toHaveTextContent("120");
    });
  });

  it("shows sign-in notice when unauthenticated", () => {
    mockedUseAuth.mockReturnValue({
      token: null,
      user: null,
      isAuthenticated: false,
      isInitialized: true,
      login: jest.fn(),
      register: jest.fn(),
      linkWallet: jest.fn(),
      logout: jest.fn(),
    });

    render(<JobMetricsCards />);
    expect(screen.getByRole("status")).toHaveTextContent(/sign in/i);
    expect(mockedFetchJobMetrics).not.toHaveBeenCalled();
  });
});
