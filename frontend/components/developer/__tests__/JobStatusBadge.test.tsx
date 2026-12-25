import React from "react";
import { render, screen } from "@testing-library/react";
import JobStatusBadge, { normalizeJobStatus } from "../JobStatusBadge";

describe("JobStatusBadge", () => {
  it.each([
    ["queued", "queued", "Queued"],
    ["pending", "queued", "Queued"],
    ["processing", "processing", "Processing"],
    ["running", "processing", "Processing"],
    ["tee_verifying", "processing", "Processing"],
    ["minting", "processing", "Processing"],
    ["succeeded", "succeeded", "Succeeded"],
    ["completed", "succeeded", "Succeeded"],
    ["failed", "failed", "Failed"],
    ["canceled", "canceled", "Canceled"],
    ["cancelled", "canceled", "Canceled"],
  ])("maps status %p to %s (%s)", (input, expectedCanonical, expectedLabel) => {
    expect(normalizeJobStatus(input)).toBe(expectedCanonical);
    render(<JobStatusBadge status={input} />);
    const badge = screen.getByLabelText(`Status: ${expectedLabel}`);
    expect(badge).toHaveAttribute("data-status", expectedCanonical);
    expect(badge).toHaveTextContent(expectedLabel);
  });

  it("renders a dot indicator instead of icon when showIcon is false", () => {
    const { container } = render(<JobStatusBadge status="succeeded" showIcon={false} />);
    expect(container.querySelector("svg")).toBeNull();
    expect(screen.getByText("Succeeded")).toBeInTheDocument();
  });

  it("applies compact padding for size='sm'", () => {
    render(<JobStatusBadge status="queued" size="sm" />);
    const badge = screen.getByLabelText("Status: Queued");
    expect(badge.className).toContain("py-0.5");
  });
});
