"use client";

/**
 * Guided XLM subscription checkout: connect Freighter, review the payment,
 * sign it, then activate the plan.
 *
 * Mount this only while a checkout is in progress, so that every checkout
 * starts from a clean state.
 */

import React, { useRef, useState } from "react";
import { AlertTriangle, CheckCircle2, Loader2, Wallet } from "lucide-react";
import { Modal, ModalBody, ModalFooter, ModalHeader } from "@/components/ui/Modal";
import { planPriceXlm, type BillingInterval, type SubscriptionPlan } from "@/config/plans";
import { useWallet } from "@/context/WalletContext";
import { FREIGHTER_INSTALL_URL } from "@/services/wallet";
import {
  PaymentUnconfirmedError,
  getPaymentConfig,
  sendXlmPayment,
} from "@/services/xlmPaymentService";

interface XlmCheckoutModalProps {
  plan: SubscriptionPlan;
  interval: BillingInterval;
  onClose: () => void;
  /** Called as soon as funds may have left the wallet. */
  onPaymentSent: (txHash: string) => void;
  /** Activates the plan for a confirmed payment; rejects if it could not. */
  onActivate: (txHash: string) => Promise<void>;
}

type Phase =
  | "review"
  | "signing"
  | "submitting"
  | "activating"
  | "success"
  | "unconfirmed"
  | "activation_failed";

const BUSY_MESSAGES: Partial<Record<Phase, string>> = {
  signing: "Approve the transaction in Freighter to continue.",
  submitting: "Sending your payment to the Stellar network.",
  activating: "Payment confirmed. Activating your plan.",
};

const PRIMARY_BUTTON =
  "inline-flex items-center justify-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-white hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-60";

function shorten(address: string): string {
  return `${address.slice(0, 6)}…${address.slice(-6)}`;
}

export default function XlmCheckoutModal({
  plan,
  interval,
  onClose,
  onPaymentSent,
  onActivate,
}: XlmCheckoutModalProps) {
  const {
    publicKey,
    isConnected,
    isConnecting,
    isFreighterInstalled,
    connect,
    connectError,
    networkDetails,
    refreshNetwork,
  } = useWallet();
  const { destination, networkName, networkPassphrase } = getPaymentConfig();
  const amountXlm = planPriceXlm(plan, interval);

  const [phase, setPhase] = useState<Phase>("review");
  const [error, setError] = useState<string | null>(null);
  const [txHash, setTxHash] = useState<string | null>(null);
  // Guards against a second payment from a double click before re-rendering.
  const inFlight = useRef(false);

  const isBusy = phase in BUSY_MESSAGES;
  const wrongNetwork =
    !!networkDetails && networkDetails.networkPassphrase !== networkPassphrase;

  const activate = async (hash: string) => {
    setPhase("activating");
    setError(null);
    try {
      await onActivate(hash);
      setPhase("success");
    } catch (err) {
      setError(err instanceof Error ? err.message : "The plan could not be activated.");
      setPhase("activation_failed");
    }
  };

  const pay = async () => {
    if (!publicKey || inFlight.current) return;
    inFlight.current = true;
    setError(null);
    setPhase("signing");
    try {
      const hash = await sendXlmPayment({
        source: publicKey,
        amountXlm,
        memo: `SP ${plan.id} ${interval}`,
        onSubmitting: () => setPhase("submitting"),
      });
      setTxHash(hash);
      onPaymentSent(hash);
      await activate(hash);
    } catch (err) {
      if (err instanceof PaymentUnconfirmedError) {
        setTxHash(err.txHash);
        onPaymentSent(err.txHash);
        setPhase("unconfirmed");
      } else {
        setError(err instanceof Error ? err.message : "The payment could not be completed.");
        setPhase("review");
      }
    } finally {
      inFlight.current = false;
    }
  };

  return (
    <Modal open onClose={() => !isBusy && onClose()}>
      <ModalHeader>
        <h2 className="text-lg font-bold text-white">Pay with XLM</h2>
        <p className="text-sm text-gray-400">
          {plan.name} plan, billed per {interval}
        </p>
      </ModalHeader>

      <ModalBody className="max-h-[60vh] space-y-4 overflow-y-auto text-sm text-gray-300">
        <dl className="space-y-2 rounded-lg border border-white/10 p-4">
          <div className="flex justify-between gap-4">
            <dt>Amount</dt>
            <dd className="font-semibold text-white">{amountXlm} XLM</dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt>Network</dt>
            <dd className="capitalize text-white">{networkName}</dd>
          </div>
          {destination && (
            <div className="flex justify-between gap-4">
              <dt>Platform wallet</dt>
              <dd className="font-mono text-white" title={destination}>
                {shorten(destination)}
              </dd>
            </div>
          )}
          {publicKey && (
            <div className="flex justify-between gap-4">
              <dt>Your wallet</dt>
              <dd className="font-mono text-white" title={publicKey}>
                {shorten(publicKey)}
              </dd>
            </div>
          )}
        </dl>
        <p className="text-xs text-gray-400">A small Stellar network fee is added.</p>

        {!destination && (
          <p role="alert" className="text-red-400">
            XLM payments are not available: the platform wallet is not configured.
          </p>
        )}

        {phase === "review" && destination && !isConnected && (
          <p>
            {isFreighterInstalled === false ? (
              <>
                Freighter is required.{" "}
                <a
                  href={FREIGHTER_INSTALL_URL}
                  target="_blank"
                  rel="noreferrer"
                  className="text-primary underline"
                >
                  Install Freighter
                </a>
                , then reload this page.
              </>
            ) : (
              "Connect your Freighter wallet to continue."
            )}
          </p>
        )}

        {phase === "review" && connectError && !isConnected && (
          <p role="alert" className="text-red-400">
            {connectError}
          </p>
        )}

        {phase === "review" && isConnected && wrongNetwork && (
          <div role="alert" className="flex gap-2 text-yellow-300">
            <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
            <p>Switch Freighter to {networkName} to pay.</p>
          </div>
        )}

        {isBusy && (
          <p role="status" className="flex items-center gap-2 text-white">
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            {BUSY_MESSAGES[phase]}
          </p>
        )}

        {phase === "success" && (
          <p role="status" className="flex items-center gap-2 text-green-400">
            <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
            You are now on the {plan.name} plan.
          </p>
        )}

        {phase === "unconfirmed" && (
          <p role="alert" className="text-yellow-300">
            Your payment was sent but is not confirmed yet. Do not pay again. Check the
            transaction on Stellar, then contact support if your plan does not update.
          </p>
        )}

        {phase === "activation_failed" && (
          <p role="alert" className="text-yellow-300">
            Your payment went through but the plan was not activated. Do not pay again.
            Retry the activation or contact support with the transaction hash.
          </p>
        )}

        {error && (
          <p role="alert" className="text-red-400">
            {error}
          </p>
        )}

        {txHash && (
          <p className="break-all font-mono text-xs text-gray-400">Transaction: {txHash}</p>
        )}
      </ModalBody>

      <ModalFooter>
        <button
          type="button"
          onClick={onClose}
          disabled={isBusy}
          className="rounded-lg px-4 py-2 text-sm font-medium text-gray-300 hover:bg-white/10 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {txHash ? "Close" : "Cancel"}
        </button>

        {phase === "activation_failed" && txHash && (
          <button type="button" onClick={() => activate(txHash)} className={PRIMARY_BUTTON}>
            Retry activation
          </button>
        )}

        {phase === "review" && destination && !isConnected && (
          <button
            type="button"
            onClick={connect}
            disabled={isConnecting || isFreighterInstalled === false}
            className={PRIMARY_BUTTON}
          >
            <Wallet className="h-4 w-4" aria-hidden="true" />
            {isConnecting ? "Connecting" : "Connect wallet"}
          </button>
        )}

        {phase === "review" && isConnected && (wrongNetwork || !networkDetails) && (
          <button type="button" onClick={refreshNetwork} className={PRIMARY_BUTTON}>
            Check network again
          </button>
        )}

        {phase === "review" && destination && isConnected && !wrongNetwork && networkDetails && (
          <button type="button" onClick={pay} disabled={!publicKey} className={PRIMARY_BUTTON}>
            Sign and pay {amountXlm} XLM
          </button>
        )}
      </ModalFooter>
    </Modal>
  );
}
