/**
 * Server-Sent Events fan-out for verification job status changes.
 *
 * Subscribers are held in process memory, so a client only receives the
 * transitions applied by the process it is connected to.
 */
import type { Response } from "express";
import type { VerificationStatus } from "../types/verification.types";
import type { IVerificationJob } from "../types/verification.types";

/** Keeps idle streams from being closed by proxies and load balancers. */
const KEEP_ALIVE_MS = 25_000;

export class StatusStreamService {
  private readonly subscribers = new Map<string, Map<Response, NodeJS.Timeout>>();

  /**
   * Registers an SSE response for a job. The caller sets the SSE headers and
   * sends the initial event; the subscription ends when the response closes.
   */
  subscribe(jobId: string, res: Response): void {
    const jobSubscribers = this.subscribers.get(jobId) ?? new Map<Response, NodeJS.Timeout>();
    this.subscribers.set(jobId, jobSubscribers);

    const keepAlive = setInterval(() => this.write(jobId, res, ": keep-alive\n\n"), KEEP_ALIVE_MS);
    keepAlive.unref();
    jobSubscribers.set(res, keepAlive);

    const cleanup = (): void => this.unsubscribe(jobId, res);
    res.on("close", cleanup);
    res.on("error", cleanup);
  }

  /** Sends the current state of a job to one subscriber. */
  sendStatus(res: Response, job: IVerificationJob): void {
    const jobId = String(job._id);
    this.write(
      jobId,
      res,
      this.serialize({
        jobId,
        status: job.status,
        ownerPublicKey: job.ownerPublicKey,
        contentHash: job.contentHash,
        teeAttestationHash: job.teeAttestationHash ?? null,
        stellarTransactionHash: job.stellarTransactionHash ?? null,
        certificateId: job.certificateId ?? null,
        errorMessage: job.errorMessage ?? null,
        createdAt: job.createdAt,
        updatedAt: job.updatedAt,
      })
    );
  }

  /** Sends a status transition to every subscriber of a job. */
  async broadcast(
    jobId: string,
    status: VerificationStatus,
    extra: Record<string, unknown> = {}
  ): Promise<void> {
    const jobSubscribers = this.subscribers.get(jobId);
    if (!jobSubscribers) return;

    const message = this.serialize({ ...extra, jobId, status });
    for (const res of [...jobSubscribers.keys()]) this.write(jobId, res, message);
  }

  unsubscribe(jobId: string, res: Response): void {
    const jobSubscribers = this.subscribers.get(jobId);
    if (!jobSubscribers) return;
    clearInterval(jobSubscribers.get(res));
    jobSubscribers.delete(res);
    if (jobSubscribers.size === 0) this.subscribers.delete(jobId);
  }

  getSubscriberCount(jobId: string): number {
    return this.subscribers.get(jobId)?.size ?? 0;
  }

  hasSubscribers(jobId: string): boolean {
    return this.getSubscriberCount(jobId) > 0;
  }

  /** Ends every open stream; used during shutdown. */
  async disconnectAll(): Promise<void> {
    for (const [jobId, jobSubscribers] of [...this.subscribers]) {
      for (const res of [...jobSubscribers.keys()]) {
        this.unsubscribe(jobId, res);
        res.end();
      }
    }
  }

  private write(jobId: string, res: Response, message: string): void {
    try {
      res.write(message);
    } catch {
      this.unsubscribe(jobId, res);
    }
  }

  private serialize(data: Record<string, unknown>): string {
    return `event: status\ndata: ${JSON.stringify(data)}\n\n`;
  }
}

export const statusStreamService = new StatusStreamService();
