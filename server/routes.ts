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

  app.get("/api/stats/leaderboard", async (_req, res) => {
    try {
      const topPlayers = await storage.getTopPlayers(20);
      res.json(topPlayers);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch leaderboard" });
    }
  });

  app.get("/api/stats/player/:playerName", async (req, res) => {
    try {
      const stats = await storage.getPlayerStats(req.params.playerName);
      if (!stats) {
        return res.status(404).json({ error: "Player not found" });
      }
      res.json(stats);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch player stats" });
    }
  });

  app.get("/api/games/recent", async (_req, res) => {
    try {
      const games = await storage.getRecentGames(20);
      res.json(games);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch recent games" });
    }
  });

  app.get("/api/games/:gameId/rounds", async (req, res) => {
    try {
      const gameId = parseInt(req.params.gameId);
      if (isNaN(gameId)) {
        return res.status(400).json({ error: "Invalid game ID" });
      }
      const rounds = await storage.getGameRounds(gameId);
      res.json(rounds);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch game rounds" });
    }
  });

  return httpServer;
}
