/**
 * @jest-environment node
 *
 * Runs the real Stellar SDK against mocked Horizon calls and a mocked
 * Freighter that signs with a throwaway keypair, so no network is used.
 */
import { Horizon, Account, Keypair, Networks, TransactionBuilder } from "@stellar/stellar-sdk";
import { signTransaction } from "@stellar/freighter-api";
import {
  PaymentError,
  PaymentUnconfirmedError,
  getPaymentConfig,
  sendXlmPayment,
} from "../xlmPaymentService";

jest.mock("@stellar/freighter-api", () => ({ signTransaction: jest.fn() }));

const wallet = Keypair.random();
const platform = Keypair.random().publicKey();
const mockSign = signTransaction as jest.Mock;
let submit: jest.SpyInstance;

const request = () => ({ source: wallet.publicKey(), amountXlm: 50, memo: "SP personal month" });

function sign(xdr: string) {
  const transaction = TransactionBuilder.fromXDR(xdr, Networks.TESTNET);
  transaction.sign(wallet);
  return { signedTxXdr: transaction.toXDR(), signerAddress: wallet.publicKey() };
}

beforeEach(() => {
  process.env.NEXT_PUBLIC_CHECKOUT_MERCHANT_ADDRESS = platform;
  jest
    .spyOn(Horizon.Server.prototype, "loadAccount")
    .mockResolvedValue(new Account(wallet.publicKey(), "1") as never);
  submit = jest
    .spyOn(Horizon.Server.prototype, "submitTransaction")
    .mockResolvedValue({} as never);
  mockSign.mockImplementation(async (xdr: string) => sign(xdr));
});

afterEach(() => {
  delete process.env.NEXT_PUBLIC_CHECKOUT_MERCHANT_ADDRESS;
  jest.restoreAllMocks();
  mockSign.mockReset();
});

it("defaults to testnet", () => {
  expect(getPaymentConfig()).toMatchObject({
    networkName: "testnet",
    networkPassphrase: Networks.TESTNET,
    horizonUrl: "https://horizon-testnet.stellar.org",
  });
});

it("pays the platform wallet and returns the transaction hash", async () => {
  const onSubmitting = jest.fn();

  const hash = await sendXlmPayment({ ...request(), onSubmitting });

  const sent = submit.mock.calls[0][0];
  expect(sent.hash().toString("hex")).toBe(hash);
  expect(sent.operations).toEqual([
    expect.objectContaining({ type: "payment", destination: platform, amount: "50.0000000" }),
  ]);
  expect(sent.memo.value.toString()).toBe("SP personal month");
  expect(onSubmitting).toHaveBeenCalledTimes(1);
});

it.each(["", "not-a-key"])("refuses to pay when the platform wallet is %p", async (address) => {
  process.env.NEXT_PUBLIC_CHECKOUT_MERCHANT_ADDRESS = address;

  await expect(sendXlmPayment(request())).rejects.toThrow("not configured");
  expect(mockSign).not.toHaveBeenCalled();
});

it("rejects a non-positive amount", async () => {
  await expect(sendXlmPayment({ ...request(), amountXlm: 0 })).rejects.toThrow("amount is invalid");
});

it("reports a wallet account that cannot be loaded", async () => {
  jest.spyOn(Horizon.Server.prototype, "loadAccount").mockRejectedValue(new Error("404"));

  await expect(sendXlmPayment(request())).rejects.toThrow("could not be loaded");
});

it("reports a rejected signature without submitting", async () => {
  mockSign.mockResolvedValue({ error: { message: "User declined access" }, signedTxXdr: "" });

  await expect(sendXlmPayment(request())).rejects.toThrow("Nothing was charged");
  expect(submit).not.toHaveBeenCalled();
});

it("refuses to submit a transaction other than the one it built", async () => {
  mockSign.mockImplementation(async (xdr: string) => {
    const altered = TransactionBuilder.fromXDR(xdr, Networks.TESTNET).toEnvelope();
    altered.v1().tx().fee(999);
    return sign(altered.toXDR("base64"));
  });

  await expect(sendXlmPayment(request())).rejects.toThrow("does not match");
  expect(submit).not.toHaveBeenCalled();
});

const CODES = { result_codes: { transaction: "tx_failed", operations: ["op_underfunded"] } };

it.each([
  ["an HTTP response", { status: 400, data: { extras: CODES } }],
  ["a problem document", { status: 400, extras: CODES }],
])("treats a refusal reported as %s as safe to retry", async (_shape, response) => {
  submit.mockRejectedValue({ response });

  const failure = await sendXlmPayment(request()).catch((err) => err);

  expect(failure).toBeInstanceOf(PaymentError);
  expect(failure.message).toContain("tx_failed, op_underfunded");
});

it("flags a timeout as unconfirmed and keeps the hash", async () => {
  submit.mockRejectedValue({ response: { status: 504 } });

  const failure = await sendXlmPayment(request()).catch((err) => err);

  expect(failure).toBeInstanceOf(PaymentUnconfirmedError);
  expect(failure.txHash).toMatch(/^[0-9a-f]{64}$/);
});
