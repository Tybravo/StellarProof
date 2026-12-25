import React from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import JobDetailDrawer from "../JobDetailDrawer";
import type { DeveloperJobDetail } from "@/types/jobs";

const SAMPLE_JOB: DeveloperJobDetail = {
  _id: "65f1a2b3c4d5e6f7a8b9c0d1",
  ownerPublicKey: "GABC1234567890",
  contentHash: "0xdeadbeef12345678",
  manifestHash: "0xcafebabe87654321",
  status: "completed",
  createdAt: "2026-01-15T10:00:00.000Z",
  updatedAt: "2026-01-15T10:05:00.000Z",
  mediaCid: "bafybeimedia123",
  manifestCid: "bafybeimanifest456",
  certificateId: "cert-999",
  teeAttestationHash: "0xattestation789",
  stellarTransactionHash: "0xstellartx000",
  spvState: {
    verified: true,
    state: "Verified",
  },
  timeline: [
    {
      stage: "pending",
      at: "2026-01-15T10:00:00.000Z",
      actor: "user",
      message: "Job queued",
    },
    {
      stage: "completed",
      at: "2026-01-15T10:05:00.000Z",
      actor: "worker",
      txHash: "0xstellartx000",
      message: "Certificate minted",
    },
  ],
};

describe("JobDetailDrawer", () => {
  it("renders nothing when closed", () => {
    const { container } = render(
      <JobDetailDrawer open={false} onClose={jest.fn()} job={SAMPLE_JOB} />,
    );
    expect(container).toBeEmptyDOMElement();
  });

  it("displays CIDs, SPV state, timestamps, timeline log, and raw JSON payload", () => {
    render(<JobDetailDrawer open onClose={jest.fn()} job={SAMPLE_JOB} />);

    expect(screen.getByRole("dialog")).toBeInTheDocument();
    expect(screen.getAllByLabelText("Status: Succeeded").length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText("bafybeimedia123")).toBeInTheDocument();
    expect(screen.getByText("bafybeimanifest456")).toBeInTheDocument();
    expect(screen.getByText("Verified")).toBeInTheDocument();
    expect(screen.getByText("cert-999")).toBeInTheDocument();
    expect(screen.getByText("Job queued")).toBeInTheDocument();
    expect(screen.getByText("Certificate minted")).toBeInTheDocument();
    expect(screen.getByTestId("job-raw-payload")).toHaveTextContent("0xdeadbeef12345678");
  });

  it("renders loading skeleton when isLoading is true", () => {
    render(<JobDetailDrawer open onClose={jest.fn()} job={null} isLoading />);
    expect(screen.getByTestId("job-drawer-loading")).toBeInTheDocument();
  });

  it("renders error alert and calls onRetry", () => {
    const onRetry = jest.fn();
    render(
      <JobDetailDrawer
        open
        onClose={jest.fn()}
        job={null}
        error="Failed to fetch job"
        onRetry={onRetry}
      />,
    );
    expect(screen.getByRole("alert")).toHaveTextContent("Failed to fetch job");
    fireEvent.click(screen.getByRole("button", { name: /retry/i }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it("calls onClose when Escape is pressed or close button is clicked", () => {
    const onClose = jest.fn();
    render(<JobDetailDrawer open onClose={onClose} job={SAMPLE_JOB} />);

    fireEvent.keyDown(document, { key: "Escape" });
    expect(onClose).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole("button", { name: /close job details drawer/i }));
    expect(onClose).toHaveBeenCalledTimes(2);
  });
});
