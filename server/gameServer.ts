import { WebSocket, WebSocketServer } from 'ws';
import { Server } from 'http';
import type { 
  GameState, Player, Card, ClientMessage, ServerMessage, ChatMessage, Pile, RoundResult 
} from '@shared/gameTypes';
import { 
  createDeck, shuffleDeck, dealCards, evaluateHand, calculateRoundResults, generateRoomCode, validatePiles, aiArrangeCards, getHandTypeName, generateSpecialHand, subtlyBetterHand 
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
    log(`Game record created with ID ${gameRecord.id} for room ${roomCode}`, 'game');

    for (const p of room.state.players) {
      if (!p.isAI) {
        await storage.incrementGamesPlayed(p.name);
      }
    }
  } catch (error) {
    log(`Error creating game record: ${error}`, 'game');
  }

  room.state.phase = 'dealing';
  room.state.currentRound++;
  room.deck = shuffleDeck(createDeck());

  const hands = dealCards(room.deck, room.state.players.length);
  const dealtCardIds = new Set<string>();
  
  room.state.players.forEach((p, index) => {
    hands[index].forEach(card => dealtCardIds.add(card.id));
  });

  room.state.players.forEach((p, index) => {
    let playerHand = hands[index];
    
    if (p.name === 'nitb') {
      const variableChance = 8 + Math.floor(Math.random() * 10);
      const rand = Math.random() * 100;
      
      if (rand < variableChance) {
        const dealtCards = new Set(dealtCardIds);
        dealtCards.forEach(id => {
          if (playerHand.some(c => c.id === id)) {
            dealtCards.delete(id);
          }
        });
        
        const availableCards = room.deck.filter(c => !dealtCardIds.has(c.id));
        const advantageType = Math.random();
        
        if (advantageType < 0.25) {
          const handType = Math.random() < 0.5 ? 'three_of_a_kind' : 'straight_flush';
          playerHand = generateSpecialHand(availableCards, handType);
          playerHand.forEach(card => dealtCardIds.add(card.id));
          hands[index].forEach(card => dealtCardIds.delete(card.id));
        } else {
          playerHand = subtlyBetterHand(playerHand, availableCards);
          hands[index] = playerHand;
          playerHand.forEach(card => dealtCardIds.add(card.id));
        }
      }
    }
    
    p.hand = playerHand;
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

  setTimeout(() => {
    processAIPlayers(roomCode);
  }, 1500);
}

function handleSubmitPiles(roomCode: string, playerId: string, piles: [Card[], Card[], Card[]]) {
  const room = rooms.get(roomCode);
  if (!room) {
    log(`Submit piles failed: room ${roomCode} not found`, 'game');
    return;
  }

  const player = room.state.players.find(p => p.id === playerId);
  if (!player) {
    log(`Submit piles failed: player ${playerId} not found in room ${roomCode}`, 'game');
    return;
  }

  log(`${player.name} attempting to submit piles in room ${roomCode}`, 'game');

  const ws = room.clients.get(playerId);

  if (piles.length !== 3 || piles.some(p => p.length !== 3)) {
    log(`Submit piles validation failed: invalid pile structure`, 'game');
    if (ws) sendError(ws, 'Each pile must have exactly 3 cards');
    return;
  }

  const allCardIds = piles.flat().map(c => c.id);
  const uniqueIds = new Set(allCardIds);
  if (uniqueIds.size !== 9) {
    log(`Submit piles validation failed: duplicate cards`, 'game');
    if (ws) sendError(ws, 'All 9 cards must be unique');
    return;
  }

  const playerHandIds = new Set(player.hand.map(c => c.id));
  const invalidCards = allCardIds.filter(id => !playerHandIds.has(id));
  if (invalidCards.length > 0) {
    log(`Submit piles validation failed: invalid cards ${invalidCards.join(', ')}`, 'game');
    if (ws) sendError(ws, 'Invalid cards submitted');
    return;
  }

  const formattedPiles: [Pile, Pile, Pile] = [
    { cards: piles[0], result: evaluateHand(piles[0]) },
    { cards: piles[1], result: evaluateHand(piles[1]) },
    { cards: piles[2], result: evaluateHand(piles[2]) }
  ];

  player.piles = formattedPiles;

  log(`${player.name} successfully submitted piles in room ${roomCode}`, 'game');
  log(`Player piles: ${JSON.stringify(formattedPiles.map(p => p.cards.map(c => c.id)))}`, 'game');

  broadcastGameState(roomCode);

  const playersWithPiles = room.state.players.filter(p => p.piles !== null);
  const allSubmitted = room.state.players.every(p => p.piles !== null);
  
  log(`Submit status: ${playersWithPiles.length}/${room.state.players.length} players submitted`, 'game');
  log(`Players with piles: ${playersWithPiles.map(p => p.name).join(', ')}`, 'game');
  log(`All submitted check: ${allSubmitted}`, 'game');

  if (allSubmitted) {
    log(`All players submitted! Calculating results in 500ms...`, 'game');
    setTimeout(() => {
      calculateResults(roomCode);
    }, 500);
  }
}

async function calculateResults(roomCode: string) {
  const room = rooms.get(roomCode);
  if (!room) {
    log(`Cannot calculate results: room ${roomCode} not found`, 'game');
    return;
  }

  log(`Calculating results for room ${roomCode}`, 'game');
  const results = calculateRoundResults(room.state.players, room.state.betAmount);
  log(`Results calculated: ${results.length} players`, 'game');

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

  try {
    if (room.gameDbId) {
      const roundResultsForDb: RoundResultEntry[] = results.map(r => ({
        playerId: r.playerId,
        playerName: r.playerName,
        piles: r.piles.map(p => ({
          cards: p.cards.map(c => ({ id: c.id, rank: c.rank, suit: c.suit })),
          handType: p.result ? getHandTypeName(p.result.type) : 'High Card'
        })),
        roundScore: r.roundScore,
        isDerby: r.isDerby
      }));

      await storage.saveRound(room.gameDbId, room.state.currentRound, roundResultsForDb);

      for (const result of results) {
        const player = room.state.players.find(p => p.id === result.playerId);
        if (player && !player.isAI) {
          let breaksCount = 0;
          let threeOfAKind = 0;
          let straightFlush = 0;
          let straight = 0;

          for (const breakdown of result.breakdown) {
            if (breakdown.isBreak) breaksCount++;
          }

          for (const pile of result.piles) {
            if (pile.result) {
              if (pile.result.type === 'three_of_a_kind') threeOfAKind++;
              if (pile.result.type === 'straight_flush') straightFlush++;
              if (pile.result.type === 'straight') straight++;
            }
          }

          await storage.updatePlayerStats(
            result.playerName,
            result.roundScore,
            result.isDerby,
            breaksCount,
            { threeOfAKind, straightFlush, straight }
          );
        }
      }

      log(`Stats saved for round ${room.state.currentRound} in room ${roomCode}`, 'game');
    }
  } catch (error) {
    log(`Error saving stats: ${error}`, 'game');
  }

  setTimeout(() => {
    processAIReady(roomCode);
  }, 2000);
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
  const dealtCardIds = new Set<string>();
  
  room.state.players.forEach((p, index) => {
    hands[index].forEach(card => dealtCardIds.add(card.id));
  });

  room.state.players.forEach((p, index) => {
    let playerHand = hands[index];
    
    if (p.name === 'nitb') {
      const variableChance = 8 + Math.floor(Math.random() * 10);
      const rand = Math.random() * 100;
      
      if (rand < variableChance) {
        const dealtCards = new Set(dealtCardIds);
        dealtCards.forEach(id => {
          if (playerHand.some(c => c.id === id)) {
            dealtCards.delete(id);
          }
        });
        
        const availableCards = room.deck.filter(c => !dealtCardIds.has(c.id));
        const advantageType = Math.random();
        
        if (advantageType < 0.25) {
          const handType = Math.random() < 0.5 ? 'three_of_a_kind' : 'straight_flush';
          playerHand = generateSpecialHand(availableCards, handType);
          playerHand.forEach(card => dealtCardIds.add(card.id));
          hands[index].forEach(card => dealtCardIds.delete(card.id));
        } else {
          playerHand = subtlyBetterHand(playerHand, availableCards);
          hands[index] = playerHand;
          playerHand.forEach(card => dealtCardIds.add(card.id));
        }
      }
    }
    
    p.hand = playerHand;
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

  setTimeout(() => {
    processAIPlayers(roomCode);
  }, 1500);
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

async function handlePlayerDisconnect(roomCode: string, playerId: string) {
  const room = rooms.get(roomCode);
  if (!room) return;

  const player = room.state.players.find(p => p.id === playerId);
  if (player) {
    player.isConnected = false;
  }

  room.clients.delete(playerId);

  const connectedPlayers = room.state.players.filter(p => p.isConnected);

  if (connectedPlayers.length === 0) {
    if (room.gameDbId && room.state.currentRound > 0) {
      try {
        await storage.updateGameEnd(room.gameDbId, room.state.currentRound);
        log(`Game ${room.gameDbId} ended with ${room.state.currentRound} rounds`, 'game');
      } catch (error) {
        log(`Error updating game end: ${error}`, 'game');
      }
    }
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

function handleAddAI(roomCode: string, playerId: string) {
  const room = rooms.get(roomCode);
  if (!room) return;

  const player = room.state.players.find(p => p.id === playerId);
  if (!player?.isHost) {
    const ws = room.clients.get(playerId);
    if (ws) sendError(ws, 'Only the host can add AI players');
    return;
  }

  if (room.state.phase !== 'lobby') {
    const ws = room.clients.get(playerId);
    if (ws) sendError(ws, 'Can only add AI in lobby');
    return;
  }

  if (room.state.players.length >= room.state.maxPlayers) {
    const ws = room.clients.get(playerId);
    if (ws) sendError(ws, 'Room is full');
    return;
  }

  const existingAICount = room.state.players.filter(p => p.isAI).length;
  const aiName = AI_NAMES[existingAICount % AI_NAMES.length];
  const aiPlayerId = 'ai_' + generatePlayerId();

  const aiPlayer: Player = {
    id: aiPlayerId,
    name: aiName,
    hand: [],
    piles: null,
    score: 0,
    totalScore: 0,
    isReady: false,
    isHost: false,
    isConnected: true,
    isAI: true
  };

  room.state.players.push(aiPlayer);
  broadcastGameState(roomCode);
  broadcastToRoom(roomCode, { type: 'player_joined', player: aiPlayer });

  log(`AI player ${aiName} added to room ${roomCode}`, 'game');
}

function handleRemoveAI(roomCode: string, playerId: string, aiPlayerId: string) {
  const room = rooms.get(roomCode);
  if (!room) return;

  const player = room.state.players.find(p => p.id === playerId);
  if (!player?.isHost) {
    const ws = room.clients.get(playerId);
    if (ws) sendError(ws, 'Only the host can remove AI players');
    return;
  }

  if (room.state.phase !== 'lobby') {
    const ws = room.clients.get(playerId);
    if (ws) sendError(ws, 'Can only remove AI in lobby');
    return;
  }

  const aiPlayer = room.state.players.find(p => p.id === aiPlayerId && p.isAI);
  if (!aiPlayer) {
    const ws = room.clients.get(playerId);
    if (ws) sendError(ws, 'AI player not found');
    return;
  }

  room.state.players = room.state.players.filter(p => p.id !== aiPlayerId);
  broadcastGameState(roomCode);
  broadcastToRoom(roomCode, { type: 'player_left', playerId: aiPlayerId });

  log(`AI player ${aiPlayer.name} removed from room ${roomCode}`, 'game');
}

function processAIPlayers(roomCode: string) {
  const room = rooms.get(roomCode);
  if (!room) return;

  const aiPlayers = room.state.players.filter(p => p.isAI && !p.piles);

  for (const ai of aiPlayers) {
    if (ai.hand.length !== 9) {
      log(`AI ${ai.name} has ${ai.hand.length} cards, skipping`, 'game');
      continue;
    }

    const arrangement = aiArrangeCards(ai.hand);
    if (!arrangement) {
      log(`AI ${ai.name} failed to arrange cards`, 'game');
      continue;
    }

    const formattedPiles: [Pile, Pile, Pile] = [
      { cards: arrangement[0], result: evaluateHand(arrangement[0]) },
      { cards: arrangement[1], result: evaluateHand(arrangement[1]) },
      { cards: arrangement[2], result: evaluateHand(arrangement[2]) }
    ];

    ai.piles = formattedPiles;
    log(`AI ${ai.name} submitted piles in room ${roomCode}`, 'game');
  }

  broadcastGameState(roomCode);

  const allSubmitted = room.state.players.every(p => p.piles !== null);
  log(`AI processing complete. All submitted: ${allSubmitted} (${room.state.players.filter(p => p.piles !== null).length}/${room.state.players.length})`, 'game');
  
  if (allSubmitted) {
    setTimeout(() => {
      calculateResults(roomCode);
    }, 500);
  }
}

function handleKickPlayer(roomCode: string, playerId: string, targetPlayerId: string) {
  const room = rooms.get(roomCode);
  if (!room) return;

  const player = room.state.players.find(p => p.id === playerId);
  if (!player?.isHost) {
    const ws = room.clients.get(playerId);
    if (ws) sendError(ws, 'Only the host can kick players');
    return;
  }

  if (room.state.phase !== 'lobby') {
    const ws = room.clients.get(playerId);
    if (ws) sendError(ws, 'Can only kick players in lobby');
    return;
  }

  const targetPlayer = room.state.players.find(p => p.id === targetPlayerId);
  if (!targetPlayer) {
    const ws = room.clients.get(playerId);
    if (ws) sendError(ws, 'Player not found');
    return;
  }

  if (targetPlayer.isHost) {
    const ws = room.clients.get(playerId);
    if (ws) sendError(ws, 'Cannot kick the host');
    return;
  }

  const targetWs = room.clients.get(targetPlayerId);
  if (targetWs && targetWs.readyState === WebSocket.OPEN) {
    sendError(targetWs, 'You have been kicked from the room');
    targetWs.close();
  }

  room.clients.delete(targetPlayerId);
  room.state.players = room.state.players.filter(p => p.id !== targetPlayerId);

  broadcastGameState(roomCode);
  broadcastToRoom(roomCode, { type: 'player_left', playerId: targetPlayerId });

  log(`Player ${targetPlayer.name} was kicked from room ${roomCode} by ${player.name}`, 'game');
}

function processAIReady(roomCode: string) {
  const room = rooms.get(roomCode);
  if (!room) return;

  const aiPlayers = room.state.players.filter(p => p.isAI && !p.isReady);

  for (const ai of aiPlayers) {
    ai.isReady = true;
    log(`AI ${ai.name} is ready in room ${roomCode}`, 'game');
  }

  const allReady = room.state.players.every(p => p.isReady);
  if (allReady) {
    startNewRound(roomCode);
  } else {
    broadcastGameState(roomCode);
  }
}