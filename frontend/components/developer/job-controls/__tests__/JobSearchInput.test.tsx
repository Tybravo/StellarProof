import React from "react";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { JobSearchInput } from "../JobSearchInput";

describe("JobSearchInput", () => {
  beforeEach(() => {
    jest.useFakeTimers();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it("debounces input changes by 300ms and collapses rapid typing", () => {
    const onDebouncedChange = jest.fn();
    render(<JobSearchInput value="" onDebouncedChange={onDebouncedChange} />);

    const input = screen.getByRole("searchbox", {
      name: /search jobs by id or filename/i,
    });

    fireEvent.change(input, { target: { value: "r" } });
    act(() => {
      jest.advanceTimersByTime(100);
    });
    fireEvent.change(input, { target: { value: "re" } });
    act(() => {
      jest.advanceTimersByTime(100);
    });
    fireEvent.change(input, { target: { value: "report.pdf" } });

    expect(screen.getByTestId("job-search-pending")).toBeInTheDocument();
    expect(onDebouncedChange).not.toHaveBeenCalled();

    act(() => {
      jest.advanceTimersByTime(299);
    });
    expect(onDebouncedChange).not.toHaveBeenCalled();

    act(() => {
      jest.advanceTimersByTime(1);
    });
    expect(onDebouncedChange).toHaveBeenCalledTimes(1);
    expect(onDebouncedChange).toHaveBeenCalledWith("report.pdf");
    expect(screen.queryByTestId("job-search-pending")).not.toBeInTheDocument();
  });

  it("clears immediately when clicking the clear button or pressing Escape", () => {
    const onDebouncedChange = jest.fn();
    const { rerender } = render(
      <JobSearchInput value="job-123" onDebouncedChange={onDebouncedChange} />,
    );

    fireEvent.click(screen.getByRole("button", { name: /clear job search/i }));
    expect(onDebouncedChange).toHaveBeenCalledTimes(1);
    expect(onDebouncedChange).toHaveBeenCalledWith("");

    onDebouncedChange.mockClear();
    rerender(<JobSearchInput value="banner.png" onDebouncedChange={onDebouncedChange} />);

    const input = screen.getByRole("searchbox");
    fireEvent.keyDown(input, { key: "Escape" });
    expect(onDebouncedChange).toHaveBeenCalledWith("");
  });

  it("flushes immediately on Enter", () => {
    const onDebouncedChange = jest.fn();
    render(<JobSearchInput value="" onDebouncedChange={onDebouncedChange} />);

    const input = screen.getByRole("searchbox");
    fireEvent.change(input, { target: { value: "65a001" } });
    expect(onDebouncedChange).not.toHaveBeenCalled();

    fireEvent.keyDown(input, { key: "Enter" });
    expect(onDebouncedChange).toHaveBeenCalledTimes(1);
    expect(onDebouncedChange).toHaveBeenCalledWith("65a001");
  });

  it("cancels pending debounce timer on unmount", () => {
    const onDebouncedChange = jest.fn();
    const { unmount } = render(
      <JobSearchInput value="" onDebouncedChange={onDebouncedChange} />,
    );

    fireEvent.change(screen.getByRole("searchbox"), {
      target: { value: "invoice" },
    });
    unmount();

    act(() => {
      jest.advanceTimersByTime(500);
    });
    expect(onDebouncedChange).not.toHaveBeenCalled();
  });
});
