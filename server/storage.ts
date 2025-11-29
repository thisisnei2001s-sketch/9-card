import { drizzle } from "drizzle-orm/neon-http";
import { neon } from "@neondatabase/serverless";
import { eq, sql, desc, and } from "drizzle-orm";
import { 
  users, 
  gameHistory,
  roundHistory,
  playerStats,
  type User, 
  type InsertUser,
  type GameHistory,
  type InsertGameHistory,
  type RoundHistory,
  type InsertRoundHistory,
  type PlayerStats,
  type InsertPlayerStats,
  type RoundResultEntry
} from "@shared/schema";

const DATABASE_URL = process.env.DATABASE_URL;
if (!DATABASE_URL) {
  throw new Error("DATABASE_URL is not defined");
}

const client = neon(DATABASE_URL);
export const db = drizzle(client);

export interface IStorage {
  getUser(id: number): Promise<User | undefined>;
  getUserByUsername(username: string): Promise<User | undefined>;
  createUser(user: InsertUser): Promise<User>;
  createGame(data: { roomCode: string; betAmount: number; hostName: string; playerNames: string[] }): Promise<GameHistory>;
  updateGameEnd(gameId: number, totalRounds: number): Promise<void>;
  saveRound(gameId: number, roundNumber: number, results: RoundResultEntry[]): Promise<RoundHistory>;
  updatePlayerStats(playerName: string, roundScore: number, isDerby: boolean, breaksAchieved: number, handTypes: { threeOfAKind: number; straightFlush: number; straight: number }): Promise<void>;
  incrementGamesPlayed(playerName: string): Promise<void>;
  getPlayerStats(playerName: string): Promise<PlayerStats | undefined>;
  getTopPlayers(limit?: number): Promise<PlayerStats[]>;
  getRecentGames(limit?: number): Promise<GameHistory[]>;
  getGameRounds(gameId: number): Promise<RoundHistory[]>;
}

class DatabaseStorage implements IStorage {
  async getUser(id: number): Promise<User | undefined> {
    const result = await db.select().from(users).where(eq(users.id, id)).limit(1);
    return result[0];
  }

  async getUserByUsername(username: string): Promise<User | undefined> {
    const result = await db.select().from(users).where(eq(users.username, username)).limit(1);
    return result[0];
  }

  async createUser(insertUser: InsertUser): Promise<User> {
    const result = await db.insert(users).values(insertUser).returning();
    return result[0];
  }

  async createGame(data: { roomCode: string; betAmount: number; hostName: string; playerNames: string[] }): Promise<GameHistory> {
    const result = await db.insert(gameHistory).values({
      roomCode: data.roomCode,
      betAmount: data.betAmount,
      hostName: data.hostName,
      playerNames: data.playerNames,
    }).returning();
    return result[0];
  }

  async updateGameEnd(gameId: number, totalRounds: number): Promise<void> {
    await db.update(gameHistory)
      .set({ endedAt: new Date(), totalRounds })
      .where(eq(gameHistory.id, gameId));
  }

  async saveRound(gameId: number, roundNumber: number, results: RoundResultEntry[]): Promise<RoundHistory> {
    const result = await db.insert(roundHistory).values({
      gameId,
      roundNumber,
      results,
    }).returning();
    return result[0];
  }

  async updatePlayerStats(
    playerName: string, 
    roundScore: number, 
    isDerby: boolean, 
    breaksAchieved: number, 
    handTypes: { threeOfAKind: number; straightFlush: number; straight: number }
  ): Promise<void> {
    const existing = await this.getPlayerStats(playerName);
    
    if (existing) {
      await db.update(playerStats)
        .set({
          roundsPlayed: sql`${playerStats.roundsPlayed} + 1`,
          totalScore: sql`${playerStats.totalScore} + ${roundScore}`,
          highestRoundScore: sql`GREATEST(${playerStats.highestRoundScore}, ${roundScore})`,
          lowestRoundScore: sql`LEAST(${playerStats.lowestRoundScore}, ${roundScore})`,
          derbiesWon: sql`${playerStats.derbiesWon} + ${isDerby ? 1 : 0}`,
          breaksAchieved: sql`${playerStats.breaksAchieved} + ${breaksAchieved}`,
          threeOfAKindCount: sql`${playerStats.threeOfAKindCount} + ${handTypes.threeOfAKind}`,
          straightFlushCount: sql`${playerStats.straightFlushCount} + ${handTypes.straightFlush}`,
          straightCount: sql`${playerStats.straightCount} + ${handTypes.straight}`,
          updatedAt: new Date(),
        })
        .where(eq(playerStats.playerName, playerName));
    } else {
      await db.insert(playerStats).values({
        playerName,
        roundsPlayed: 1,
        totalScore: roundScore,
        highestRoundScore: roundScore,
        lowestRoundScore: roundScore,
        derbiesWon: isDerby ? 1 : 0,
        breaksAchieved,
        threeOfAKindCount: handTypes.threeOfAKind,
        straightFlushCount: handTypes.straightFlush,
        straightCount: handTypes.straight,
      });
    }
  }

  async incrementGamesPlayed(playerName: string): Promise<void> {
    const existing = await this.getPlayerStats(playerName);
    
    if (existing) {
      await db.update(playerStats)
        .set({
          gamesPlayed: sql`${playerStats.gamesPlayed} + 1`,
          updatedAt: new Date(),
        })
        .where(eq(playerStats.playerName, playerName));
    } else {
      await db.insert(playerStats).values({
        playerName,
        gamesPlayed: 1,
      });
    }
  }

  async getPlayerStats(playerName: string): Promise<PlayerStats | undefined> {
    const result = await db.select().from(playerStats).where(eq(playerStats.playerName, playerName)).limit(1);
    return result[0];
  }

  async getTopPlayers(limit = 10): Promise<PlayerStats[]> {
    return db.select().from(playerStats)
      .orderBy(desc(playerStats.totalScore))
      .limit(limit);
  }

  async getRecentGames(limit = 10): Promise<GameHistory[]> {
    return db.select().from(gameHistory)
      .orderBy(desc(gameHistory.startedAt))
      .limit(limit);
  }

  async getGameRounds(gameId: number): Promise<RoundHistory[]> {
    return db.select().from(roundHistory)
      .where(eq(roundHistory.gameId, gameId))
      .orderBy(roundHistory.roundNumber);
  }
}

export const storage = new DatabaseStorage();
