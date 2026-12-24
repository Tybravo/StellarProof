import React from "react";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import ApiJobsDashboard from "@/components/developer/jobs/ApiJobsDashboard";
import JobListView from "@/components/developer/jobs/JobListView";
import JobGridView from "@/components/developer/jobs/JobGridView";
import JobTableView from "@/components/developer/jobs/JobTableView";
import {
  getVerificationJobStats,
  listVerificationJobs,
  retryVerificationJob,
  type VerificationJob,
} from "@/services/verificationJobsService";

const mockUseAuth = jest.fn();

jest.mock("@/app/context/AuthContext", () => ({
  useAuth: () => mockUseAuth(),
}));

jest.mock("@/services/verificationJobsService", () => {
  const actual = jest.requireActual("@/services/verificationJobsService");
  return {
    ...actual,
    listVerificationJobs: jest.fn(),
    getVerificationJobStats: jest.fn(),
    retryVerificationJob: jest.fn(),
  };
});

const mockedListJobs = listVerificationJobs as jest.MockedFunction<typeof listVerificationJobs>;
const mockedGetStats = getVerificationJobStats as jest.MockedFunction<typeof getVerificationJobStats>;
const mockedRetryJob = retryVerificationJob as jest.MockedFunction<typeof retryVerificationJob>;

const SAMPLE_JOBS: VerificationJob[] = [
  {
    _id: "65f1a2b3c4d5e6f7a8b9c001",
    ownerPublicKey: "GAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAWHF",
    contentHash: "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
    manifestHash: "bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb",
    mediaCid: "bafybeigdyrzt5sfp7udm7hu76uh7y26nf3efuylqabf3oclgtqy55fbzdi",
    manifestCid: "bafybeihkoviema7g3gxyt6la7vd5ho32ictqbilu3ezgg63q2s5g6w2hhi",
    filename: "studio-master.png",
    thumbnailUrl: "https://example.com/thumb.png",
    status: "completed",
    progress: 100,
    certificateId: "cert-123",
    createdAt: "2026-03-01T10:00:00.000Z",
    updatedAt: "2026-03-01T10:00:45.000Z",
  },
  {
    _id: "65f1a2b3c4d5e6f7a8b9c002",
    ownerPublicKey: "GAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAWHF",
    contentHash: "cccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccc",
    filename: "launch-clip.mp4",
    status: "tee_verifying",
    progress: 65,
    createdAt: "2026-03-01T11:00:00.000Z",
    updatedAt: "2026-03-01T11:00:20.000Z",
  },
  {
    _id: "65f1a2b3c4d5e6f7a8b9c003",
    ownerPublicKey: "GAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAWHF",
    contentHash: "dddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddd",
    filename: "corrupted-frame.jpg",
    status: "failed",
    errorMessage: "TEE signature verification failed",
    errorCount: 2,
    durationMs: 12500,
    createdAt: "2026-03-01T12:00:00.000Z",
    updatedAt: "2026-03-01T12:00:12.500Z",
  },
];

describe("ApiJobsDashboard (#956)", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    window.localStorage.clear();
    mockUseAuth.mockReturnValue({ token: "test-jwt-token" });
    mockedListJobs.mockResolvedValue({
      jobs: SAMPLE_JOBS,
      total: SAMPLE_JOBS.length,
      limit: 20,
      skip: 0,
    });
    mockedGetStats.mockResolvedValue({
      counts: {
        pending: 0,
        processing: 0,
        tee_verifying: 1,
        minting: 0,
        completed: 1,
        failed: 1,
      },
      total: 3,
      successRate: 0.5,
    });
    mockedRetryJob.mockResolvedValue({
      ...SAMPLE_JOBS[2],
      status: "pending",
      errorMessage: undefined,
    });
  });

  it("prompts unauthenticated users to sign in", () => {
    mockUseAuth.mockReturnValue({ token: null });
    render(<ApiJobsDashboard />);
    expect(screen.getByRole("status")).toHaveTextContent(/sign in/i);
    expect(mockedListJobs).not.toHaveBeenCalled();
  });

  it("renders header stats and switches between Table, List, and Grid views", async () => {
    const user = userEvent.setup();
    render(<ApiJobsDashboard />);

    await waitFor(() => {
      expect(screen.getByRole("region", { name: /api verification jobs table/i })).toBeInTheDocument();
    });

    expect(screen.getByText("50% success rate")).toBeInTheDocument();
    expect(screen.getByText("studio-master.png")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "List" }));
    expect(screen.getByRole("list", { name: /api verification jobs list/i })).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Grid" }));
    expect(screen.getByText("launch-clip.mp4")).toBeInTheDocument();
    expect(screen.getAllByRole("progressbar")).toHaveLength(3);
  });

  it("passes date-range parameters when selecting a preset or custom range", async () => {
    const user = userEvent.setup();
    render(<ApiJobsDashboard />);

    await waitFor(() => expect(mockedListJobs).toHaveBeenCalledTimes(1));

    await user.selectOptions(screen.getByLabelText("Date range"), "24h");
    await waitFor(() => {
      expect(mockedListJobs).toHaveBeenLastCalledWith(
        expect.objectContaining({
          dateFrom: expect.any(String),
          dateTo: expect.any(String),
        }),
        expect.objectContaining({ token: "test-jwt-token" }),
      );
    });

    await user.selectOptions(screen.getByLabelText("Date range"), "custom");
    await user.type(screen.getByLabelText("Date from"), "2026-03-01");
    await waitFor(() => {
      expect(mockedListJobs).toHaveBeenLastCalledWith(
        expect.objectContaining({
          dateFrom: "2026-03-01T00:00:00.000Z",
        }),
        expect.objectContaining({ token: "test-jwt-token" }),
      );
    });
  });

  it("shows error state and recovers on retry", async () => {
    const user = userEvent.setup();
    mockedListJobs.mockRejectedValueOnce(new Error("API unavailable"));
    render(<ApiJobsDashboard />);

    await waitFor(() => {
      expect(screen.getByRole("alert")).toHaveTextContent("API unavailable");
    });

    await user.click(screen.getByRole("button", { name: /try again/i }));
    await waitFor(() => {
      expect(screen.getByText("studio-master.png")).toBeInTheDocument();
    });
  });
});

describe("JobListView (#957)", () => {
  it("renders compact rows with job ID, thumbnail, status badge, progress %, and created time", () => {
    render(<JobListView jobs={SAMPLE_JOBS} />);

    expect(screen.getByRole("list", { name: /api verification jobs list/i })).toBeInTheDocument();
    expect(screen.getByAltText("studio-master.png")).toHaveAttribute(
      "src",
      "https://example.com/thumb.png",
    );
    expect(screen.getByText("Completed")).toBeInTheDocument();
    expect(screen.getByText("100%")).toBeInTheDocument();
    expect(screen.getByText("65%")).toBeInTheDocument();
  });

  it("renders empty state when there are no jobs", () => {
    render(<JobListView jobs={[]} />);
    expect(screen.getByRole("status")).toHaveTextContent(/no verification jobs/i);
  });
});

describe("JobGridView (#958)", () => {
  it("renders card grid with individual progress bars and retry for failed jobs", async () => {
    const user = userEvent.setup();
    const onRetry = jest.fn();
    render(<JobGridView jobs={SAMPLE_JOBS} onRetry={onRetry} />);

    expect(screen.getByText("studio-master.png")).toBeInTheDocument();
    expect(screen.getByText("launch-clip.mp4")).toBeInTheDocument();
    expect(screen.getAllByRole("progressbar")).toHaveLength(3);

    await user.click(screen.getByRole("button", { name: /retry/i }));
    expect(onRetry).toHaveBeenCalledWith("65f1a2b3c4d5e6f7a8b9c003");
  });
});

describe("JobTableView (#959)", () => {
  it("renders dense table with CIDs, duration, error count, and actions", async () => {
    const user = userEvent.setup();
    const onRetry = jest.fn();
    render(<JobTableView jobs={SAMPLE_JOBS} onRetry={onRetry} />);

    for (const heading of [
      "Job ID",
      "Filename",
      "Media CID",
      "Manifest CID",
      "Status",
      "Duration",
      "Errors",
      "Actions",
    ]) {
      expect(screen.getByRole("columnheader", { name: heading })).toBeInTheDocument();
    }

    expect(screen.getByText("45s")).toBeInTheDocument();
    expect(screen.getByText("2")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /view certificate cert-123/i })).toHaveAttribute(
      "href",
      "/certificate/cert-123",
    );

    await user.click(screen.getByRole("button", { name: /retry job 65f1a2b3c4d5e6f7a8b9c003/i }));
    expect(onRetry).toHaveBeenCalledWith("65f1a2b3c4d5e6f7a8b9c003");
  });
});
