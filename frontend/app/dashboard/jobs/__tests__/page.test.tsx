import React from "react";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import JobsDashboardPage from "../page";
import { DEVELOPER_JOBS_ENDPOINT } from "@/services/jobService";

const mockReplace = jest.fn();
let mockSearchParams = new URLSearchParams();

jest.mock("next/navigation", () => ({
  useRouter: () => ({ replace: mockReplace }),
  usePathname: () => "/dashboard/jobs",
  useSearchParams: () => mockSearchParams,
}));

jest.mock("@/app/context/AuthContext", () => ({
  useAuth: () => ({ token: "jwt-token" }),
}));

function replyJobs(data: unknown[]) {
  return Promise.resolve({
    ok: true,
    status: 200,
    json: () =>
      Promise.resolve({
        success: true,
        data,
        total: data.length,
        page: 1,
        limit: 20,
        totalPages: 1,
      }),
  });
}

describe("JobsDashboardPage", () => {
  const fetchMock = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
    mockSearchParams = new URLSearchParams();
    fetchMock.mockReset();
    global.fetch = fetchMock as unknown as typeof fetch;
  });

  it("initializes filters from URL search params and fetches matching jobs", async () => {
    mockSearchParams = new URLSearchParams("status=failed&jobType=spv");
    fetchMock.mockReturnValueOnce(
      replyJobs([
        {
          _id: "job-99",
          ownerPublicKey: "GKEY",
          contentHash: "0x1234",
          status: "failed",
          createdAt: "2026-12-22T00:00:00.000Z",
          updatedAt: "2026-12-22T00:01:00.000Z",
        },
      ]),
    );

    render(<JobsDashboardPage />);

    expect(await screen.findByText("job-99")).toBeInTheDocument();
    expect(screen.getByLabelText("Status")).toHaveValue("failed");
    expect(screen.getByLabelText("Job Type")).toHaveValue("spv");

    const [calledUrl] = fetchMock.mock.calls[0];
    expect(calledUrl).toContain(`${DEVELOPER_JOBS_ENDPOINT}?`);
    expect(calledUrl).toContain("status=failed");
    expect(calledUrl).toContain("jobType=spv");
  });

  it("syncs filter changes to URL search params", async () => {
    fetchMock.mockReturnValue(replyJobs([]));
    const user = userEvent.setup();

    render(<JobsDashboardPage />);
    await screen.findByText("No jobs match the current filters.");

    await user.selectOptions(screen.getByLabelText("Status"), "completed");
    await waitFor(() => {
      expect(mockReplace).toHaveBeenCalledWith("/dashboard/jobs?status=completed", {
        scroll: false,
      });
    });
  });

  it("clears URL search params when resetting active filters", async () => {
    mockSearchParams = new URLSearchParams("status=completed&jobType=spv");
    fetchMock.mockReturnValue(replyJobs([]));
    const user = userEvent.setup();

    render(<JobsDashboardPage />);
    await screen.findByText("No jobs match the current filters.");

    await user.click(screen.getByRole("button", { name: "Reset filters" }));
    expect(mockReplace).toHaveBeenLastCalledWith("/dashboard/jobs", { scroll: false });
  });
});
