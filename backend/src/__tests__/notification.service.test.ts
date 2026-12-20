/**
 * Job notifications over SSE, webhooks and email (issue #735), against a real
 * MongoDB (mongodb-memory-server). Only the SMTP transport is stubbed.
 */
const mockSendMail = jest.fn().mockResolvedValue({});
jest.mock("nodemailer", () => ({
  __esModule: true,
  default: { createTransport: jest.fn(() => ({ sendMail: mockSendMail })) },
}));

import http from "http";
import express from "express";
import mongoose from "mongoose";
import { Keypair } from "@stellar/stellar-sdk";
import { MongoMemoryServer } from "mongodb-memory-server";

import User from "../models/User.model";
import WebhookDelivery from "../models/WebhookDelivery.model";
import WebhookRegistration from "../models/WebhookRegistration.model";
import {
  notificationService,
  NotificationService,
  type NotificationChannel,
} from "../services/notification.service";
import { statusStreamService } from "../services/statusStream.service";
import { VerificationStatus, VerificationWebhookEvent } from "../types/verification.types";
import type { IVerificationJob } from "../types/verification.types";
import logger from "../utils/logger";

jest.setTimeout(180_000);

const ownerPublicKey = Keypair.random().publicKey();

function job(overrides: Partial<IVerificationJob> = {}): IVerificationJob {
  return {
    _id: new mongoose.Types.ObjectId(),
    ownerPublicKey,
    contentHash: "a".repeat(64),
    status: VerificationStatus.COMPLETED,
    certificateId: "cert-1",
    ...overrides,
  } as unknown as IVerificationJob;
}

describe("notificationService", () => {
  let mongo: MongoMemoryServer;
  const originalEnv = { ...process.env };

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
    await Promise.all([User.deleteMany({}), WebhookRegistration.deleteMany({}), WebhookDelivery.deleteMany({})]);
    mockSendMail.mockClear();
    process.env.SMTP_HOST = "smtp.invalid";
    process.env.EMAIL_FROM = "noreply@stellarproof.invalid";
    const owner = await User.create({
      email: "owner@example.com",
      passwordHash: "not-used",
      stellarPublicKey: ownerPublicKey,
    });
    await WebhookRegistration.create({
      ownerId: owner._id,
      url: "https://hooks.example.com",
      events: Object.values(VerificationWebhookEvent),
      secretEncrypted: "unused",
    });
  });

  it("fans a completed job out to email and webhooks", async () => {
    await notificationService.notifyJobStatus(job());
    await notificationService.flush();

    expect(mockSendMail).toHaveBeenCalledWith(
      expect.objectContaining({
        to: "owner@example.com",
        subject: "StellarProof verification completed",
        text: expect.stringContaining("Certificate: cert-1"),
      })
    );
    const events = await WebhookDelivery.find().distinct("eventType");
    expect(events.sort()).toEqual([VerificationWebhookEvent.COMPLETED, VerificationWebhookEvent.MINTED].sort());
  });

  it("includes the failure reason for a failed job", async () => {
    await notificationService.notifyJobStatus(
      job({ status: VerificationStatus.FAILED, errorMessage: "hash mismatch" })
    );
    await notificationService.flush();

    expect(mockSendMail.mock.calls[0][0].text).toContain("Reason: hash mismatch");
    expect(await WebhookDelivery.find().distinct("eventType")).toEqual([VerificationWebhookEvent.FAILED]);
  });

  it("ignores states that are not final", async () => {
    await notificationService.notifyJobStatus(job({ status: VerificationStatus.PROCESSING }));
    await notificationService.flush();

    expect(mockSendMail).not.toHaveBeenCalled();
    expect(await WebhookDelivery.countDocuments()).toBe(0);
  });

  it("sends no email when SMTP is not configured", async () => {
    delete process.env.SMTP_HOST;

    await notificationService.notifyJobStatus(job());
    await notificationService.flush();

    expect(mockSendMail).not.toHaveBeenCalled();
  });

  it("isolates a failing channel and does not wait on a background one", async () => {
    const error = jest.spyOn(logger, "error").mockImplementation(() => logger);
    let release!: () => void;
    const healthy = jest.fn().mockResolvedValue(undefined);
    const channels: NotificationChannel[] = [
      { name: "broken", send: jest.fn().mockRejectedValue(new Error("down")) },
      { name: "slow", background: true, send: () => new Promise<void>((resolve) => (release = resolve)) },
      { name: "healthy", send: healthy },
    ];
    const service = new NotificationService(channels);

    await service.notifyJobStatus(job());

    expect(healthy).toHaveBeenCalled();
    expect(error).toHaveBeenCalledWith(
      "Failed to send job notification",
      expect.objectContaining({ channel: "broken", error: "down" })
    );
    release();
    await service.flush();
    error.mockRestore();
  });

  it("delivers the final status to an open SSE stream", async () => {
    const finished = job();
    const app = express();
    app.get("/stream", (_req, res) => {
      res.setHeader("Content-Type", "text/event-stream");
      res.flushHeaders();
      statusStreamService.subscribe(String(finished._id), res);
      statusStreamService.sendStatus(res, job({ _id: finished._id, status: VerificationStatus.MINTING }));
    });
    const server = app.listen(0);
    const { port } = server.address() as { port: number };

    const body = await new Promise<string>((resolve, reject) => {
      http
        .get(`http://127.0.0.1:${port}/stream`, (res) => {
          let received = "";
          res.setEncoding("utf8");
          res.on("data", (chunk: string) => {
            received += chunk;
            if (received.includes('"completed"')) return;
            void notificationService.notifyJobStatus(finished);
          });
          res.on("end", () => resolve(received));
          const poll = setInterval(() => {
            if (!received.includes('"completed"')) return;
            clearInterval(poll);
            void statusStreamService.disconnectAll();
          }, 10);
        })
        .on("error", reject);
    });
    await notificationService.flush();
    server.close();

    const statuses = body
      .split("\n")
      .filter((line) => line.startsWith("data: "))
      .map((line) => JSON.parse(line.slice("data: ".length)).status);
    expect(statuses).toEqual(["minting", "completed"]);
    expect(statusStreamService.hasSubscribers(String(finished._id))).toBe(false);
  });
});
