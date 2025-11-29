export type Suit = 'clubs' | 'diamonds' | 'hearts' | 'spades';
export type Rank = '2' | '3' | '4' | '5' | '6' | '7' | '8' | '9' | '10' | 'J' | 'Q' | 'K' | 'A';

export interface Card {
  suit: Suit;
  rank: Rank;
  id: string;
}

export type HandType = 'three_of_a_kind' | 'straight_flush' | 'straight' | 'sian' | 'high_card';

export interface HandResult {
  type: HandType;
  value: number;
  highCard: Card;
  cards: Card[];
}

export interface Pile {
  cards: Card[];
  result?: HandResult;
}

export interface Player {
  id: string;
  name: string;
  hand: Card[];
  piles: [Pile, Pile, Pile] | null;
  score: number;
  totalScore: number;
  isReady: boolean;
  isHost: boolean;
  isConnected: boolean;
  isAI?: boolean;
}

export interface RoundResult {
  playerId: string;
  playerName: string;
  piles: [Pile, Pile, Pile];
  roundScore: number;
  breakdown: {
    opponentId: string;
    opponentName: string;
    pileResults: [number, number, number];
    isBreak: boolean;
    multiplier: number;
    totalVsOpponent: number;
  }[];
  isDerby: boolean;
}

export interface GameState {
  phase: 'lobby' | 'dealing' | 'arranging' | 'results';
  players: Player[];
  betAmount: number;
  maxPlayers: number;
  roomCode: string;
  currentRound: number;
  roundResults: RoundResult[];
}

export interface ChatMessage {
  id: string;
  playerId: string;
  playerName: string;
  message: string;
  timestamp: number;
}

export type ClientMessage = 
  | { type: 'join'; playerName: string; roomCode: string }
  | { type: 'create'; playerName: string; maxPlayers: number; betAmount: number }
  | { type: 'start_game' }
  | { type: 'submit_piles'; piles: [Card[], Card[], Card[]] }
  | { type: 'ready' }
  | { type: 'chat'; message: string }
  | { type: 'add_ai' }
  | { type: 'remove_ai'; aiPlayerId: string }
  | { type: 'kick_player'; targetPlayerId: string };

export type ServerMessage =
  | { type: 'game_state'; state: GameState }
  | { type: 'player_joined'; player: Player }
  | { type: 'player_left'; playerId: string }
  | { type: 'hand_dealt'; hand: Card[] }
  | { type: 'round_results'; results: RoundResult[] }
  | { type: 'chat_message'; message: ChatMessage }
  | { type: 'error'; message: string }
  | { type: 'room_created'; roomCode: string };
