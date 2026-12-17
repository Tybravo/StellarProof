/**
 * Webhook payload, registration and delivery-rate limits (issue #764), against
 * a real MongoDB (mongodb-memory-server). Only outbound `fetch` is stubbed.
 */
import mongoose from "mongoose";
import { MongoMemoryServer } from "mongodb-memory-server";

import App from "../models/App.model";
import WebhookDelivery from "../models/WebhookDelivery.model";
import WebhookRegistration from "../models/WebhookRegistration.model";
import { createApp, registerWebhook } from "../services/app.service";
import { createWebhookEvent, webhookService } from "../services/webhook.service";
import { webhookRegistrationService } from "../services/webhookRegistration.service";
import { VerificationStatus, VerificationWebhookEvent } from "../types/verification.types";
import { capWebhookPayload } from "../utils/webhookPayload";

jest.setTimeout(180_000);

const events = [VerificationWebhookEvent.FAILED];
const bytes = (value: unknown) => Buffer.byteLength(JSON.stringify(value));

const failedEvent = (errorMessage: string) =>
  createWebhookEvent(VerificationWebhookEvent.FAILED, {
    jobId: "job-1",
    contentHash: "c".repeat(64),
    status: VerificationStatus.FAILED,
    errorMessage,
  });

describe("capWebhookPayload", () => {
  it("leaves a payload within the cap untouched", () => {
    const event = failedEvent("short");
    expect(capWebhookPayload(event, 1_024)).toBe(event);
  });

  it.each(["x", "é", "\u{1F600}", '"\n'])("truncates long %j text with ... and stays valid", (unit) => {
    const event = failedEvent(unit.repeat(2_000));
    const capped = capWebhookPayload(event, 1_024);

    expect(bytes(capped)).toBeLessThanOrEqual(1_024);
    expect(capped.data.errorMessage?.endsWith("...")).toBe(true);
    expect(capped.data.errorMessage).not.toMatch(/[\uD800-\uDBFF](?![\uDC00-\uDFFF])/);
    expect(capped).toMatchObject({ id: event.id, type: event.type, data: { jobId: "job-1" } });
    expect(event.data.errorMessage).toBe(unit.repeat(2_000));
  });

  it("rejects a payload that truncation cannot shrink", () => {
    const numbers = { values: Array.from({ length: 1_000 }, (_, index) => index) };
    expect(() => capWebhookPayload(numbers, 1_024)).toThrow(/exceeds/);
  });
});

describe("webhook limits", () => {
  let mongo: MongoMemoryServer;
  const originalEnv = { ...process.env };
  let ownerId: string;

  const register = (path: string) =>
    webhookRegistrationService.create(ownerId, { url: `https://hooks.example.com/${path}`, events });

  beforeAll(async () => {
    mongo = await MongoMemoryServer.create();
    await mongoose.connect(mongo.getUri());
  });

  afterAll(async () => {
    process.env = originalEnv;
    await mongoose.disconnect();
    await mongo.stop();
  });

  beforeEach(async () => {
    await Promise.all([App.deleteMany({}), WebhookRegistration.deleteMany({}), WebhookDelivery.deleteMany({})]);
    ownerId = String(new mongoose.Types.ObjectId());
    process.env.WEBHOOK_SECRET_ENCRYPTION_KEY = "ab".repeat(32);
    process.env.WEBHOOK_MAX_ACTIVE_PER_DEVELOPER = "2";
    process.env.WEBHOOK_MAX_DELIVERIES_PER_MINUTE = "2";
    process.env.WEBHOOK_MAX_PAYLOAD_BYTES = "1024";
  });

  afterEach(() => jest.restoreAllMocks());

  it("caps active webhooks across account and app registrations", async () => {
    const app = await createApp(ownerId, { name: "limits" });
    await register("one");
    await registerWebhook(ownerId, app.id, { url: "https://hooks.example.com/app", events });

    await expect(register("two")).rejects.toMatchObject({ statusCode: 409, code: "WEBHOOK_LIMIT_REACHED" });
    await expect(
      registerWebhook(ownerId, app.id, { url: "https://hooks.example.com/app2", events })
    ).rejects.toMatchObject({ code: "WEBHOOK_LIMIT_REACHED" });
  });

  it("frees a slot on deactivation and checks it again on reactivation", async () => {
    const first = String((await register("one")).registration._id);
    await register("two");
    await webhookRegistrationService.update(ownerId, first, { isActive: false });
    await register("three");

    await expect(
      webhookRegistrationService.update(ownerId, first, { isActive: true })
    ).rejects.toMatchObject({ code: "WEBHOOK_LIMIT_REACHED" });
  });

  it("does not let concurrent registrations exceed the cap", async () => {
    await WebhookRegistration.init();

    await Promise.allSettled(["a", "b", "c", "d", "e"].map(register));

    expect(await WebhookRegistration.countDocuments({ ownerId, isActive: true })).toBeLessThanOrEqual(2);
  });

  it("stores the truncated payload for delivery", async () => {
    await register("one");

    await webhookService.enqueueForOwner(ownerId, failedEvent("x".repeat(5_000)));

    const delivery = await WebhookDelivery.findOne().lean();
    expect(bytes(delivery?.payload)).toBeLessThanOrEqual(1_024);
  });

  it("defers deliveries over the rate cap without spending attempts", async () => {
    const fetchMock = jest
      .spyOn(globalThis, "fetch")
      .mockImplementation(async () => new Response(null, { status: 204 }));
    await register("one");
    for (let index = 0; index < 5; index += 1) {
      await webhookService.enqueueForOwner(ownerId, failedEvent(`failure ${index}`));
    }
    const now = new Date(Math.floor(Date.now() / 60_000) * 60_000 + 61_000);

    await expect(webhookService.processDueDeliveries(now)).resolves.toBe(2);
    await expect(webhookService.processDueDeliveries(now)).resolves.toBe(0);

    expect(fetchMock).toHaveBeenCalledTimes(2);
    // Registrations made through the service can be decrypted and signed.
    expect(await WebhookDelivery.countDocuments({ status: "delivered" })).toBe(2);
    const waiting = await WebhookDelivery.find({ status: "pending" }).lean();
    expect(waiting).toHaveLength(3);
    for (const delivery of waiting) {
      expect(delivery.attempts).toBe(0);
      expect(delivery.nextAttemptAt.getTime()).toBeGreaterThan(now.getTime());
    }

    await expect(
      webhookService.processDueDeliveries(new Date(now.getTime() + 60_000))
    ).resolves.toBe(2);
  });
});
