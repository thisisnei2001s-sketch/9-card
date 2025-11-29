import { create } from 'zustand';
import type { GameState, Card, ChatMessage, Player, RoundResult } from '@shared/gameTypes';

interface CardGameState {
  socket: WebSocket | null;
  connected: boolean;
  playerId: string | null;
  playerName: string;
  roomCode: string;
  gameState: GameState | null;
  myHand: Card[];
  chatMessages: ChatMessage[];
  error: string | null;
  roundResults: RoundResult[];

  setPlayerName: (name: string) => void;
  setRoomCode: (code: string) => void;
  connect: () => void;
  disconnect: () => void;
  createRoom: (maxPlayers: number, betAmount: number) => void;
  joinRoom: () => void;
  startGame: () => void;
  submitPiles: (piles: [Card[], Card[], Card[]]) => void;
  ready: () => void;
  sendChat: (message: string) => void;
  clearError: () => void;
  addAI: () => void;
  removeAI: (aiPlayerId: string) => void;
}

export const useCardGame = create<CardGameState>((set, get) => ({
  socket: null,
  connected: false,
  playerId: null,
  playerName: '',
  roomCode: '',
  gameState: null,
  myHand: [],
  chatMessages: [],
  error: null,
  roundResults: [],

  setPlayerName: (name) => set({ playerName: name }),
  setRoomCode: (code) => set({ roomCode: code.toUpperCase() }),

  connect: () => {
    const { socket } = get();
    if (socket) return;

    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsUrl = `${protocol}//${window.location.host}/ws`;
    
    console.log('Connecting to WebSocket:', wsUrl);
    const ws = new WebSocket(wsUrl);

    ws.onopen = () => {
      console.log('WebSocket connected');
      set({ socket: ws, connected: true, error: null });
    };

    ws.onmessage = (event) => {
      try {
        const message = JSON.parse(event.data);
        console.log('Received message:', message.type, message);

        switch (message.type) {
          case 'room_created':
            set({ roomCode: message.roomCode });
            break;

          case 'game_state':
            set({ gameState: message.state });
            break;

          case 'player_joined':
            break;

          case 'player_left':
            break;

          case 'hand_dealt':
            set({ myHand: message.hand });
            break;

          case 'round_results':
            set({ roundResults: message.results });
            break;

          case 'chat_message':
            set((state) => ({
              chatMessages: [...state.chatMessages, message.message]
            }));
            break;

          case 'error':
            set({ error: message.message });
            break;
        }
      } catch (error) {
        console.error('Error parsing message:', error);
      }
    };

    ws.onclose = () => {
      console.log('WebSocket disconnected');
      set({ socket: null, connected: false });
    };

    ws.onerror = (error) => {
      console.error('WebSocket error:', error);
      set({ error: 'Connection error' });
    };

    set({ socket: ws });
  },

  disconnect: () => {
    const { socket } = get();
    if (socket) {
      socket.close();
      set({ 
        socket: null, 
        connected: false, 
        gameState: null, 
        myHand: [], 
        chatMessages: [],
        roomCode: '',
        roundResults: []
      });
    }
  },

  createRoom: (maxPlayers, betAmount) => {
    const { socket, playerName } = get();
    if (!socket || !playerName) return;

    socket.send(JSON.stringify({
      type: 'create',
      playerName,
      maxPlayers,
      betAmount
    }));
  },

  joinRoom: () => {
    const { socket, playerName, roomCode } = get();
    if (!socket || !playerName || !roomCode) return;

    socket.send(JSON.stringify({
      type: 'join',
      playerName,
      roomCode
    }));
  },

  startGame: () => {
    const { socket } = get();
    if (!socket) return;

    socket.send(JSON.stringify({ type: 'start_game' }));
  },

  submitPiles: (piles) => {
    const { socket } = get();
    if (!socket) return;

    socket.send(JSON.stringify({ type: 'submit_piles', piles }));
  },

  ready: () => {
    const { socket } = get();
    if (!socket) return;

    socket.send(JSON.stringify({ type: 'ready' }));
  },

  sendChat: (message) => {
    const { socket } = get();
    if (!socket) return;

    socket.send(JSON.stringify({ type: 'chat', message }));
  },

  clearError: () => set({ error: null }),

  addAI: () => {
    const { socket } = get();
    if (!socket) return;

    socket.send(JSON.stringify({ type: 'add_ai' }));
  },

  removeAI: (aiPlayerId) => {
    const { socket } = get();
    if (!socket) return;

    socket.send(JSON.stringify({ type: 'remove_ai', aiPlayerId }));
  },

  kickPlayer: (targetPlayerId) => {
    const { socket } = get();
    if (!socket) return;

    socket.send(JSON.stringify({ type: 'kick_player', targetPlayerId }));
  }
}));
