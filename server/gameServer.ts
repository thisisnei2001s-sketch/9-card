import { WebSocket, WebSocketServer } from 'ws';
import { Server } from 'http';
import type {
GameState, Player, Card, ClientMessage, ServerMessage, ChatMessage, Pile, RoundResult
} from '@shared/gameTypes';
import {
createDeck, shuffleDeck, dealCards, evaluateHand, calculateRoundResults, generateRoomCode, validatePiles, aiArrangeCards, getHandTypeName
} from '@shared/gameLogic';
import { log } from './index';
import { storage } from './storage';
import type { RoundResultEntry } from '@shared/schema';

const AI_NAMES = ['Bot Alpha', 'Bot Beta', 'Bot Gamma', 'Bot Delta', 'Bot Epsilon'];

interface GameRoom {
state: GameState;
clients: Map<string, WebSocket>;
deck: Card[];
gameDbId?: number;
}

const rooms = new Map<string, GameRoom>();

export function setupGameServer(server: Server) {
const wss = new WebSocketServer({ server, path: '/ws' });

wss.on('connection', (ws: WebSocket) => {
let currentPlayerId: string | null = null;
let currentRoomCode: string | null = null;

log('New WebSocket connection', 'game');  

ws.on('message', (data: Buffer) => {  
  try {  
    const message: ClientMessage = JSON.parse(data.toString());  
    log(`Received message: ${message.type}`, 'game');  

    switch (message.type) {  
      case 'create':  
        handleCreateRoom(ws, message, (playerId, roomCode) => {  
          currentPlayerId = playerId;  
          currentRoomCode = roomCode;  
        });  
        break;  

      case 'join':  
        handleJoinRoom(ws, message, (playerId, roomCode) => {  
          currentPlayerId = playerId;  
          currentRoomCode = roomCode;  
        });  
        break;  

      case 'start_game':  
        if (currentRoomCode) {  
          handleStartGame(currentRoomCode, currentPlayerId);  
        }  
        break;  

      case 'submit_piles':  
        if (currentRoomCode && currentPlayerId) {  
          handleSubmitPiles(currentRoomCode, currentPlayerId, message.piles);  
        }  
        break;  

      case 'ready':  
        if (currentRoomCode && currentPlayerId) {  
          handleReady(currentRoomCode, currentPlayerId);  
        }  
        break;  

      case 'chat':  
        if (currentRoomCode && currentPlayerId) {  
          handleChat(currentRoomCode, currentPlayerId, message.message);  
        }  
        break;  

      case 'add_ai':  
        if (currentRoomCode && currentPlayerId) {  
          handleAddAI(currentRoomCode, currentPlayerId);  
        }  
        break;  

      case 'remove_ai':  
        if (currentRoomCode && currentPlayerId) {  
          handleRemoveAI(currentRoomCode, currentPlayerId, message.aiPlayerId);  
        }  
        break;  

      case 'kick_player':  
        if (currentRoomCode && currentPlayerId) {  
          handleKickPlayer(currentRoomCode, currentPlayerId, message.targetPlayerId);  
        }  
        break;  
    }  
  } catch (error) {  
    log(`Error processing message: ${error}`, 'game');  
    sendError(ws, 'Invalid message format');  
  }  
});  

ws.on('close', () => {  
  log('WebSocket connection closed', 'game');  
  if (currentRoomCode && currentPlayerId) {  
    handlePlayerDisconnect(currentRoomCode, currentPlayerId);  
  }  
});  

ws.on('error', (error) => {  
  log(`WebSocket error: ${error}`, 'game');  
});

});

log('Game WebSocket server initialized', 'game');
}

function handleCreateRoom(
ws: WebSocket,
message: { playerName: string; maxPlayers: number; betAmount: number },
callback: (playerId: string, roomCode: string) => void
) {
const roomCode = generateRoomCode();
const playerId = generatePlayerId();

const player: Player = {
id: playerId,
name: message.playerName,
hand: [],
piles: null,
score: 0,
totalScore: 0,
isReady: false,
isHost: true,
isConnected: true
};

const state: GameState = {
phase: 'lobby',
players: [player],
betAmount: message.betAmount,
maxPlayers: message.maxPlayers,
roomCode,
currentRound: 0,
roundResults: []
};

const room: GameRoom = {
state,
clients: new Map([[playerId, ws]]),
deck: []
};

rooms.set(roomCode, room);
callback(playerId, roomCode);

const response: ServerMessage = { type: 'room_created', roomCode };
ws.send(JSON.stringify(response));
broadcastGameState(roomCode);

log(Room ${roomCode} created by ${message.playerName}, 'game');
}

function handleJoinRoom(
ws: WebSocket,
message: { playerName: string; roomCode: string },
callback: (playerId: string, roomCode: string) => void
) {
const room = rooms.get(message.roomCode);

if (!room) {
sendError(ws, 'Room not found');
return;
}

if (room.state.players.length >= room.state.maxPlayers) {
sendError(ws, 'Room is full');
return;
}

if (room.state.phase !== 'lobby') {
sendError(ws, 'Game already in progress');
return;
}

const playerId = generatePlayerId();
const player: Player = {
id: playerId,
name: message.playerName,
hand: [],
piles: null,
score: 0,
totalScore: 0,
isReady: false,
isHost: false,
isConnected: true
};

room.state.players.push(player);
room.clients.set(playerId, ws);
callback(playerId, message.roomCode);

broadcastGameState(message.roomCode);
broadcastToRoom(message.roomCode, { type: 'player_joined', player });

log(${message.playerName} joined room ${message.roomCode}, 'game');
}

async function handleStartGame(roomCode: string, playerId: string | null) {
const room = rooms.get(roomCode);
if (!room) return;

const player = room.state.players.find(p => p.id === playerId);
if (!player?.isHost) {
const ws = room.clients.get(playerId || '');
if (ws) sendError(ws, 'Only the host can start the game');
return;
}

if (room.state.players.length < 2) {
const ws = room.clients.get(playerId || '');
if (ws) sendError(ws, 'Need at least 2 players to start');
return;
}

try {
const gameRecord = await storage.createGame({
roomCode,
betAmount: room.state.betAmount,
hostName: player.name,
playerNames: room.state.players.map(p => p.name)
});
room.gameDbId = gameRecord.id;
log(Game record created with ID ${gameRecord.id} for room ${roomCode}, 'game');

for (const p of room.state.players) {  
  if (!p.isAI) {  
    await storage.incrementGamesPlayed(p.name);  
  }  
}

} catch (error) {
log(Error creating game record: ${error}, 'game');
}

room.state.phase = 'dealing';
room.state.currentRound++;
room.deck = shuffleDeck(createDeck());

const hands = dealCards(room.deck, room.state.players.length);

room.state.players.forEach((p, index) => {
p.hand = hands[index];
p.piles = null;
p.isReady = false;
p.score = 0;
});

room.state.players.forEach(p => {
const ws = room.clients.get(p.id);
if (ws && ws.readyState === WebSocket.OPEN) {
const msg: ServerMessage = { type: 'hand_dealt', hand: p.hand };
ws.send(JSON.stringify(msg));
}
});

room.state.phase = 'arranging';
broadcastGameState(roomCode);

log(Game started in room ${roomCode}, 'game');

setTimeout(() => {
processAIPlayers(roomCode);
}, 1500);
}

function handleSubmitPiles(roomCode: string, playerId: string, piles: [Card[], Card[], Card[]]) {
const room = rooms.get(roomCode);
if (!room) {
log(Submit piles failed: room ${roomCode} not found, 'game');
return;
}

const player = room.state.players.find(p => p.id === playerId);
if (!player) {
log(Submit piles failed: player ${playerId} not found in room ${roomCode}, 'game');
return;
}

log(${player.name} attempting to submit piles in room ${roomCode}, 'game');

const ws = room.clients.get(playerId);

if (piles.length !== 3 || piles.some(p => p.length !== 3)) {
log(Submit piles validation failed: invalid pile structure, 'game');
if (ws) sendError(ws, 'Each pile must have exactly 3 cards');
return;
}

const allCardIds = piles.flat().map(c => c.id);
const uniqueIds = new Set(allCardIds);
if (uniqueIds.size !== 9) {
log(Submit piles validation failed: duplicate cards, 'game');
if (ws) sendError(ws, 'All 9 cards must be unique');
return;
}

const playerHandIds = new Set(player.hand.map(c => c.id));
const invalidCards = allCardIds.filter(id => !playerHandIds.has(id));
if (invalidCards.length > 0) {
log(Submit piles validation failed: invalid cards ${invalidCards.join(', ')}, 'game');
if (ws) sendError(ws, 'Invalid cards submitted');
return;
}

const formattedPiles: [Pile, Pile, Pile] = [
{ cards: piles[0], result: evaluateHand(piles[0]) },
{ cards: piles[1], result: evaluateHand(piles[1]) },
{ cards: piles[2], result: evaluateHand(piles[2]) }
];

player.piles = formattedPiles;

log(${player.name} successfully submitted piles in room ${roomCode}, 'game');
log(Player piles: ${JSON.stringify(formattedPiles.map(p => p.cards.map(c => c.id)))}, 'game');

broadcastGameState(roomCode);

const playersWithPiles = room.state.players.filter(p => p.piles !== null);
const allSubmitted = room.state.players.every(p => p.piles !== null);

log(Submit status: ${playersWithPiles.length}/${room.state.players.length} players submitted, 'game');
log(Players with piles: ${playersWithPiles.map(p => p.name).join(', ')}, 'game');
log(All submitted check: ${allSubmitted}, 'game');

if (allSubmitted) {
log(All players submitted! Calculating results in 500ms..., 'game');
setTimeout(() => {
calculateResults(roomCode);
}, 500);
}
}

async function calculateResults(roomCode: string) {
const room = rooms.get(roomCode);
if (!room) {
log(Cannot calculate results: room ${roomCode} not found, 'game');
return;
}

log(Calculating results for room ${roomCode}, 'game');
const results = calculateRoundResults(room.state.players, room.state.betAmount);
log(Results calculated: ${results.length} players, 'game');

results.forEach(result => {
const player = room.state.players.find(p => p.id === result.playerId);
if (player) {
player.score = result.roundScore;
player.totalScore += result.roundScore;
}
});

room.state.roundResults = results;
room.state.phase = 'results';

broadcastGameState(roomCode);
broadcastToRoom(roomCode, { type: 'round_results', results });

log(Results calculated for room ${roomCode}, 'game');

try {
if (room.gameDbId) {
const roundResultsForDb: RoundResultEntry[] = results.map(r => ({
playerId: r.play