import React from "react";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import JobsSkeleton from "../JobsSkeleton";
import JobsState from "../JobsState";

const jobs = <p>job rows</p>;

describe("JobsState", () => {
  it("shows only the skeleton while jobs are loading", () => {
    render(<JobsState isLoading count={0}>{jobs}</JobsState>);

    expect(screen.getByRole("status")).toHaveTextContent("Loading jobs…");
    expect(screen.getByRole("status")).toHaveAttribute("aria-busy", "true");
    expect(screen.queryByTestId("empty-jobs")).not.toBeInTheDocument();
    expect(screen.queryByText("job rows")).not.toBeInTheDocument();
  });

  it("shows the illustration and a next step when there are no jobs", () => {
    render(<JobsState isLoading={false} count={0}>{jobs}</JobsState>);

    expect(screen.getByText("No verification jobs yet")).toBeInTheDocument();
    expect(screen.getByTestId("empty-jobs-illustration")).toHaveAttribute("aria-hidden", "true");
    expect(screen.getByRole("link", { name: "Read the API docs" })).toHaveAttribute(
      "href",
      "/dashboard/developer/docs",
    );
    expect(screen.queryByText("job rows")).not.toBeInTheDocument();
  });

  it("offers to clear the filters when they hide every job", async () => {
    const onClearFilters = jest.fn();
    render(
      <JobsState isLoading={false} count={0} onClearFilters={onClearFilters}>
        {jobs}
      </JobsState>,
    );

    expect(screen.getByText("No jobs match your filters")).toBeInTheDocument();
    expect(screen.queryByRole("link")).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Clear filters" }));
    expect(onClearFilters).toHaveBeenCalledTimes(1);
  });

  it("shows the jobs once they are loaded", () => {
    render(<JobsState isLoading={false} count={2}>{jobs}</JobsState>);

    expect(screen.getByText("job rows")).toBeInTheDocument();
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
  });
});

describe("JobsSkeleton", () => {
  it.each(["list", "grid", "table"] as const)("renders the requested number of %s items", (view) => {
    render(<JobsSkeleton view={view} count={4} />);
    expect(screen.getAllByTestId("job-skeleton-item")).toHaveLength(4);
  });
});
