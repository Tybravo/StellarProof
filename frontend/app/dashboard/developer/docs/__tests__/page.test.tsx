import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import DeveloperApiDocsPage from "../page";
import type { OpenApiDocument } from "../openapi";

// Render the interface at the Swagger boundary without loading its browser bundle.
jest.mock("next/dynamic", () => () => function Reference({ spec }: { spec: OpenApiDocument }) {
  return (
    <section aria-label={spec.info.title} data-server={spec.servers?.[0]?.url}>
      {Object.entries(spec.paths).map(([path, item]) =>
        <div key={path}>
          <span>{path}</span>
          <pre>{JSON.stringify(item)}</pre>
        </div>,
      )}
    </section>
  );
});

const example = {
  openapi: "3.0.3",
  info: { title: "Fixture API", version: "1.2.0" },
  paths: {
    "/status": { get: { summary: "Retrieve the service status", responses: { "200": { description: "Healthy" } } } },
    "/assets/{id}": { get: { summary: "Retrieve an asset" } },
  },
  servers: [{ url: "/v1" }],
};

function jsonResponse(value: unknown) {
  return {
    ok: true,
    url: "https://api.example.test/api-docs.json",
    json: jest.fn().mockResolvedValue(value),
  };
}

const originalFetch = globalThis.fetch;
const originalClipboard = Object.getOwnPropertyDescriptor(navigator, "clipboard");
let fetchMock: jest.Mock;
afterEach(() => {
  globalThis.fetch = originalFetch;
  if (originalClipboard) Object.defineProperty(navigator, "clipboard", originalClipboard);
  else Reflect.deleteProperty(navigator, "clipboard");
});
beforeEach(() => {
  fetchMock = jest.fn();
  globalThis.fetch = fetchMock;
});

it("passes the fetched operations and schemas to Swagger after one request", async () => {
  fetchMock.mockResolvedValue(jsonResponse(example));
  render(<DeveloperApiDocsPage />);

  expect(screen.getByText("Loading API specification…")).toBeInTheDocument();
  const reference = await screen.findByRole("region", { name: "Fixture API" });
  expect(reference).toHaveAttribute("data-server", "https://api.example.test/v1");
  expect(reference).toHaveTextContent("/assets/{id}");
  expect(reference).toHaveTextContent("Retrieve the service status");
  expect(reference).toHaveTextContent("Healthy");
  expect(fetchMock).toHaveBeenCalledTimes(1);
  expect(fetchMock).toHaveBeenCalledWith(expect.stringMatching(/\/api-docs\.json$/), { signal: expect.anything() });
});

it("rejects an invalid schema and recovers after retry", async () => {
  fetchMock.mockResolvedValueOnce(jsonResponse({ paths: { "/invalid": 4 } }))
    .mockResolvedValueOnce(jsonResponse(example));
  render(<DeveloperApiDocsPage />);

  expect(await screen.findByRole("alert")).toHaveTextContent("invalid OpenAPI document");
  expect(screen.queryByRole("region", { name: "Fixture API" })).not.toBeInTheDocument();
  await userEvent.click(screen.getByRole("button", { name: "Retry loading API reference" }));
  expect(await screen.findByRole("region", { name: "Fixture API" })).toBeInTheDocument();
  expect(fetchMock).toHaveBeenCalledTimes(2);
});

it("shows an empty state for a valid document without paths", async () => {
  fetchMock.mockResolvedValue(jsonResponse({ ...example, paths: {} }));
  render(<DeveloperApiDocsPage />);
  expect(await screen.findByText("This API specification has no endpoints.")).toBeInTheDocument();
});

it("aborts when the page unmounts", () => {
  fetchMock.mockImplementation(() => new Promise(() => {}));
  const { unmount } = render(<DeveloperApiDocsPage />);
  const signal = fetchMock.mock.calls[0][1].signal as AbortSignal;
  unmount();
  expect(signal.aborted).toBe(true);
});

it("switches package managers by keyboard and copies the selected command", async () => {
  fetchMock.mockResolvedValue(jsonResponse(example));
  const user = userEvent.setup();
  const writeText = jest.spyOn(navigator.clipboard, "writeText");
  render(<DeveloperApiDocsPage />);
  await screen.findByRole("region", { name: "Fixture API" });

  const npm = screen.getByRole("tab", { name: "npm" });
  expect(npm).toHaveAttribute("aria-selected", "true");
  npm.focus();
  await user.keyboard("{ArrowRight}");
  expect(screen.getByRole("tab", { name: "pnpm" })).toHaveFocus();
  expect(screen.getByRole("tabpanel", { name: "pnpm" })).toHaveTextContent("pnpm add @stellarproof/sdk");
  await user.click(screen.getByRole("button", { name: "Copy install command" }));
  expect(writeText).toHaveBeenCalledWith("pnpm add @stellarproof/sdk");
  expect(await screen.findByText("Copied install command")).toBeInTheDocument();
  await user.click(screen.getByRole("tab", { name: "yarn" }));
  expect(screen.getByRole("tabpanel", { name: "yarn" })).toHaveTextContent("yarn add @stellarproof/sdk");
  expect(screen.queryByText("Copied install command")).not.toBeInTheDocument();
  writeText.mockRestore();
});
