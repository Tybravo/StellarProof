import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { useAuth } from "@/app/context/AuthContext";
import {
  fetchDeveloperJobsForOperations,
  fetchJobMetrics,
} from "@/services/jobOperationsService";
import type { ActionableJob } from "@/types/jobOperations";
import { JobOperationsDashboard } from "../JobOperationsDashboard";

jest.mock("@/app/context/AuthContext", () => ({
  useAuth: jest.fn(),
}));

jest.mock("@/services/jobOperationsService", () => ({
  ...jest.requireActual("@/services/jobOperationsService"),
  fetchDeveloperJobsForOperations: jest.fn(),
  fetchJobMetrics: jest.fn(),
}));

const mockedUseAuth = useAuth as jest.MockedFunction<typeof useAuth>;
const mockedFetchJobs = fetchDeveloperJobsForOperations as jest.MockedFunction<
  typeof fetchDeveloperJobsForOperations
>;
const mockedFetchMetrics = fetchJobMetrics as jest.MockedFunction<
  typeof fetchJobMetrics
>;

const SAMPLE_JOBS: ActionableJob[] = [
  {
    _id: "65b000000000000000000011",
    ownerPublicKey: "GABC123",
    contentHash: "hash-a",
    status: "failed",
    createdAt: "2026-12-10T10:00:00.000Z",
    updatedAt: "2026-12-10T10:00:15.000Z",
    filename: "video.mp4",
  },
  {
    _id: "65b000000000000000000012",
    ownerPublicKey: "GABC123",
    contentHash: "hash-b",
    status: "pending",
    createdAt: "2026-12-12T10:00:00.000Z",
    updatedAt: "2026-12-12T10:00:02.000Z",
    filename: "photo.png",
  },
];

describe("JobOperationsDashboard", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockedUseAuth.mockReturnValue({
      token: "jwt-token",
      user: null,
      isAuthenticated: true,
      isInitialized: true,
      login: jest.fn(),
      register: jest.fn(),
      linkWallet: jest.fn(),
      logout: jest.fn(),
    });
    mockedFetchMetrics.mockResolvedValue({
      period: {
        from: "2026-11-23T00:00:00.000Z",
        to: "2026-12-23T00:00:00.000Z",
      },
      totalJobs: 2,
      successRate: 0,
      avgProcessingTimeMs: 15000,
      processingTimeSampleCount: 1,
      failedCount: 1,
      queuedCount: 1,
      runningCount: 0,
      succeededCount: 0,
      source: "usage-summary",
    });
    mockedFetchJobs.mockResolvedValue(SAMPLE_JOBS);
  });

  it("loads metrics and jobs and activates the batch action bar on selection", async () => {
    render(<JobOperationsDashboard />);

    await waitFor(() => {
      expect(screen.getByText("video.mp4")).toBeInTheDocument();
    });
    expect(screen.getByTestId("metric-card-total")).toHaveTextContent("2");

    fireEvent.click(screen.getByLabelText("Select all jobs"));

    expect(screen.getByText("2 jobs selected")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /retry \(1 eligible\)/i })).toBeEnabled();
    expect(screen.getByRole("button", { name: /cancel \(1 eligible\)/i })).toBeEnabled();

    fireEvent.click(screen.getByRole("button", { name: /clear selection/i }));
    expect(screen.queryByText("2 jobs selected")).not.toBeInTheDocument();
  });
});
