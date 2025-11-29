import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { setupGameServer } from "./gameServer";

export async function registerRoutes(
  httpServer: Server,
  app: Express
): Promise<Server> {
  setupGameServer(httpServer);

  app.get("/api/health", (_req, res) => {
    res.json({ status: "ok" });
  });

  return httpServer;
}
