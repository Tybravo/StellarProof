import { Router } from "express";
import { checkHealth } from "../controllers/health.controller";

const router = Router();

/**
 * @swagger
 * /health:
 *   get:
 *     summary: Health check (unversioned, for load balancers)
 *     tags: [Health]
 *     responses:
 *       200:
 *         description: The API is serving requests; `status` is `degraded` without a database
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/HealthCheckResponse'
 * /api/v1/health:
 *   get:
 *     summary: Health check
 *     tags: [Health]
 *     responses:
 *       200:
 *         description: Same response as `/health`
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/HealthCheckResponse'
 */
router.get("/", checkHealth);

export default router;
