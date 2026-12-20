import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";

import ApiKeysPage from "../page";
import { API_KEYS_ENDPOINT } from "@/services/apiKeyService";

jest.mock("@/app/context/AuthContext", () => ({
  useAuth: () => ({ token: "jwt-token" }),
}));

const EXISTING = {
  id: "a".repeat(64),
  name: "Production",
  prefix: "sp_live_1234",
  createdAt: "2026-01-02T00:00:00.000Z",
};
const NEW = { ...EXISTING, id: "b".repeat(64), name: "Staging", prefix: "sp_live_abcd" };

const fetchMock = jest.fn();
const writeText = jest.fn();

const respond = (body: unknown, status = 200) =>
  Promise.resolve({ ok: status < 400, status, json: async () => body });

beforeEach(() => {
  fetchMock.mockReset();
  writeText.mockReset().mockResolvedValue(undefined);
  global.fetch = fetchMock as unknown as typeof fetch;
  Object.assign(navigator, { clipboard: { writeText } });
});

async function renderWithKeys(keys: unknown[]) {
  fetchMock.mockReturnValueOnce(respond({ success: true, data: keys }));
  render(<ApiKeysPage />);
  await waitFor(() => expect(screen.queryByText("Loading your keys...")).not.toBeInTheDocument());
}

const typeName = (value: string) =>
  fireEvent.change(screen.getByLabelText("Key name"), { target: { value } });

describe("API keys page", () => {
  it("lists active keys using the signed-in user's token", async () => {
    await renderWithKeys([EXISTING]);

    expect(screen.getByText("Production")).toBeInTheDocument();
    expect(screen.getByText("sp_live_1234...")).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledWith(
      API_KEYS_ENDPOINT,
      expect.objectContaining({
        headers: expect.objectContaining({ Authorization: "Bearer jwt-token" }),
      }),
    );
  });

  it("identifies keys that predate stored names", async () => {
    await renderWithKeys([{ ...EXISTING, name: "Unnamed key", prefix: null, createdAt: null }]);

    expect(screen.getByText("ID aaaaaaaa")).toBeInTheDocument();
  });

  it("shows an empty state", async () => {
    await renderWithKeys([]);

    expect(screen.getByText("You have no active API keys.")).toBeInTheDocument();
  });

  it("reports a load failure and recovers on retry", async () => {
    fetchMock.mockReturnValueOnce(Promise.reject(new TypeError("Failed to fetch")));
    render(<ApiKeysPage />);
    expect(await screen.findByRole("alert")).toHaveTextContent("Unable to reach the server");

    fetchMock.mockReturnValueOnce(respond({ success: true, data: [EXISTING] }));
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));

    expect(await screen.findByText("Production")).toBeInTheDocument();
  });

  it("generates a key, shows it once and lets it be copied", async () => {
    await renderWithKeys([]);
    fetchMock.mockReturnValueOnce(respond({ success: true, key: "sp_live_secret", data: NEW }, 201));

    typeName("  Staging  ");
    fireEvent.click(screen.getByRole("button", { name: "Generate key" }));

    expect(await screen.findByTestId("new-api-key")).toHaveTextContent("sp_live_secret");
    expect(screen.getByText("Staging")).toBeInTheDocument();
    expect(JSON.parse(fetchMock.mock.calls[1][1].body)).toEqual({ name: "Staging" });

    fireEvent.click(screen.getByRole("button", { name: "Copy" }));
    expect(await screen.findByRole("button", { name: "Copied" })).toBeInTheDocument();
    expect(writeText).toHaveBeenCalledWith("sp_live_secret");

    fireEvent.click(screen.getByRole("button", { name: "Done" }));
    expect(screen.queryByText("sp_live_secret")).not.toBeInTheDocument();
  });

  it("does not submit a blank name", async () => {
    await renderWithKeys([]);
    typeName("   ");

    expect(screen.getByRole("button", { name: "Generate key" })).toBeDisabled();
  });

  it("surfaces the API's message when generation fails", async () => {
    await renderWithKeys([]);
    fetchMock.mockReturnValueOnce(
      respond({ success: false, error: { message: "Too many requests" } }, 429),
    );

    typeName("Staging");
    fireEvent.click(screen.getByRole("button", { name: "Generate key" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Too many requests");
    expect(screen.queryByTestId("new-api-key")).not.toBeInTheDocument();
  });

  it("revokes only after confirmation", async () => {
    await renderWithKeys([EXISTING]);

    fireEvent.click(screen.getByRole("button", { name: "Revoke Production" }));
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(fetchMock).toHaveBeenCalledTimes(1);

    fetchMock.mockReturnValueOnce(respond({ success: true }));
    fireEvent.click(screen.getByRole("button", { name: "Revoke Production" }));
    fireEvent.click(screen.getByRole("button", { name: "Confirm revoke" }));

    expect(await screen.findByText("You have no active API keys.")).toBeInTheDocument();
    expect(fetchMock).toHaveBeenLastCalledWith(
      `${API_KEYS_ENDPOINT}/${EXISTING.id}`,
      expect.objectContaining({ method: "DELETE" }),
    );
  });

  it("keeps the key listed when revocation fails", async () => {
    await renderWithKeys([EXISTING]);
    fetchMock.mockReturnValueOnce(respond({ success: false, message: "Server error" }, 500));

    fireEvent.click(screen.getByRole("button", { name: "Revoke Production" }));
    fireEvent.click(screen.getByRole("button", { name: "Confirm revoke" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Server error");
    expect(screen.getByText("Production")).toBeInTheDocument();
  });
});
