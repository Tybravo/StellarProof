/**
 * Integration test: health endpoints served by the shared health router.
 */
import express from "express";
import request from "supertest";
import healthRoutes from "../routes/health.routes";

const mockConnection = { readyState: 1 };
jest.mock("mongoose", () => ({
  __esModule: true,
  default: {
    get connection() {
      return mockConnection;
    },
  },
}));

function buildTestApp() {
  const app = express();
  app.use("/health", healthRoutes);
  app.use("/api/v1/health", healthRoutes);
  return app;
}

function withReadyState(state: number): void {
  mockConnection.readyState = state;
}

describe.each(["/health", "/api/v1/health"])("GET %s", (path) => {
  const app = buildTestApp();

  it("reports ok while the database is connected", async () => {
    withReadyState(1);
    const res = await request(app).get(path);

    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      status: "ok",
      service: "stellarproof-backend",
      timestamp: expect.any(String),
      uptime: expect.any(Number),
      database: { status: "connected" },
    });
    expect(new Date(res.body.timestamp).toISOString()).toBe(res.body.timestamp);
  });

  it("stays 200 but reports degraded without a database", async () => {
    withReadyState(0);
    const res = await request(app).get(path);

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ status: "degraded", database: { status: "disconnected" } });
  });

  it("returns 404 for other methods", async () => {
    expect((await request(app).post(path)).status).toBe(404);
  });
});
