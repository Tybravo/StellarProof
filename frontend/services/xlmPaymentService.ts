/**
 * Sends a native XLM payment from the user's Freighter wallet to the platform
 * wallet. The Stellar SDK is imported on demand so that pages offering a
 * payment do not load it until the user actually pays.
 */

import { getExpectedNetwork } from "@/config/network";

const PASSPHRASES = {
  mainnet: "Public Global Stellar Network ; September 2015",
  testnet: "Test SDF Network ; September 2015",
  futurenet: "Test SDF Future Network ; October 2022",
} as const;

const HORIZON_URLS = {
  mainnet: "https://horizon.stellar.org",
  testnet: "https://horizon-testnet.stellar.org",
  futurenet: "https://horizon-futurenet.stellar.org",
} as const;

/** Seconds the signed transaction stays valid, leaving time to review it. */
const TIMEOUT_SECONDS = 180;

export interface PaymentConfig {
  /** Platform wallet that receives subscription payments. */
  destination: string;
  networkName: string;
  networkPassphrase: string;
  horizonUrl: string;
}

export function getPaymentConfig(): PaymentConfig {
  const expected = getExpectedNetwork();
  const network = expected === "unknown" ? "testnet" : expected;
  const networkPassphrase =
    process.env.NEXT_PUBLIC_VITE_NETWORK_PASSPHRASE || PASSPHRASES[network];
  // Named after the passphrase actually signed with, so the two cannot disagree.
  const networkName =
    Object.entries(PASSPHRASES).find(([, value]) => value === networkPassphrase)?.[0] ?? "custom";
  return {
    destination: process.env.NEXT_PUBLIC_CHECKOUT_MERCHANT_ADDRESS ?? "",
    networkName,
    networkPassphrase,
    horizonUrl: process.env.NEXT_PUBLIC_VITE_HORIZON_URL || HORIZON_URLS[network],
  };
}

/** The payment did not happen; it is safe to try again. */
export class PaymentError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "PaymentError";
  }
}

/**
 * The transaction was sent but its outcome is unknown, so paying again could
 * charge the user twice.
 */
export class PaymentUnconfirmedError extends Error {
  constructor(readonly txHash: string) {
    super("The payment was sent but Stellar has not confirmed it yet.");
    this.name = "PaymentUnconfirmedError";
  }
}

export interface XlmPaymentRequest {
  /** Public key of the paying wallet. */
  source: string;
  amountXlm: number;
  /** Text memo, at most 28 bytes. */
  memo: string;
  /** Called once the transaction is signed and about to be submitted. */
  onSubmitting?: () => void;
}

function errorText(error: unknown): string {
  if (typeof error === "string") return error;
  if (error && typeof error === "object" && "message" in error) {
    return String((error as { message: unknown }).message);
  }
  return "";
}

function signingError(error: unknown): PaymentError {
  const text = errorText(error);
  if (/declin|reject|denied|cancell?ed/i.test(text)) {
    return new PaymentError("You rejected the transaction in Freighter. Nothing was charged.");
  }
  return new PaymentError(text || "Freighter could not sign the transaction.");
}

interface HorizonProblem {
  status?: number;
  extras?: { result_codes?: { transaction?: string; operations?: string[] } };
}

/** Result codes from Horizon when the network definitively refused the payment. */
function rejectionCodes(error: unknown): string | null {
  // The SDK exposes Horizon's problem document either as `response` itself or
  // as `response.data`, depending on which layer raised the error.
  const response = (error as { response?: HorizonProblem & { data?: HorizonProblem } } | null)
    ?.response;
  const problem = response?.data ?? response;
  const codes = problem?.extras?.result_codes;
  if ((response?.status ?? problem?.status) !== 400 || !codes) return null;
  return [codes.transaction, ...(codes.operations ?? [])].filter(Boolean).join(", ");
}

/** Signs and submits the payment, resolving with the transaction hash. */
export async function sendXlmPayment({
  source,
  amountXlm,
  memo,
  onSubmitting,
}: XlmPaymentRequest): Promise<string> {
  const { destination, networkPassphrase, horizonUrl } = getPaymentConfig();
  const { Asset, BASE_FEE, Horizon, Memo, Operation, StrKey, TransactionBuilder } = await import(
    "@stellar/stellar-sdk"
  );

  if (!StrKey.isValidEd25519PublicKey(destination)) {
    throw new PaymentError("The platform payment wallet is not configured.");
  }
  if (!Number.isFinite(amountXlm) || amountXlm <= 0) {
    throw new PaymentError("The payment amount is invalid.");
  }

  const server = new Horizon.Server(horizonUrl);
  let account;
  try {
    account = await server.loadAccount(source);
  } catch {
    throw new PaymentError(
      "Your wallet account could not be loaded. Check that it is funded on this network.",
    );
  }

  const transaction = new TransactionBuilder(account, { fee: BASE_FEE, networkPassphrase })
    .addOperation(
      Operation.payment({ destination, asset: Asset.native(), amount: amountXlm.toFixed(7) }),
    )
    .addMemo(Memo.text(memo))
    .setTimeout(TIMEOUT_SECONDS)
    .build();
  const txHash = transaction.hash().toString("hex");

  let signedXdr: string;
  try {
    const { signTransaction } = await import("@stellar/freighter-api");
    const result = await signTransaction(transaction.toXDR(), {
      address: source,
      networkPassphrase,
    });
    if (result.error) throw result.error;
    signedXdr = result.signedTxXdr;
  } catch (error) {
    throw signingError(error);
  }
  if (!signedXdr) throw new PaymentError("Freighter did not return a signed transaction.");

  const signed = TransactionBuilder.fromXDR(signedXdr, networkPassphrase);
  if (signed.hash().toString("hex") !== txHash) {
    throw new PaymentError("The signed transaction does not match the payment. Nothing was sent.");
  }

  onSubmitting?.();
  try {
    await server.submitTransaction(signed);
  } catch (error) {
    const codes = rejectionCodes(error);
    if (codes) throw new PaymentError(`Stellar rejected the payment (${codes}).`);
    throw new PaymentUnconfirmedError(txHash);
  }
  return txHash;
}
