import React, { useState } from "react";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import RevealKeyModal from "../RevealKeyModal";

const KEY = "sp_live_test_value";

function Owner({ onClose }: { onClose: () => void }) {
  const [apiKey, setApiKey] = useState<string | null>(KEY);
  return (
    <>
      <button onClick={() => setApiKey(KEY)}>Reopen</button>
      <RevealKeyModal
        apiKey={apiKey}
        onClose={() => {
          setApiKey(null);
          onClose();
        }}
      />
    </>
  );
}

describe("RevealKeyModal", () => {
  it("shows the key once and never again after closing", async () => {
    const user = userEvent.setup();
    const onClose = jest.fn();
    render(<Owner onClose={onClose} />);

    expect(screen.getByTestId("revealed-secret")).toHaveTextContent(KEY);

    const done = screen.getByRole("button", { name: "Done" });
    expect(done).toBeDisabled();
    await user.click(screen.getByRole("checkbox"));
    await user.click(done);

    expect(onClose).toHaveBeenCalledTimes(1);
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());

    // Even if the owner hands the same value back, it stays hidden.
    await user.click(screen.getByRole("button", { name: "Reopen" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(screen.queryByText(KEY)).not.toBeInTheDocument();
  });

  it("cannot be dismissed with Escape before the key is acknowledged", async () => {
    const user = userEvent.setup();
    const onClose = jest.fn();
    render(<RevealKeyModal apiKey={KEY} onClose={onClose} />);

    await user.keyboard("{Escape}");

    expect(onClose).not.toHaveBeenCalled();
    expect(screen.getByText(KEY)).toBeInTheDocument();
  });

  it("copies the key to the clipboard", async () => {
    const user = userEvent.setup();
    render(<RevealKeyModal apiKey={KEY} onClose={() => {}} />);

    await user.click(screen.getByRole("button", { name: "Copy API key" }));

    expect(await navigator.clipboard.readText()).toBe(KEY);
    expect(screen.getByRole("status")).toHaveTextContent("Copied to clipboard.");
  });

  it("tells the user to copy manually when the clipboard is unavailable", async () => {
    const user = userEvent.setup();
    render(<RevealKeyModal apiKey={KEY} onClose={() => {}} />);
    jest.spyOn(navigator.clipboard, "writeText").mockRejectedValueOnce(new Error("denied"));

    await user.click(screen.getByRole("button", { name: "Copy API key" }));

    expect(screen.getByRole("status")).toHaveTextContent("Could not copy");
  });

  it("shows loading and error states", async () => {
    const user = userEvent.setup();
    const onRetry = jest.fn();
    const onClose = jest.fn();
    const { rerender } = render(<RevealKeyModal apiKey={null} isLoading onClose={onClose} />);
    expect(screen.getByRole("status")).toHaveTextContent("Generating your API key");

    rerender(
      <RevealKeyModal apiKey={null} error="Generation failed" onRetry={onRetry} onClose={onClose} />,
    );
    expect(screen.getByRole("alert")).toHaveTextContent("Generation failed");
    await user.click(screen.getByRole("button", { name: "Try again" }));
    expect(onRetry).toHaveBeenCalledTimes(1);
    await user.click(screen.getByRole("button", { name: "Close" }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
