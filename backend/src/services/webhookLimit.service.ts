/**
 * Per-developer and per-registration webhook limits.
 */
import { StatusCodes } from "http-status-codes";
import App from "../models/App.model";
import WebhookRegistration from "../models/WebhookRegistration.model";
import { webhookLimits } from "../config/webhookLimits";
import { AppError } from "../errors/AppError";

const WINDOW_MS = 60_000;

export interface DeliverySlot {
  allowed: boolean;
  /** When the next window opens. */
  resetsAt: Date;
}

function limitError(limit: number): AppError {
  return new AppError(
    `Active webhook limit of ${limit} reached; deactivate or delete a webhook first`,
    StatusCodes.CONFLICT,
    "WEBHOOK_LIMIT_REACHED"
  );
}

/** Active webhooks across account registrations and the developer's apps. */
async function countActive(ownerId: string): Promise<number> {
  const [registrations, apps] = await Promise.all([
    WebhookRegistration.countDocuments({ ownerId, isActive: true }),
    App.find({ userId: ownerId, isActive: true })
      .select("webhooks.isActive")
      .lean<Array<{ webhooks?: Array<{ isActive?: boolean }> }>>(),
  ]);
  return apps.reduce(
    (total, app) => total + (app.webhooks ?? []).filter((hook) => hook.isActive !== false).length,
    registrations
  );
}

export const webhookLimitService = {
  countActive,

  /** Rejects before a webhook is added when the developer is already full. */
  async assertCanActivate(ownerId: string): Promise<void> {
    const limit = webhookLimits().maxActivePerDeveloper;
    if ((await countActive(ownerId)) >= limit) throw limitError(limit);
  },

  /**
   * Re-checks after a write. Concurrent requests can all pass the first check,
   * so a request that overshot the limit undoes itself.
   */
  async enforceAfterActivation(ownerId: string, undo: () => Promise<unknown>): Promise<void> {
    const limit = webhookLimits().maxActivePerDeveloper;
    if ((await countActive(ownerId)) <= limit) return;
    await undo();
    throw limitError(limit);
  },

  /**
   * Atomically takes one delivery from the registration's current window.
   * The counter lives on the registration so all processes share it.
   */
  async reserveDeliverySlot(registrationId: unknown, now: Date): Promise<DeliverySlot> {
    const limit = webhookLimits().maxDeliveriesPerMinute;
    const windowStart = new Date(Math.floor(now.getTime() / WINDOW_MS) * WINDOW_MS);
    const resetsAt = new Date(windowStart.getTime() + WINDOW_MS);

    const take = async (): Promise<boolean> => {
      const result = await WebhookRegistration.updateOne(
        { _id: registrationId, rateWindowStart: windowStart, rateWindowCount: { $lt: limit } },
        { $inc: { rateWindowCount: 1 } },
        { timestamps: false }
      );
      return result.modifiedCount === 1;
    };

    if (await take()) return { allowed: true, resetsAt };

    const opened = await WebhookRegistration.updateOne(
      { _id: registrationId, rateWindowStart: { $not: { $gte: windowStart } } },
      { $set: { rateWindowStart: windowStart, rateWindowCount: 1 } },
      { timestamps: false }
    );
    if (opened.modifiedCount === 1) return { allowed: true, resetsAt };

    // Another process may have opened this window between the two updates.
    return { allowed: await take(), resetsAt };
  },
};
