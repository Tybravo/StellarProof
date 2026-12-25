import React, { useState } from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import type { JobFilterState, JobSortState } from "@/types/developerJob";
import { DEFAULT_JOB_FILTERS, DEFAULT_JOB_SORT } from "@/utils/jobFilters";
import { JobFilterSortControls } from "../JobFilterSortControls";

function ControlledHarness({
  initialFilters = DEFAULT_JOB_FILTERS,
  initialSort = DEFAULT_JOB_SORT,
}: {
  initialFilters?: JobFilterState;
  initialSort?: JobSortState;
}) {
  const [filters, setFilters] = useState<JobFilterState>(initialFilters);
  const [sort, setSort] = useState<JobSortState>(initialSort);

  return (
    <>
      <JobFilterSortControls
        filters={filters}
        sort={sort}
        onFiltersChange={setFilters}
        onSortChange={setSort}
      />
      <output data-testid="state">
        {JSON.stringify({ filters, sort })}
      </output>
    </>
  );
}

function readState() {
  return JSON.parse(screen.getByTestId("state").textContent || "{}") as {
    filters: JobFilterState;
    sort: JobSortState;
  };
}

describe("JobFilterSortControls", () => {
  it("toggles status chips, supports All reset, and updates active filter chips", () => {
    render(<ControlledHarness />);

    const completedBtn = screen.getByRole("button", { name: "Completed" });
    const failedBtn = screen.getByRole("button", { name: "Failed" });
    const allBtn = screen.getByRole("button", { name: "All" });

    expect(allBtn).toHaveAttribute("aria-pressed", "true");

    fireEvent.click(completedBtn);
    fireEvent.click(failedBtn);
    expect(readState().filters.statuses).toEqual(["completed", "failed"]);
    expect(allBtn).toHaveAttribute("aria-pressed", "false");

    fireEvent.click(screen.getByRole("button", { name: "Remove filter Completed" }));
    expect(readState().filters.statuses).toEqual(["failed"]);

    fireEvent.click(allBtn);
    expect(readState().filters.statuses).toEqual([]);
    expect(allBtn).toHaveAttribute("aria-pressed", "true");
  });

  it("validates inverted date ranges and applies presets", () => {
    render(<ControlledHarness />);

    fireEvent.change(screen.getByLabelText("From date"), {
      target: { value: "2026-12-20" },
    });
    fireEvent.change(screen.getByLabelText("To date"), {
      target: { value: "2026-12-10" },
    });

    expect(screen.getByRole("alert")).toHaveTextContent(
      /start date must be on or before the end date/i,
    );

    fireEvent.click(screen.getByRole("button", { name: "Last 7d" }));
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(readState().filters.dateFrom).toBeTruthy();
    expect(readState().filters.dateTo).toBeTruthy();
  });

  it("updates file type, sort field, sort direction, and clears all", () => {
    render(<ControlledHarness />);

    fireEvent.change(screen.getByLabelText("File type"), {
      target: { value: "video" },
    });
    expect(readState().filters.fileType).toBe("video");

    fireEvent.change(screen.getByLabelText("Sort by"), {
      target: { value: "duration" },
    });
    expect(readState().sort.sortBy).toBe("duration");

    fireEvent.click(screen.getByRole("button", { name: /sort direction: descending/i }));
    expect(readState().sort.sortOrder).toBe("asc");

    fireEvent.click(screen.getByRole("button", { name: /clear all/i }));
    expect(readState().filters).toEqual(DEFAULT_JOB_FILTERS);
    expect(readState().sort).toEqual(DEFAULT_JOB_SORT);
  });

  it("toggles mobile filter drawer aria-expanded state", () => {
    render(<ControlledHarness />);
    const toggle = screen.getByRole("button", { name: /filters/i });
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    fireEvent.click(toggle);
    expect(toggle).toHaveAttribute("aria-expanded", "true");
  });
});
