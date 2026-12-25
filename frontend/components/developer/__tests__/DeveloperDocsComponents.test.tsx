import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import ExpandableCodeBlock from "@/components/developer/ExpandableCodeBlock";
import ApiKeyGate from "@/components/developer/ApiKeyGate";
import EndpointReferenceTable from "@/components/developer/EndpointReferenceTable";
import ErrorCodeReference from "@/components/developer/ErrorCodeReference";

const mockUseAuth = jest.fn();

jest.mock("@/app/context/AuthContext", () => ({
  useAuth: () => mockUseAuth(),
}));

const fetchMock = jest.fn();

beforeEach(() => {
  fetchMock.mockReset();
  mockUseAuth.mockReturnValue({ token: "jwt-token" });
  global.fetch = fetchMock as unknown as typeof fetch;
});

describe("ExpandableCodeBlock (#988)", () => {
  const longCode = Array.from({ length: 16 }, (_, i) => `const line${i + 1} = ${i + 1};`).join("\n");

  it("collapses long snippets and expands/collapses on toggle", () => {
    render(<ExpandableCodeBlock code={longCode} language="typescript" maxCollapsedLines={5} />);

    expect(screen.getByText("Showing 5 of 16 lines")).toBeInTheDocument();
    expect(screen.queryByText("const line16 = 16;")).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /expand all 16 lines/i }));
    expect(screen.getByText("const line16 = 16;")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /collapse/i }));
    expect(screen.queryByText("const line16 = 16;")).not.toBeInTheDocument();
  });

  it("toggles line numbers visibility", () => {
    render(<ExpandableCodeBlock code={"line one\nline two"} language="bash" />);

    const toggle = screen.getByRole("button", { name: /hide line numbers/i });
    expect(toggle).toHaveAttribute("aria-pressed", "true");

    fireEvent.click(toggle);
    expect(screen.getByRole("button", { name: /show line numbers/i })).toHaveAttribute(
      "aria-pressed",
      "false",
    );
  });
});

describe("ApiKeyGate (#987)", () => {
  it("renders a clear CTA when the integrator has no API keys", async () => {
    fetchMock.mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: async () => ({ success: true, data: [] }),
    });

    render(
      <ApiKeyGate>
        <div>Protected SDK Sample</div>
      </ApiKeyGate>,
    );

    expect(await screen.findByText("Generate an API key to unlock SDK samples")).toBeInTheDocument();
    const cta = screen.getByRole("link", { name: /generate api key/i });
    expect(cta).toHaveAttribute("href", "/dashboard/developer/keys");
    expect(screen.queryByText("Protected SDK Sample")).not.toBeInTheDocument();
  });

  it("unlocks children when an active API key is present", async () => {
    fetchMock.mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: async () => ({
        success: true,
        data: [{ id: "k1", name: "Prod", prefix: "sp_live_1234", createdAt: "2026-04-01T00:00:00Z" }],
      }),
    });

    render(
      <ApiKeyGate>
        <div>Protected SDK Sample</div>
      </ApiKeyGate>,
    );

    expect(await screen.findByText("Protected SDK Sample")).toBeInTheDocument();
    expect(screen.getByText(/sp_live_1234/)).toBeInTheDocument();
  });

  it("shows an error alert and retries on failure", async () => {
    fetchMock.mockRejectedValueOnce(new TypeError("Network down"));
    render(
      <ApiKeyGate>
        <div>Protected SDK Sample</div>
      </ApiKeyGate>,
    );

    expect(await screen.findByRole("alert")).toHaveTextContent("Could not verify API key status");

    fetchMock.mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: async () => ({
        success: true,
        data: [{ id: "k1", name: "Prod", prefix: "sp_live_1234", createdAt: null }],
      }),
    });

    fireEvent.click(screen.getByRole("button", { name: /try again/i }));
    await waitFor(() => expect(screen.getByText("Protected SDK Sample")).toBeInTheDocument());
  });
});

describe("EndpointReferenceTable (#984)", () => {
  it("renders endpoints, filters by method and query, and toggles details", () => {
    render(<EndpointReferenceTable />);

    expect(screen.getByText("/api/v1/verification/jobs")).toBeInTheDocument();
    expect(screen.getByText("Sample Request Body")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "GET" }));
    expect(screen.queryByText("/api/v1/verification/jobs")).not.toBeInTheDocument();
    expect(screen.getByText("/api/v1/certificates/:id")).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText("Filter API endpoints"), {
      target: { value: "health" },
    });
    expect(screen.getByText("/api/v1/health")).toBeInTheDocument();
    expect(screen.queryByText("/api/v1/certificates/:id")).not.toBeInTheDocument();
  });
});

describe("ErrorCodeReference (#986)", () => {
  it("filters error codes by search query and category", () => {
    render(<ErrorCodeReference />);

    expect(screen.getByText("API_KEY_NOT_FOUND")).toBeInTheDocument();
    expect(screen.getByText("RPC_UNAVAILABLE")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Network" }));
    expect(screen.queryByText("API_KEY_NOT_FOUND")).not.toBeInTheDocument();
    expect(screen.getByText("RPC_UNAVAILABLE")).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText("Search SDK error codes"), {
      target: { value: "NO_MATCH_XYZ" },
    });
    expect(screen.getByText(/No error codes match/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /clear filters/i }));
    expect(screen.getByText("API_KEY_NOT_FOUND")).toBeInTheDocument();
  });
});
