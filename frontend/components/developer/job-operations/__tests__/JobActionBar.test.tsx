import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { executeBatchJobAction } from "@/services/jobOperationsService";
import type { ActionableJob } from "@/types/jobOperations";
import { JobActionBar } from "../JobActionBar";

jest.mock("@/services/jobOperationsService", () => ({
  ...jest.requireActual("@/services/jobOperationsService"),
  executeBatchJobAction: jest.fn(),
}));

const mockedExecute = executeBatchJobAction as jest.MockedFunction<
  typeof executeBatchJobAction
>;

const MIXED_JOBS: ActionableJob[] = [
  {
    _id: "65b000000000000000000001",
    ownerPublicKey: "GABC123",
    contentHash: "hash-failed",
    status: "failed",
    createdAt: "2026-12-10T10:00:00.000Z",
    updatedAt: "2026-12-10T10:00:10.000Z",
    filename: "broken.png",
  },
  {
    _id: "65b000000000000000000002",
    ownerPublicKey: "GABC123",
    contentHash: "hash-pending",
    status: "pending",
    createdAt: "2026-12-11T10:00:00.000Z",
    updatedAt: "2026-12-11T10:00:02.000Z",
    filename: "queued.mp4",
  },
];

describe("JobActionBar", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("shows eligibility counts and disables actions with zero eligible jobs", () => {
    render(
      <JobActionBar
        selectedJobs={MIXED_JOBS}
        token="jwt"
        onClearSelection={jest.fn()}
      />,
    );

    expect(screen.getByText("2 jobs selected")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /retry \(1 eligible\)/i })).toBeEnabled();
    expect(screen.getByRole("button", { name: /cancel \(1 eligible\)/i })).toBeEnabled();
    expect(screen.getByRole("button", { name: /pause \(1 eligible\)/i })).toBeEnabled();
    expect(screen.getByRole("button", { name: /resume \(0 eligible\)/i })).toBeDisabled();
  });

  it("opens confirmation modal for retry and displays batch outcome summary", async () => {
    mockedExecute.mockResolvedValue({
      action: "retry",
      succeeded: [{ jobId: MIXED_JOBS[0]._id, ok: true, message: "Re-queued" }],
      failed: [],
    });
    const onActionComplete = jest.fn();

    render(
      <JobActionBar
        selectedJobs={MIXED_JOBS}
        token="jwt"
        onClearSelection={jest.fn()}
        onActionComplete={onActionComplete}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: /retry \(1 eligible\)/i }));

    expect(screen.getByRole("dialog")).toHaveTextContent(/confirm batch retry/i);
    expect(screen.getByText(/1 selected job is not eligible for retry/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Retry jobs" }));

    await waitFor(() => {
      expect(mockedExecute).toHaveBeenCalledTimes(1);
    });
    expect(onActionComplete).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("status")).toHaveTextContent(
      /retry summary: 1 succeeded/i,
    );
  });

  it("collects custom cancellation reason in the cancel confirmation modal", async () => {
    mockedExecute.mockResolvedValue({
      action: "cancel",
      succeeded: [{ jobId: MIXED_JOBS[1]._id, ok: true }],
      failed: [],
    });

    render(
      <JobActionBar
        selectedJobs={[MIXED_JOBS[1]]}
        token="jwt"
        onClearSelection={jest.fn()}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: /cancel \(1 eligible\)/i }));
    fireEvent.change(screen.getByLabelText(/cancellation reason/i), {
      target: { value: "Duplicate upload" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Cancel jobs" }));

    await waitFor(() => {
      expect(mockedExecute).toHaveBeenCalledWith(
        expect.objectContaining({
          action: "cancel",
          cancelReason: "Duplicate upload",
        }),
      );
    });
  });

  it("returns null when no jobs are selected and no result banner exists", () => {
    const { container } = render(
      <JobActionBar
        selectedJobs={[]}
        token="jwt"
        onClearSelection={jest.fn()}
      />,
    );
    expect(container.firstChild).toBeNull();
  });
});
