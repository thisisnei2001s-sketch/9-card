import { WebSocket, WebSocketServer } from 'ws';
import { Server } from 'http';
import type { 
  GameState, Player, Card, ClientMessage, ServerMessage, ChatMessage, Pile, RoundResult 
} from '@shared/gameTypes';
import { 
  createDeck, shuffleDeck, dealCards, evaluateHand, calculateRoundResults, generateRoomCode, validatePiles 
} from '@shared/gameLogic';
import { log } from './index';

interface GameRoom {
  state: GameState;
  clients: Map<string, WebSocket>;
  deck: Card[];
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
  
  log(`Room ${roomCode} created by ${message.playerName}`, 'game');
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
  
  log(`${message.playerName} joined room ${message.roomCode}`, 'game');
}

function handleStartGame(roomCode: string, playerId: string | null) {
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
  
  log(`Game started in room ${roomCode}`, 'game');
}

function handleSubmitPiles(roomCode: string, playerId: string, piles: [Card[], Card[], Card[]]) {
  const room = rooms.get(roomCode);
  if (!room) return;

  const player = room.state.players.find(p => p.id === playerId);
  if (!player) return;

  const ws = room.clients.get(playerId);

  if (piles.length !== 3 || piles.some(p => p.length !== 3)) {
    if (ws) sendError(ws, 'Each pile must have exactly 3 cards');
    return;
  }

  const allCardIds = piles.flat().map(c => c.id);
  const uniqueIds = new Set(allCardIds);
  if (uniqueIds.size !== 9) {
    if (ws) sendError(ws, 'All 9 cards must be unique');
    return;
  }

  const playerHandIds = new Set(player.hand.map(c => c.id));
  const invalidCards = allCardIds.filter(id => !playerHandIds.has(id));
  if (invalidCards.length > 0) {
    if (ws) sendError(ws, 'Invalid cards submitted');
    return;
  }

  const formattedPiles: [Pile, Pile, Pile] = [
    { cards: piles[0], result: evaluateHand(piles[0]) },
    { cards: piles[1], result: evaluateHand(piles[1]) },
    { cards: piles[2], result: evaluateHand(piles[2]) }
  ];

  const validation = validatePiles(formattedPiles);
  if (!validation.valid) {
    if (ws) sendError(ws, validation.error || 'Invalid pile arrangement');
    return;
  }

  player.piles = formattedPiles;
  
  log(`${player.name} submitted piles in room ${roomCode}`, 'game');

  const allSubmitted = room.state.players.every(p => p.piles !== null);
  
  if (allSubmitted) {
    calculateResults(roomCode);
  } else {
    broadcastGameState(roomCode);
  }
}

function calculateResults(roomCode: string) {
  const room = rooms.get(roomCode);
  if (!room) return;

  const results = calculateRoundResults(room.state.players, room.state.betAmount);
  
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
  
  log(`Results calculated for room ${roomCode}`, 'game');
}

function handleReady(roomCode: string, playerId: string) {
  const room = rooms.get(roomCode);
  if (!room) return;

  const player = room.state.players.find(p => p.id === playerId);
  if (!player) return;

  player.isReady = true;
  
  log(`${player.name} is ready in room ${roomCode}`, 'game');

  const allReady = room.state.players.every(p => p.isReady);
  
  if (allReady) {
    startNewRound(roomCode);
  } else {
    broadcastGameState(roomCode);
  }
}

function startNewRound(roomCode: string) {
  const room = rooms.get(roomCode);
  if (!room) return;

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

  room.state.roundResults = [];

  room.state.players.forEach(p => {
    const ws = room.clients.get(p.id);
    if (ws && ws.readyState === WebSocket.OPEN) {
      const msg: ServerMessage = { type: 'hand_dealt', hand: p.hand };
      ws.send(JSON.stringify(msg));
    }
  });

  room.state.phase = 'arranging';
  broadcastGameState(roomCode);
  
  log(`New round started in room ${roomCode}`, 'game');
}

function handleChat(roomCode: string, playerId: string, messageText: string) {
  const room = rooms.get(roomCode);
  if (!room) return;

  const player = room.state.players.find(p => p.id === playerId);
  if (!player) return;

  const chatMessage: ChatMessage = {
    id: generatePlayerId(),
    playerId,
    playerName: player.name,
    message: messageText,
    timestamp: Date.now()
  };

  broadcastToRoom(roomCode, { type: 'chat_message', message: chatMessage });
  
  log(`Chat in room ${roomCode}: ${player.name}: ${messageText}`, 'game');
}

function handlePlayerDisconnect(roomCode: string, playerId: string) {
  const room = rooms.get(roomCode);
  if (!room) return;

  const player = room.state.players.find(p => p.id === playerId);
  if (player) {
    player.isConnected = false;
  }

  room.clients.delete(playerId);

  const connectedPlayers = room.state.players.filter(p => p.isConnected);
  
  if (connectedPlayers.length === 0) {
    rooms.delete(roomCode);
    log(`Room ${roomCode} deleted - no players left`, 'game');
    return;
  }

  if (player?.isHost && connectedPlayers.length > 0) {
    connectedPlayers[0].isHost = true;
  }

  broadcastGameState(roomCode);
  broadcastToRoom(roomCode, { type: 'player_left', playerId });
  
  log(`Player ${playerId} disconnected from room ${roomCode}`, 'game');
}

function broadcastGameState(roomCode: string) {
  const room = rooms.get(roomCode);
  if (!room) return;

  const stateToSend = { ...room.state };
  
  if (room.state.phase === 'arranging') {
    stateToSend.players = room.state.players.map(p => ({
      ...p,
      hand: [],
      piles: p.piles ? [
        { cards: [], result: undefined },
        { cards: [], result: undefined },
        { cards: [], result: undefined }
      ] as [Pile, Pile, Pile] : null
    }));
  }

  const msg: ServerMessage = { type: 'game_state', state: stateToSend };
  
  room.clients.forEach((ws) => {
    if (ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(msg));
    }
  });
}

function broadcastToRoom(roomCode: string, message: ServerMessage) {
  const room = rooms.get(roomCode);
  if (!room) return;

  const msgStr = JSON.stringify(message);
  room.clients.forEach((ws) => {
    if (ws.readyState === WebSocket.OPEN) {
      ws.send(msgStr);
    }
  });
}

function sendError(ws: WebSocket, message: string) {
  const msg: ServerMessage = { type: 'error', message };
  ws.send(JSON.stringify(msg));
}

function generatePlayerId(): string {
  return Math.random().toString(36).substring(2, 15);
}
