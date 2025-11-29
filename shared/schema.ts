import { pgTable, text, serial, integer, boolean, timestamp, jsonb } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

export const users = pgTable("users", {
  id: serial("id").primaryKey(),
  username: text("username").notNull().unique(),
  password: text("password").notNull(),
});

export const insertUserSchema = createInsertSchema(users).pick({
  username: true,
  password: true,
});

export type InsertUser = z.infer<typeof insertUserSchema>;
export type User = typeof users.$inferSelect;

export const gameHistory = pgTable("game_history", {
  id: serial("id").primaryKey(),
  roomCode: text("room_code").notNull(),
  startedAt: timestamp("started_at").defaultNow().notNull(),
  endedAt: timestamp("ended_at"),
  betAmount: integer("bet_amount").notNull(),
  totalRounds: integer("total_rounds").default(0),
  hostName: text("host_name").notNull(),
  playerNames: jsonb("player_names").$type<string[]>().notNull(),
});

export type RoundResultEntry = {
  playerId: string;
  playerName: string;
  piles: Array<{
    cards: Array<{ id: string; rank: string; suit: string }>;
    handType: string;
  }>;
  roundScore: number;
  isDerby: boolean;
};

export const roundHistory = pgTable("round_history", {
  id: serial("id").primaryKey(),
  gameId: integer("game_id").notNull().references(() => gameHistory.id),
  roundNumber: integer("round_number").notNull(),
  playedAt: timestamp("played_at").defaultNow().notNull(),
  results: jsonb("results").$type<RoundResultEntry[]>().notNull(),
});

export const playerStats = pgTable("player_stats", {
  id: serial("id").primaryKey(),
  playerName: text("player_name").notNull().unique(),
  gamesPlayed: integer("games_played").default(0).notNull(),
  roundsPlayed: integer("rounds_played").default(0).notNull(),
  totalScore: integer("total_score").default(0).notNull(),
  highestRoundScore: integer("highest_round_score").default(0).notNull(),
  lowestRoundScore: integer("lowest_round_score").default(0).notNull(),
  derbiesWon: integer("derbies_won").default(0).notNull(),
  breaksAchieved: integer("breaks_achieved").default(0).notNull(),
  threeOfAKindCount: integer("three_of_a_kind_count").default(0).notNull(),
  straightFlushCount: integer("straight_flush_count").default(0).notNull(),
  straightCount: integer("straight_count").default(0).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const insertGameHistorySchema = createInsertSchema(gameHistory);
export const insertRoundHistorySchema = createInsertSchema(roundHistory);
export const insertPlayerStatsSchema = createInsertSchema(playerStats);

export type GameHistory = typeof gameHistory.$inferSelect;
export type InsertGameHistory = z.infer<typeof insertGameHistorySchema>;
export type RoundHistory = typeof roundHistory.$inferSelect;
export type InsertRoundHistory = z.infer<typeof insertRoundHistorySchema>;
export type PlayerStats = typeof playerStats.$inferSelect;
export type InsertPlayerStats = z.infer<typeof insertPlayerStatsSchema>;
