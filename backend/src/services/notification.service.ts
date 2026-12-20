/**
 * Job status notifications.
 *
 * The verification state machine reports that a job reached `completed` or
 * `failed`; this service decides who hears about it and how. Each channel is
 * independent: a failing or slow channel never affects the others or the
 * transition that triggered it.
 */
import User from "../models/User.model";
import { VerificationStatus, VerificationWebhookEvent } from "../types/verification.types";
import type { IVerificationJob } from "../types/verification.types";
import { emailService } from "./email.service";
import { statusStreamService } from "./statusStream.service";
import { createWebhookEvent, webhookService } from "./webhook.service";
import logger from "../utils/logger";

export interface NotificationChannel {
  readonly name: string;
  /** Delivered without making the caller wait, for slow transports. */
  readonly background?: boolean;
  send(job: IVerificationJob): Promise<void>;
}

export const sseChannel: NotificationChannel = {
  name: "sse",
  async send(job) {
    await statusStreamService.broadcast(String(job._id), job.status, {
      teeAttestationHash: job.teeAttestationHash,
      teeSignature: job.teeSignature,
      codeMeasurementHash: job.codeMeasurementHash,
      stellarTransactionHash: job.stellarTransactionHash,
      certificateId: job.certificateId,
      errorMessage: job.errorMessage,
    });
  },
};

export const webhookChannel: NotificationChannel = {
  name: "webhook",
  async send(job) {
    const common = { jobId: String(job._id), contentHash: job.contentHash };
    const txHash = job.stellarTransactionHash ? { txHash: job.stellarTransactionHash } : {};

    if (job.status === VerificationStatus.FAILED) {
      await webhookService.enqueueForStellarPublicKey(
        job.ownerPublicKey,
        createWebhookEvent(VerificationWebhookEvent.FAILED, {
          ...common,
          status: job.status,
          ...(job.errorMessage ? { errorMessage: job.errorMessage } : {}),
        })
      );
      return;
    }

    await webhookService.enqueueForStellarPublicKey(
      job.ownerPublicKey,
      createWebhookEvent(VerificationWebhookEvent.COMPLETED, {
        ...common,
        status: job.status,
        ...(job.certificateId ? { certificateId: job.certificateId } : {}),
        ...txHash,
      })
    );
    if (job.certificateId) {
      await webhookService.enqueueForStellarPublicKey(
        job.ownerPublicKey,
        createWebhookEvent(VerificationWebhookEvent.MINTED, {
          ...common,
          certificateId: job.certificateId,
          ...txHash,
        })
      );
    }
  },
};

export const emailChannel: NotificationChannel = {
  name: "email",
  background: true,
  async send(job) {
    if (!emailService.isConfigured()) return;
    const owner = await User.findOne({ stellarPublicKey: job.ownerPublicKey, isActive: true })
      .select("email")
      .lean<{ email?: string }>();
    if (!owner?.email) return;

    const failed = job.status === VerificationStatus.FAILED;
    await emailService.send({
      to: owner.email,
      subject: `StellarProof verification ${failed ? "failed" : "completed"}`,
      text: [
        `Verification job ${String(job._id)} ${failed ? "failed" : "completed"}.`,
        `Content hash: ${job.contentHash}`,
        ...(failed && job.errorMessage ? [`Reason: ${job.errorMessage}`] : []),
        ...(!failed && job.certificateId ? [`Certificate: ${job.certificateId}`] : []),
        ...(!failed && job.stellarTransactionHash
          ? [`Transaction: ${job.stellarTransactionHash}`]
          : []),
      ].join("\n"),
    });
  },
};

export class NotificationService {
  private readonly pending = new Set<Promise<void>>();

  constructor(private readonly channels: readonly NotificationChannel[]) {}

  /** Fans a finished job out to every channel. Never throws. */
  async notifyJobStatus(job: IVerificationJob): Promise<void> {
    if (
      job.status !== VerificationStatus.COMPLETED &&
      job.status !== VerificationStatus.FAILED
    ) {
      return;
    }

    const awaited: Promise<void>[] = [];
    for (const channel of this.channels) {
      const delivery = this.dispatch(channel, job);
      if (!channel.background) {
        awaited.push(delivery);
        continue;
      }
      this.pending.add(delivery);
      void delivery.finally(() => this.pending.delete(delivery));
    }
    await Promise.all(awaited);
  }

  /** Waits for background deliveries; call before the process exits. */
  async flush(): Promise<void> {
    await Promise.all(this.pending);
  }

  private async dispatch(channel: NotificationChannel, job: IVerificationJob): Promise<void> {
    try {
      await channel.send(job);
    } catch (error: unknown) {
      logger.error("Failed to send job notification", {
        channel: channel.name,
        jobId: String(job._id),
        status: job.status,
        error: error instanceof Error ? error.message : String(error),
      });
    }
  }
}

export const notificationService = new NotificationService([
  sseChannel,
  webhookChannel,
  emailChannel,
]);
