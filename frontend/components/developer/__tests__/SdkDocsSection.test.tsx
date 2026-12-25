import React from "react";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import SdkDocsSection, { formatPlaygroundRequest, SDK_TABS } from "../SdkDocsSection";

describe("SdkDocsSection", () => {
  const writeTextMock = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
    writeTextMock.mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText: writeTextMock },
      configurable: true,
    });
  });

  it("switches language tabs and updates the displayed SDK snippet", async () => {
    const user = userEvent.setup();
    render(<SdkDocsSection />);

    const curlTab = screen.getByRole("tab", { name: "cURL" });
    const tsTab = screen.getByRole("tab", { name: "TypeScript" });
    const pyTab = screen.getByRole("tab", { name: "Python" });

    expect(curlTab).toHaveAttribute("aria-selected", "true");
    expect(screen.getByTestId("sdk-code-snippet")).toHaveTextContent("curl -X POST");

    await user.click(tsTab);
    expect(tsTab).toHaveAttribute("aria-selected", "true");
    expect(curlTab).toHaveAttribute("aria-selected", "false");
    expect(screen.getByTestId("sdk-code-snippet")).toHaveTextContent("StellarProofClient");

    await user.click(pyTab);
    expect(pyTab).toHaveAttribute("aria-selected", "true");
    expect(screen.getByTestId("sdk-code-snippet")).toHaveTextContent("from stellarproof import");
  });

  it("copies the active tab snippet and playground request to the clipboard", async () => {
    const user = userEvent.setup();
    const clipboardSpy = jest
      .spyOn(navigator.clipboard, "writeText")
      .mockResolvedValue(undefined);
    render(<SdkDocsSection />);

    await user.click(screen.getByRole("tab", { name: "TypeScript" }));
    await user.click(screen.getByRole("button", { name: "Copy TypeScript snippet" }));

    await waitFor(() => {
      expect(clipboardSpy).toHaveBeenCalledWith(SDK_TABS[1].snippet);
    });
    expect(screen.getByText("Copied TypeScript snippet")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Copy playground request" }));
    await waitFor(() => {
      expect(clipboardSpy).toHaveBeenCalledTimes(2);
    });
    expect(clipboardSpy.mock.calls[1][0]).toContain(
      "curl -X POST https://api.stellarproof.com/api/v1/verification/jobs",
    );
  });

  it("updates formatted playground request when endpoint and inputs change", async () => {
    const user = userEvent.setup();
    render(<SdkDocsSection />);

    const apiKeyInput = screen.getByLabelText("API Key");
    await user.clear(apiKeyInput);
    await user.type(apiKeyInput, "sp_test_999");

    const hashInput = screen.getByLabelText("Content Hash");
    await user.clear(hashInput);
    await user.type(hashInput, "0x998877");

    const preview = screen.getByTestId("playground-formatted-request");
    expect(preview).toHaveTextContent('"Authorization": "Bearer sp_test_999"');
    expect(preview).toHaveTextContent('"contentHash": "0x998877"');

    await user.selectOptions(screen.getByLabelText("Endpoint"), "list_jobs");
    await user.selectOptions(screen.getByLabelText("Status Query Param"), "failed");

    expect(preview).toHaveTextContent('"method": "GET"');
    expect(preview).toHaveTextContent("https://api.stellarproof.com/api/v1/developer/jobs?status=failed");
    expect(preview).not.toHaveTextContent('"body"');
  });
});

describe("formatPlaygroundRequest", () => {
  it("formats POST create_job, GET list_jobs, and GET list_webhooks requests", () => {
    const createReq = formatPlaygroundRequest({
      endpoint: "create_job",
      apiKey: "key-1",
      contentHash: "0xabc",
      statusFilter: "all",
    });
    expect(createReq.method).toBe("POST");
    expect(createReq.url).toBe("https://api.stellarproof.com/api/v1/verification/jobs");
    expect(createReq.headers["Content-Type"]).toBe("application/json");
    expect(createReq.body).toEqual({ contentHash: "0xabc", jobType: "spv" });

    const listJobsReq = formatPlaygroundRequest({
      endpoint: "list_jobs",
      apiKey: "",
      contentHash: "",
      statusFilter: "completed",
    });
    expect(listJobsReq.method).toBe("GET");
    expect(listJobsReq.url).toBe("https://api.stellarproof.com/api/v1/developer/jobs?status=completed");
    expect(listJobsReq.headers.Authorization).toBe("Bearer <API_KEY>");
    expect(listJobsReq.body).toBeNull();

    const webhooksReq = formatPlaygroundRequest({
      endpoint: "list_webhooks",
      apiKey: "key-2",
      contentHash: "",
      statusFilter: "all",
    });
    expect(webhooksReq.method).toBe("GET");
    expect(webhooksReq.url).toBe("https://api.stellarproof.com/api/v1/developer/webhooks");
  });
});
