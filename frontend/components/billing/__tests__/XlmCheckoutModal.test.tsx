import React from "react";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import "@testing-library/jest-dom";
import XlmCheckoutModal from "../XlmCheckoutModal";
import { findPlanByName } from "@/config/plans";
import {
  PaymentUnconfirmedError,
  getPaymentConfig,
  sendXlmPayment,
} from "@/services/xlmPaymentService";

const TESTNET = "Test SDF Network ; September 2015";
const PLATFORM = "GPLATFORMWALLET";

const wallet = {
  publicKey: "GUSERWALLET",
  isConnected: true,
  isConnecting: false,
  isFreighterInstalled: true,
  connect: jest.fn(),
  connectError: null,
  networkDetails: { network: "testnet", networkPassphrase: TESTNET },
  refreshNetwork: jest.fn(),
};
const mockUseWallet = jest.fn();
jest.mock("@/context/WalletContext", () => ({ useWallet: () => mockUseWallet() }));

jest.mock("@/services/xlmPaymentService", () => ({
  ...jest.requireActual("@/services/xlmPaymentService"),
  getPaymentConfig: jest.fn(),
  sendXlmPayment: jest.fn(),
}));

const mockConfig = getPaymentConfig as jest.Mock;
const mockSend = sendXlmPayment as jest.Mock;
const PERSONAL = findPlanByName("Personal")!;

function renderModal() {
  const props = {
    onClose: jest.fn(),
    onPaymentSent: jest.fn(),
    onActivate: jest.fn().mockResolvedValue(undefined),
  };
  render(<XlmCheckoutModal plan={PERSONAL} interval="month" {...props} />);
  return { ...props, user: userEvent.setup() };
}

const payButton = () => screen.getByRole("button", { name: /sign and pay 50 xlm/i });

beforeEach(() => {
  jest.clearAllMocks();
  mockUseWallet.mockReturnValue(wallet);
  mockConfig.mockReturnValue({
    destination: PLATFORM,
    networkName: "testnet",
    networkPassphrase: TESTNET,
  });
  mockSend.mockResolvedValue("abc123");
});

it("asks the user to connect a wallet first", async () => {
  mockUseWallet.mockReturnValue({ ...wallet, isConnected: false, publicKey: null });
  const { user } = renderModal();

  await user.click(screen.getByRole("button", { name: /connect wallet/i }));

  expect(wallet.connect).toHaveBeenCalled();
  expect(screen.queryByRole("button", { name: /sign and pay/i })).not.toBeInTheDocument();
});

it("links to Freighter when it is not installed", () => {
  mockUseWallet.mockReturnValue({
    ...wallet,
    isConnected: false,
    publicKey: null,
    isFreighterInstalled: false,
  });
  renderModal();

  expect(screen.getByRole("link", { name: /install freighter/i })).toBeInTheDocument();
  expect(screen.getByRole("button", { name: /connect wallet/i })).toBeDisabled();
});

it("blocks payment on the wrong network", () => {
  mockUseWallet.mockReturnValue({
    ...wallet,
    networkDetails: { network: "mainnet", networkPassphrase: "other" },
  });
  renderModal();

  expect(screen.getByRole("alert")).toHaveTextContent("Switch Freighter to testnet");
  expect(screen.queryByRole("button", { name: /sign and pay/i })).not.toBeInTheDocument();
});

it("cannot pay when no platform wallet is configured", () => {
  mockConfig.mockReturnValue({ destination: "", networkName: "testnet", networkPassphrase: TESTNET });
  renderModal();

  expect(screen.getByRole("alert")).toHaveTextContent("not configured");
  expect(screen.queryByRole("button", { name: /sign and pay/i })).not.toBeInTheDocument();
});

it("pays, then activates the plan", async () => {
  const { user, onPaymentSent, onActivate } = renderModal();

  await user.click(payButton());

  expect(mockSend).toHaveBeenCalledWith(
    expect.objectContaining({ source: "GUSERWALLET", amountXlm: 50, memo: "SP personal month" }),
  );
  expect(onPaymentSent).toHaveBeenCalledWith("abc123");
  expect(onActivate).toHaveBeenCalledWith("abc123");
  expect(await screen.findByText(/you are now on the personal plan/i)).toBeInTheDocument();
});

it("lets the user retry after a payment that did not happen", async () => {
  mockSend.mockRejectedValueOnce(new Error("You rejected the transaction in Freighter."));
  const { user, onPaymentSent } = renderModal();

  await user.click(payButton());

  expect(await screen.findByRole("alert")).toHaveTextContent("rejected");
  expect(payButton()).toBeEnabled();
  expect(onPaymentSent).not.toHaveBeenCalled();
});

it("does not offer to pay again when the outcome is unconfirmed", async () => {
  mockSend.mockRejectedValueOnce(new PaymentUnconfirmedError("def456"));
  const { user, onPaymentSent, onActivate } = renderModal();

  await user.click(payButton());

  expect(await screen.findByRole("alert")).toHaveTextContent("Do not pay again");
  expect(screen.getByText(/def456/)).toBeInTheDocument();
  expect(onPaymentSent).toHaveBeenCalledWith("def456");
  expect(onActivate).not.toHaveBeenCalled();
  expect(screen.queryByRole("button", { name: /sign and pay/i })).not.toBeInTheDocument();
});

it("retries activation without charging twice", async () => {
  const { user, onActivate } = renderModal();
  onActivate.mockRejectedValueOnce(new Error("Billing API is down."));

  await user.click(payButton());
  await user.click(await screen.findByRole("button", { name: /retry activation/i }));

  expect(await screen.findByText(/you are now on the personal plan/i)).toBeInTheDocument();
  expect(onActivate).toHaveBeenCalledTimes(2);
  expect(mockSend).toHaveBeenCalledTimes(1);
});

it("cannot be closed while Freighter is signing", async () => {
  mockSend.mockReturnValue(new Promise(() => {}));
  const { user, onClose } = renderModal();

  await user.click(payButton());
  await user.keyboard("{Escape}");

  expect(screen.getByRole("button", { name: /cancel/i })).toBeDisabled();
  expect(onClose).not.toHaveBeenCalled();
});
