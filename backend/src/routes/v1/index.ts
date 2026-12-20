/**
 * Version 1 API router: every `/api/v1` route is mounted here and only here.
 */
import { Router } from "express";
import healthRoutes from "../health.routes";
import certificateRoutes from "../certificate.routes";
import certificateRevocationRoutes from "../certificate.revocation.routes";
import spvRoutes from "../spv.routes";
import verificationJobRoutes from "../verification.routes";
import manifestRoutes from "../manifest.routes";
import developerRoutes from "../developer.routes";
import authRoutes from "../auth.routes";
import userRoutes from "../user.routes";
import ipfsRoutes from "../ipfs.routes";
import mediaRoutes from "../media.routes";
import networkRoutes from "../network.routes";
import oracleRoutes from "../oracle.routes";
import workerRoutes from "../worker.routes";
import storageRoutes from "./storage.routes";
import verifyRoutes from "./verification.routes";
import registryRoutes from "./registry.routes";
import spvSignatureRoutes from "./spvSignature.routes";

const router = Router();

router.use("/health", healthRoutes);
router.use("/certificates", certificateRoutes);
router.use("/certificates", certificateRevocationRoutes);
router.use("/manifests", manifestRoutes);
router.use("/spv/records", spvRoutes);
router.use("/verification/jobs", verificationJobRoutes);
router.use("/developer", developerRoutes);
router.use("/auth", authRoutes);
router.use("/users", userRoutes);
router.use("/ipfs", ipfsRoutes);
router.use("/media", mediaRoutes);
router.use("/storage", storageRoutes);
router.use("/verify", verifyRoutes);
router.use("/network", networkRoutes);
router.use("/registry", registryRoutes);
router.use("/oracle", oracleRoutes);
router.use("/verification", spvSignatureRoutes);
router.use("/worker", workerRoutes);

export default router;
