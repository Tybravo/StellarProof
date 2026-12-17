import React from "react";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import "@testing-library/jest-dom";
import PlanManager from "../PlanManager";
import {
  cancelSubscription,
  changeSubscriptionPlan,
  resumeSubscription,
  type Subscription,
} from "@/services/billingService";

jest.mock("@/services/billingService", () => ({
  cancelSubscription: jest.fn(),
  changeSubscriptionPlan: jest.fn(),
  resumeSubscription: jest.fn(),
}));

// The checkout has its own tests; here it only needs to report a payment.
jest.mock("../XlmCheckoutModal", () => ({
  __esModule: true,
  default: (props: {
    plan: { name: string };
    onPaymentSent: (hash: string) => void;
    onActivate: (hash: string) => Promise<void>;
    onClose: () => void;
  }) => (
    <div data-testid="checkout">
      {props.plan.name}
      <button
        onClick={() => {
          props.onPaymentSent("hash1");
          props.onActivate("hash1").catch(() => {});
        }}
      >
        mock pay
      </button>
      <button onClick={props.onClose}>mock close</button>
    </div>
  ),
}));

const mockChange = changeSubscriptionPlan as jest.Mock;
const mockCancel = cancelSubscription as jest.Mock;
const mockResume = resumeSubscription as jest.Mock;

const PERSONAL: Subscription = {
  planName: "Personal",
  status: "active",
  priceUsd: 9,
  interval: "month",
  currentPeriodEnd: "2026-09-15T00:00:00.000Z",
  cancelAtPeriodEnd: false,
  verificationsUsed: 1,
  verificationsIncluded: null,
};

function renderManager(overrides: Partial<Subscription> = {}, isLive = true) {
  const onChange = jest.fn();
  render(
    <PlanManager subscription={{ ...PERSONAL, ...overrides }} onChange={onChange} isLive={isLive} />,
  );
  return { onChange, user: userEvent.setup() };
}

const option = (id: string) => within(screen.getByTestId(`plan-option-${id}`));

beforeEach(() => jest.resetAllMocks());

it("turns every action off when the data is not live", () => {
  renderManager({}, false);

  expect(option("business").getByRole("button")).toBeDisabled();
  expect(option("free").getByRole("button")).toBeDisabled();
  expect(screen.getByRole("button", { name: /cancel subscription/i })).toBeDisabled();
  expect(screen.getByTestId("actions-disabled")).toBeInTheDocument();
});

it("takes payment before activating an upgrade", async () => {
  mockChange.mockResolvedValue({ ...PERSONAL, planName: "Business" });
  const { user, onChange } = renderManager();

  await user.click(option("business").getByRole("button", { name: "Upgrade" }));
  expect(mockChange).not.toHaveBeenCalled();

  await user.click(screen.getByRole("button", { name: "mock pay" }));

  expect(mockChange).toHaveBeenCalledWith({
    planId: "business",
    interval: "month",
    paymentTxHash: "hash1",
  });
  expect(onChange).toHaveBeenCalledWith(expect.objectContaining({ planName: "Business" }));
});

it("blocks further actions while a payment awaits activation", async () => {
  mockChange.mockRejectedValue(new Error("down"));
  const { user } = renderManager();

  await user.click(option("business").getByRole("button", { name: "Upgrade" }));
  await user.click(screen.getByRole("button", { name: "mock pay" }));
  await user.click(screen.getByRole("button", { name: "mock close" }));

  expect(screen.getByRole("alert")).toHaveTextContent("hash1");
  expect(option("business").getByRole("button")).toBeDisabled();
});

it("downgrades without a payment", async () => {
  mockChange.mockResolvedValue({ ...PERSONAL, planName: "Free" });
  const { user } = renderManager();

  await user.click(option("free").getByRole("button", { name: "Downgrade" }));

  expect(mockChange).toHaveBeenCalledWith({ planId: "free", interval: "month" });
  expect(screen.queryByTestId("checkout")).not.toBeInTheDocument();
});

it("confirms before cancelling", async () => {
  mockCancel.mockResolvedValue({ ...PERSONAL, cancelAtPeriodEnd: true });
  const { user, onChange } = renderManager();

  await user.click(screen.getByRole("button", { name: /cancel subscription/i }));
  expect(mockCancel).not.toHaveBeenCalled();
  await user.click(screen.getByRole("button", { name: /yes, cancel/i }));

  expect(onChange).toHaveBeenCalledWith(expect.objectContaining({ cancelAtPeriodEnd: true }));
});

it("offers to resume a cancelled renewal and reports failures", async () => {
  mockResume.mockRejectedValue(new Error("Not allowed."));
  const { user } = renderManager({ cancelAtPeriodEnd: true });

  await user.click(screen.getByRole("button", { name: /resume subscription/i }));

  expect(screen.getByRole("alert")).toHaveTextContent("Not allowed.");
});

it("sends enterprise enquiries to the contact page", () => {
  renderManager();

  expect(option("enterprise").getByRole("link", { name: /contact sales/i })).toHaveAttribute(
    "href",
    "/contact",
  );
});
