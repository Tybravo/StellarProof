import React from "react";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import WebhooksPage from "../page";
import { WEBHOOKS_ENDPOINT } from "@/services/webhookService";

jest.mock("@/app/context/AuthContext", () => ({
  useAuth: () => ({ token: "jwt-token" }),
}));

const mockAddToast = jest.fn();
jest.mock("@/context/ToastContext", () => ({
  useToast: () => ({ addToast: mockAddToast }),
}));

const URL_VALUE = "https://example.com/hooks";

function reply(data: unknown, status = 200) {
  return Promise.resolve({
    ok: status < 400,
    status,
    json: () =>
      Promise.resolve(status < 400 ? { success: true, data } : { success: false, error: data }),
  });
}

const fetchMock = jest.fn();

beforeEach(() => {
  jest.clearAllMocks();
  fetchMock.mockReset();
  global.fetch = fetchMock as unknown as typeof fetch;
});

async function renderLoaded() {
  const user = userEvent.setup();
  render(<WebhooksPage />);
  await screen.findByText("No webhooks registered yet.");
  return user;
}

const urlField = () => screen.getByLabelText("Endpoint URL");
const save = () => screen.getByRole("button", { name: "Save webhook" });

describe("WebhooksPage", () => {
  it("saves the webhook URL and reveals the signing secret once", async () => {
    fetchMock.mockReturnValueOnce(reply([])).mockReturnValueOnce(
      reply(
        {
          id: "1",
          url: URL_VALUE,
          events: ["verification.completed", "verification.failed"],
          isActive: true,
          secret: "whsec_value",
        },
        201,
      ),
    );
    const user = await renderLoaded();

    await user.type(urlField(), URL_VALUE);
    await user.click(save());

    expect(await screen.findByTestId("revealed-secret")).toHaveTextContent("whsec_value");
    const [url, init] = fetchMock.mock.calls[1];
    expect(url).toBe(WEBHOOKS_ENDPOINT);
    expect(init.method).toBe("POST");
    expect(init.headers.Authorization).toBe("Bearer jwt-token");
    expect(JSON.parse(init.body)).toEqual({
      url: URL_VALUE,
      events: ["verification.completed", "verification.failed"],
    });
    expect(screen.getByText(URL_VALUE)).toBeInTheDocument();
    expect(urlField()).toHaveValue("");

    await user.click(screen.getByRole("checkbox", { name: /I have saved/ }));
    await user.click(screen.getByRole("button", { name: "Done" }));
    await waitFor(() => expect(screen.queryByText("whsec_value")).not.toBeInTheDocument());
  });

  it.each([
    ["", "Enter your endpoint URL"],
    ["not a url", "Enter a full URL"],
    ["http://example.com/hooks", "Use an https:// URL"],
    ["https://user:pass@example.com/hooks", "Remove the username and password"],
  ])("rejects %p without calling the API", async (value, message) => {
    fetchMock.mockReturnValueOnce(reply([]));
    const user = await renderLoaded();

    if (value) await user.type(urlField(), value);
    await user.click(save());

    expect(await screen.findByRole("alert")).toHaveTextContent(message);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("requires at least one event", async () => {
    fetchMock.mockReturnValueOnce(reply([]));
    const user = await renderLoaded();

    await user.type(urlField(), URL_VALUE);
    await user.click(screen.getByRole("checkbox", { name: "Verification completed" }));
    await user.click(screen.getByRole("checkbox", { name: "Verification failed" }));
    await user.click(save());

    expect(await screen.findByRole("alert")).toHaveTextContent("Select at least one event");
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("shows the API error and keeps the typed URL when saving fails", async () => {
    fetchMock
      .mockReturnValueOnce(reply([]))
      .mockReturnValueOnce(reply("A webhook for this URL is already registered", 409));
    const user = await renderLoaded();

    await user.type(urlField(), URL_VALUE);
    await user.click(save());

    expect(await screen.findByRole("alert")).toHaveTextContent("already registered");
    expect(urlField()).toHaveValue(URL_VALUE);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("offers a retry when the list cannot be loaded", async () => {
    fetchMock
      .mockReturnValueOnce(Promise.reject(new TypeError("offline")))
      .mockReturnValueOnce(reply([{ id: "1", url: URL_VALUE, events: [], isActive: false }]));
    const user = userEvent.setup();
    render(<WebhooksPage />);

    expect(await screen.findByRole("alert")).toHaveTextContent("Unable to reach");
    await user.click(screen.getByRole("button", { name: "Try again" }));

    expect(await screen.findByText(URL_VALUE)).toBeInTheDocument();
    expect(screen.getByText("Paused")).toBeInTheDocument();
  });

  it("fires a test webhook payload and displays the JSON response", async () => {
    fetchMock
      .mockReturnValueOnce(
        reply([{ id: "wh-1", url: URL_VALUE, events: ["verification.completed"], isActive: true }]),
      )
      .mockReturnValueOnce(
        reply({
          webhookId: "wh-1",
          targetUrl: URL_VALUE,
          event: "certificate.minted",
          statusCode: 200,
          ok: true,
          durationMs: 42,
          responseBody: { received: true, id: "evt_123" },
          sentAt: "2026-12-22T12:00:00.000Z",
        }),
      );
    const user = userEvent.setup();
    render(<WebhooksPage />);

    await screen.findByText(URL_VALUE);
    await user.selectOptions(
      screen.getByLabelText(`Test event for ${URL_VALUE}`),
      "certificate.minted",
    );
    await user.click(screen.getByRole("button", { name: `Send test webhook to ${URL_VALUE}` }));

    const responsePanel = await screen.findByTestId("webhook-test-response-wh-1");
    expect(responsePanel).toHaveTextContent("HTTP 200");
    expect(responsePanel).toHaveTextContent("certificate.minted · 42ms");
    expect(responsePanel).toHaveTextContent('"received": true');

    const [url, init] = fetchMock.mock.calls[1];
    expect(url).toBe(`${WEBHOOKS_ENDPOINT}/wh-1/test`);
    expect(init.method).toBe("POST");
    expect(JSON.parse(init.body)).toEqual({ event: "certificate.minted" });
  });

  it("shows an error alert when sending a test webhook fails", async () => {
    fetchMock
      .mockReturnValueOnce(
        reply([{ id: "wh-2", url: URL_VALUE, events: ["job.created"], isActive: true }]),
      )
      .mockReturnValueOnce(reply("Endpoint timed out", 504));
    const user = userEvent.setup();
    render(<WebhooksPage />);

    await screen.findByText(URL_VALUE);
    await user.click(screen.getByRole("button", { name: `Send test webhook to ${URL_VALUE}` }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Endpoint timed out");
  });
});
