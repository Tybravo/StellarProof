import React from "react";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import "@testing-library/jest-dom";
import WebhookLogsTable from "../WebhookLogsTable";

jest.mock("@/app/context/AuthContext", () => ({
  useAuth: () => ({ token: "jwt-token" }),
}));

const ENDPOINTS = [
  { id: "wh1", url: "https://one.example/hook", isActive: true },
  { id: "wh2", url: "https://two.example/hook", isActive: false },
];

const DELIVERY = {
  id: "d1",
  eventType: "verification.completed",
  status: "delivered",
  attempts: 1,
  responseCode: 200,
  latencyMs: 120,
  createdAt: "2026-12-01T10:00:00.000Z",
  deliveredAt: "2026-12-01T10:00:01.000Z",
};

const FAILED = {
  ...DELIVERY,
  id: "d2",
  status: "failed",
  attempts: 3,
  responseCode: null,
  latencyMs: null,
  deliveredAt: null,
  nextAttemptAt: "2026-12-01T11:00:00.000Z",
};

const reply = (data: unknown, total?: number, ok = true) => ({
  ok,
  status: ok ? 200 : 500,
  json: async () => (ok ? { success: true, data, total } : { success: false, error: data }),
});

const fetchMock = jest.fn();

/** Answers the endpoint list and delivery requests from the given handlers. */
function serve(deliveries: (url: string) => unknown, endpoints: unknown = ENDPOINTS) {
  fetchMock.mockImplementation(async (url: string) =>
    url.includes("/deliveries") ? deliveries(url) : reply(endpoints),
  );
}

beforeEach(() => {
  fetchMock.mockReset();
  global.fetch = fetchMock as unknown as typeof fetch;
});

it("lists status codes and timestamps for the first endpoint", async () => {
  serve(() => reply([DELIVERY, FAILED], 2));

  render(<WebhookLogsTable />);

  const table = await screen.findByRole("table");
  const [, delivered, failed] = within(table).getAllByRole("row");
  expect(within(delivered).getByText("Delivered")).toBeInTheDocument();
  expect(within(delivered).getByText("200")).toBeInTheDocument();
  expect(within(delivered).getByText("120 ms")).toBeInTheDocument();
  expect(delivered.querySelector(`time[datetime="${DELIVERY.createdAt}"]`)).not.toBeNull();
  expect(within(failed).getByText("Failed")).toBeInTheDocument();
  expect(within(failed).getByText("No response")).toBeInTheDocument();
  expect(failed.querySelector(`time[datetime="${FAILED.nextAttemptAt}"]`)).not.toBeNull();
  expect(fetchMock).toHaveBeenCalledWith(
    expect.stringContaining("/webhooks/wh1/deliveries?limit=20&skip=0"),
    expect.objectContaining({
      headers: expect.objectContaining({ Authorization: "Bearer jwt-token" }),
    }),
  );
});

it("loads another endpoint when it is selected", async () => {
  serve((url) => reply(url.includes("wh2") ? [] : [DELIVERY], 1));
  const user = userEvent.setup();
  render(<WebhookLogsTable />);
  await screen.findByRole("table");

  await user.selectOptions(screen.getByRole("combobox", { name: /endpoint/i }), "wh2");

  expect(await screen.findByText("No deliveries recorded for this endpoint.")).toBeInTheDocument();
});

it("pages through the history", async () => {
  serve(() => reply([DELIVERY], 45));
  const user = userEvent.setup();
  render(<WebhookLogsTable />);
  expect(await screen.findByText("Page 1 of 3")).toBeInTheDocument();

  await user.click(screen.getByRole("button", { name: "Next" }));

  expect(await screen.findByText("Page 2 of 3")).toBeInTheDocument();
  expect(fetchMock).toHaveBeenLastCalledWith(expect.stringContaining("skip=20"), expect.anything());
});

it("shows an error and recovers on retry", async () => {
  serve(() => reply("Database unavailable", undefined, false));
  const user = userEvent.setup();
  render(<WebhookLogsTable />);
  expect(await screen.findByRole("alert")).toHaveTextContent("Database unavailable");

  serve(() => reply([DELIVERY], 1));
  await user.click(screen.getByRole("button", { name: /try again/i }));

  await waitFor(() => expect(screen.getByRole("table")).toBeInTheDocument());
});

it("explains when no endpoints are registered", async () => {
  serve(() => reply([]), []);

  render(<WebhookLogsTable />);

  expect(await screen.findByText("No webhook endpoints are registered yet.")).toBeInTheDocument();
});
