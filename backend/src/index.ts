import { createApp } from "./app";
import { initCloudinary } from "./config/cloudinary";
import { connectDatabase, disconnectDatabase } from "./config/database";
import { env } from "./config/env";
import { startCleanupJob } from "./jobs/cleanup.job";
import { startVerificationTimeoutJob } from "./jobs/verificationTimeout.job";
import { startEventIngestionJob } from "./jobs/eventIngestion.job";
import { startCertificateIndexerJob } from "./jobs/certificateIndexer.job";
import { startStorageHealthJob } from "./jobs/storageHealth.job";
import { startKmsRotationJob } from "./jobs/kmsRotation.job";
import { startWebhookDeliveryJob } from "./jobs/webhookDelivery.job";
import { statusStreamService } from "./services/statusStream.service";
import { notificationService } from "./services/notification.service";

function hasCloudinaryConfig(): boolean {
  return Boolean(
    process.env.CLOUDINARY_CLOUD_NAME &&
      process.env.CLOUDINARY_API_KEY &&
      process.env.CLOUDINARY_API_SECRET
  );
}

async function main(): Promise<void> {
  await connectDatabase();

  startVerificationTimeoutJob();
  startStorageHealthJob();
  const stopEventIngestion =
    env.STELLAR_ORACLE_CONTRACT_ID && env.STELLAR_PROVENANCE_CONTRACT_ID
      ? startEventIngestionJob()
      : undefined;
  const stopCertificateIndexer = env.STELLAR_PROVENANCE_CONTRACT_ID
    ? startCertificateIndexerJob()
    : undefined;

  const kmsRotationJob = startKmsRotationJob();
  const webhookDeliveryJob = startWebhookDeliveryJob();

  if (hasCloudinaryConfig()) {
    initCloudinary();
    startCleanupJob();
  }

  const app = createApp();
  const server = app.listen(env.PORT, () => {
    console.log(
      `[Server] StellarProof backend listening on port ${env.PORT} (${env.NODE_ENV})`
    );
  });

  const shutdown = async (signal: string): Promise<void> => {
    stopEventIngestion?.();
    stopCertificateIndexer?.();
    webhookDeliveryJob.stop();
    console.log(`[Server] ${signal} received — shutting down gracefully`);
    await statusStreamService.disconnectAll();
    server.close(async () => {
      await notificationService.flush();
      await disconnectDatabase();
      console.log("[Server] HTTP server closed");
      process.exit(0);
    });

    setTimeout(() => {
      console.error("[Server] Forced shutdown after timeout");
      process.exit(1);
    }, 10_000).unref();
  };

  process.on("SIGTERM", () => void shutdown("SIGTERM"));
  process.on("SIGINT", () => void shutdown("SIGINT"));
}

main().catch((err: unknown) => {
  console.error("[Server] Fatal startup error:", err);
  process.exit(1);
});
