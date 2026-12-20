/**
 * Root router: the unversioned health check and the versioned API.
 */
import { Router } from "express";
import healthRoutes from "./health.routes";
import v1Routes from "./v1";

const router = Router();

/** Unversioned: used by load balancers and Docker HEALTHCHECK. */
router.use("/health", healthRoutes);
router.use("/api/v1", v1Routes);

export default router;
