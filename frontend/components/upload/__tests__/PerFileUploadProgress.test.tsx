import React from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import PerFileUploadProgress from "../PerFileUploadProgress";
import type { BulkUploadItem } from "@/types/upload";

function makeItem(overrides: Partial<BulkUploadItem> = {}): BulkUploadItem {
  const file = new File(["hello"], "sample.png", { type: "image/png" });
  return {
    id: "item-1",
    file,
    name: "sample.png",
    size: 2048,
    mimeType: "image/png",
    mediaKind: "image",
    status: "queued",
    progress: 0,
    addedAt: "2026-01-15T10:00:00.000Z",
    ...overrides,
  };
}

describe("PerFileUploadProgress", () => {
  it("renders queued state with 0% progress", () => {
    render(<PerFileUploadProgress item={makeItem({ status: "queued", progress: 0 })} />);
    const bar = screen.getByRole("progressbar", { name: "sample.png upload progress" });
    expect(bar).toHaveAttribute("aria-valuenow", "0");
    expect(screen.getByText("Waiting in upload queue")).toBeInTheDocument();
  });

  it("binds uploading progress percentage to client state", () => {
    render(<PerFileUploadProgress item={makeItem({ status: "uploading", progress: 64 })} />);
    const bar = screen.getByRole("progressbar", { name: "sample.png upload progress" });
    expect(bar).toHaveAttribute("aria-valuenow", "64");
    expect(screen.getByText("64%")).toBeInTheDocument();
    expect(screen.getByText("Uploading media (64%)")).toBeInTheDocument();
  });

  it("shows full progress and CID on success", () => {
    const cid = "bafybeigdyrzt5sfp7udm7hu76uh7y26nf3efuylqabf3oclgtqy55fbzdi";
    render(
      <PerFileUploadProgress
        item={makeItem({ status: "success", progress: 90, cid })}
      />,
    );
    expect(screen.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "100");
    expect(screen.getByTestId("per-file-cid-item-1")).toHaveTextContent(cid);
  });

  it("shows error alert and triggers retry/remove callbacks", () => {
    const onRetry = jest.fn();
    const onRemove = jest.fn();
    render(
      <PerFileUploadProgress
        item={makeItem({ status: "error", progress: 30, error: "Network error" })}
        onRetry={onRetry}
        onRemove={onRemove}
      />,
    );

    expect(screen.getByRole("alert")).toHaveTextContent("Network error");
    fireEvent.click(screen.getByRole("button", { name: "Retry sample.png" }));
    expect(onRetry).toHaveBeenCalledWith("item-1");

    fireEvent.click(screen.getByRole("button", { name: "Remove sample.png" }));
    expect(onRemove).toHaveBeenCalledWith("item-1");
  });

  it("triggers cancel callback while uploading", () => {
    const onCancel = jest.fn();
    render(
      <PerFileUploadProgress
        item={makeItem({ status: "uploading", progress: 45 })}
        onCancel={onCancel}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Cancel sample.png" }));
    expect(onCancel).toHaveBeenCalledWith("item-1");
  });
});
