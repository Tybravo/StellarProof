import type { Request, Response } from "express";
import { getHealthReport } from "../services/health.service";

/**
 * Always answers 200 while the process can serve requests, so load balancers do
 * not restart it over a database blip; `status` reports the degradation.
 */
export const checkHealth = (_req: Request, res: Response): void => {
  res.status(200).json(getHealthReport());
};
