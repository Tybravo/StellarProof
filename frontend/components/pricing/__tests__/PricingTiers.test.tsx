import React from "react";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import "@testing-library/jest-dom";
import PricingTiers from "../PricingTiers";
import { SUBSCRIPTION_PLANS } from "@/config/plans";

describe("PricingTiers", () => {
  it("renders every catalogue plan with its features", () => {
    render(<PricingTiers />);

    expect(screen.getAllByRole("heading", { level: 3 }).map((h) => h.textContent)).toEqual(
      SUBSCRIPTION_PLANS.map((plan) => plan.name),
    );
    expect(screen.getByText("3 monthly verifications")).toBeInTheDocument();
    expect(screen.getByText("Custom SLA")).toBeInTheDocument();
  });

  it("renders only the plans it is given", () => {
    render(<PricingTiers plans={SUBSCRIPTION_PLANS.filter((plan) => plan.id === "free")} />);

    expect(screen.getAllByRole("heading", { level: 3 })).toHaveLength(1);
  });

  it("shows a loading state", () => {
    render(<PricingTiers isLoading />);

    expect(screen.getByRole("status")).toHaveTextContent("Loading plans");
    expect(screen.queryByTestId("pricing-cards")).not.toBeInTheDocument();
  });

  it("shows an error with a retry action", async () => {
    const user = userEvent.setup();
    const onRetry = jest.fn();
    render(<PricingTiers error="Plans could not be loaded." onRetry={onRetry} />);

    expect(screen.getByRole("alert")).toHaveTextContent("Plans could not be loaded.");
    await user.click(screen.getByRole("button", { name: /try again/i }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it("explains an empty plan list", () => {
    render(<PricingTiers plans={[]} />);

    expect(screen.getByRole("alert")).toHaveTextContent("No plans are available");
  });
});
