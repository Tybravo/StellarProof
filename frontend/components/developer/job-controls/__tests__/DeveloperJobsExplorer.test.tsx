import React from "react";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { useAuth } from "@/app/context/AuthContext";
import { listDeveloperJobs } from "@/services/jobQueryService";
import type { DeveloperJob } from "@/types/developerJob";
import { DeveloperJobsExplorer } from "../DeveloperJobsExplorer";

jest.mock("@/app/context/AuthContext", () => ({
  useAuth: jest.fn(),
}));

jest.mock("@/services/jobQueryService", () => ({
  listDeveloperJobs: jest.fn(),
}));

const mockedUseAuth = useAuth as jest.MockedFunction<typeof useAuth>;
const mockedListJobs = listDeveloperJobs as jest.MockedFunction<typeof listDeveloperJobs>;

const SAMPLE_JOBS: DeveloperJob[] = [
  {
    _id: "65a000000000000000000101",
    ownerPublicKey: "GABC123",
    contentHash: "hash-image-111",
    status: "completed",
    createdAt: "2026-12-10T10:00:00.000Z",
    updatedAt: "2026-12-10T10:00:08.000Z",
    filename: "poster.png",
  },
  {
    _id: "65a000000000000000000102",
    ownerPublicKey: "GABC123",
    contentHash: "hash-doc-222",
    status: "failed",
    createdAt: "2026-12-12T10:00:00.000Z",
    updatedAt: "2026-12-12T10:00:40.000Z",
    filename: "audit-report.pdf",
  },
];

describe("DeveloperJobsExplorer", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockedUseAuth.mockReturnValue({
      token: "test-token",
      user: null,
      isAuthenticated: true,
      isInitialized: true,
      login: jest.fn(),
      register: jest.fn(),
      linkWallet: jest.fn(),
      logout: jest.fn(),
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

    render(<DeveloperJobsExplorer />);
    expect(screen.getByRole("status")).toHaveTextContent(/sign in/i);
    expect(mockedListJobs).not.toHaveBeenCalled();
  });

  it("loads jobs, applies debounced search, filters, and resets empty matches", async () => {
    mockedListJobs.mockResolvedValue({
      items: SAMPLE_JOBS,
      total: 2,
      page: 1,
      limit: 100,
      totalPages: 1,
    });

    jest.useFakeTimers();
    try {
      render(<DeveloperJobsExplorer />);

      await act(async () => {
        await Promise.resolve();
        await Promise.resolve();
      });

      expect(screen.getAllByText("poster.png").length).toBeGreaterThan(0);
      expect(screen.getAllByText("audit-report.pdf").length).toBeGreaterThan(0);

      // Debounced search filters down to audit-report.pdf after 300ms
      fireEvent.change(screen.getByRole("searchbox"), {
        target: { value: "audit" },
      });
      act(() => {
        jest.advanceTimersByTime(300);
      });

      expect(screen.queryByText("poster.png")).not.toBeInTheDocument();
      expect(screen.getAllByText("audit-report.pdf").length).toBeGreaterThan(0);

      // Combine with incompatible file type filter to verify empty state + reset
      fireEvent.change(screen.getByLabelText("File type"), {
        target: { value: "video" },
      });
      expect(
        screen.getByText(/no jobs match your current search or filters/i),
      ).toBeInTheDocument();

      fireEvent.click(screen.getByRole("button", { name: /reset filters/i }));
      expect(screen.getAllByText("poster.png").length).toBeGreaterThan(0);
      expect(screen.getAllByText("audit-report.pdf").length).toBeGreaterThan(0);
    } finally {
      jest.useRealTimers();
    }
  });

  it("renders error alert and retries on button click", async () => {
    mockedListJobs
      .mockRejectedValueOnce(new Error("API temporarily unavailable"))
      .mockResolvedValueOnce({
        items: SAMPLE_JOBS,
        total: 2,
        page: 1,
        limit: 100,
        totalPages: 1,
      });

    render(<DeveloperJobsExplorer />);

    await waitFor(() => {
      expect(screen.getByRole("alert")).toHaveTextContent(
        "API temporarily unavailable",
      );
    });

    fireEvent.click(screen.getByRole("button", { name: /try again/i }));

    await waitFor(() => {
      expect(screen.getAllByText("poster.png").length).toBeGreaterThan(0);
    });
    expect(mockedListJobs).toHaveBeenCalledTimes(2);
  });
});
