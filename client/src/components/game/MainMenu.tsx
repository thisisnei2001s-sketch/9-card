import React, { useState, useEffect } from 'react';
import { useCardGame } from '@/lib/stores/useCardGame';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { Slider } from '@/components/ui/slider';

interface MainMenuProps {
  onEnterLobby: () => void;
}

export function MainMenu({ onEnterLobby }: MainMenuProps) {
  const { 
    connect, 
    connected, 
    playerName, 
    setPlayerName, 
    roomCode, 
    setRoomCode,
    createRoom,
    joinRoom,
    error,
    clearError,
    gameState
  } = useCardGame();

  const [mode, setMode] = useState<'menu' | 'create' | 'join'>('menu');
  const [maxPlayers, setMaxPlayers] = useState(4);
  const [betAmount, setBetAmount] = useState(10);

  useEffect(() => {
    connect();
  }, []);

  useEffect(() => {
    if (gameState) {
      onEnterLobby();
    }
  }, [gameState, onEnterLobby]);

  const handleCreate = () => {
    if (!playerName.trim()) return;
    createRoom(maxPlayers, betAmount);
  };

  const handleJoin = () => {
    if (!playerName.trim() || !roomCode.trim()) return;
    joinRoom();
  };

  if (!connected) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-green-800 to-green-900 flex items-center justify-center">
        <Card className="w-full max-w-md">
          <CardContent className="pt-6 text-center">
            <div className="animate-spin w-10 h-10 border-4 border-blue-500 border-t-transparent rounded-full mx-auto mb-4" />
            <p className="text-gray-600">Connecting to game server...</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-green-800 to-green-900 flex items-center justify-center p-4">
      <Card className="w-full max-w-md">
        <CardHeader className="text-center">
          <div className="flex justify-center mb-4">
            <div className="flex gap-1">
              <div className="w-12 h-16 bg-white rounded-lg border-2 border-gray-300 flex items-center justify-center text-2xl">
                ♠
              </div>
              <div className="w-12 h-16 bg-white rounded-lg border-2 border-gray-300 flex items-center justify-center text-2xl text-red-600">
                ♥
              </div>
              <div className="w-12 h-16 bg-white rounded-lg border-2 border-gray-300 flex items-center justify-center text-2xl text-red-600">
                ♦
              </div>
              <div className="w-12 h-16 bg-white rounded-lg border-2 border-gray-300 flex items-center justify-center text-2xl">
                ♣
              </div>
            </div>
          </div>
          <CardTitle className="text-3xl font-bold">Nine Card Showdown</CardTitle>
          <p className="text-gray-500 text-sm mt-2">
            Arrange 9 cards into 3 piles and compete!
          </p>
        </CardHeader>

        <CardContent className="space-y-4">
          {error && (
            <div className="bg-red-100 border border-red-300 text-red-700 px-4 py-2 rounded-lg flex justify-between items-center">
              <span>{error}</span>
              <button onClick={clearError} className="text-red-500 hover:text-red-700">
                &times;
              </button>
            </div>
          )}

          {mode === 'menu' && (
            <>
              <div>
                <Label htmlFor="playerName">Your Name</Label>
                <Input
                  id="playerName"
                  value={playerName}
                  onChange={(e) => setPlayerName(e.target.value)}
                  placeholder="Enter your name"
                  className="mt-1"
                  maxLength={20}
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <Button 
                  onClick={() => setMode('create')}
                  disabled={!playerName.trim()}
                  className="w-full bg-green-600 hover:bg-green-700"
                >
                  Create Game
                </Button>
                <Button 
                  onClick={() => setMode('join')}
                  disabled={!playerName.trim()}
                  variant="outline"
                  className="w-full"
                >
                  Join Game
                </Button>
              </div>

              <div className="mt-6 pt-4 border-t">
                <h3 className="font-semibold mb-2">How to Play</h3>
                <ul className="text-sm text-gray-600 space-y-1">
                  <li>• Each player gets 9 cards</li>
                  <li>• Arrange into 3 piles of 3 cards each</li>
                  <li>• First pile must be weakest, last pile strongest</li>
                  <li>• Hand ranks: High Card {'<'} Straight {'<'} Straight Flush {'<'} Three of a Kind</li>
                  <li>• Compare piles with opponents to score points</li>
                </ul>
              </div>
            </>
          )}

          {mode === 'create' && (
            <>
              <div className="flex items-center gap-2 mb-4">
                <Button variant="ghost" size="sm" onClick={() => setMode('menu')}>
                  ← Back
                </Button>
                <h3 className="font-semibold">Create New Game</h3>
              </div>

              <div>
                <Label>Number of Players: {maxPlayers}</Label>
                <Slider
                  value={[maxPlayers]}
                  onValueChange={(v) => setMaxPlayers(v[0])}
                  min={2}
                  max={5}
                  step={1}
                  className="mt-2"
                />
                <div className="flex justify-between text-xs text-gray-500 mt-1">
                  <span>2</span>
                  <span>3</span>
                  <span>4</span>
                  <span>5</span>
                </div>
              </div>

              <div>
                <Label>Bet Amount: ${betAmount}</Label>
                <Slider
                  value={[betAmount]}
                  onValueChange={(v) => setBetAmount(v[0])}
                  min={1}
                  max={100}
                  step={1}
                  className="mt-2"
                />
                <div className="flex justify-between text-xs text-gray-500 mt-1">
                  <span>$1</span>
                  <span>$25</span>
                  <span>$50</span>
                  <span>$75</span>
                  <span>$100</span>
                </div>
              </div>

              <Button 
                onClick={handleCreate}
                className="w-full bg-green-600 hover:bg-green-700"
              >
                Create Room
              </Button>
            </>
          )}

          {mode === 'join' && (
            <>
              <div className="flex items-center gap-2 mb-4">
                <Button variant="ghost" size="sm" onClick={() => setMode('menu')}>
                  ← Back
                </Button>
                <h3 className="font-semibold">Join Game</h3>
              </div>

              <div>
                <Label htmlFor="roomCode">Room Code</Label>
                <Input
                  id="roomCode"
                  value={roomCode}
                  onChange={(e) => setRoomCode(e.target.value)}
                  placeholder="Enter 6-character code"
                  className="mt-1 text-center text-2xl tracking-widest font-mono uppercase"
                  maxLength={6}
                />
              </div>

              <Button 
                onClick={handleJoin}
                disabled={roomCode.length !== 6}
                className="w-full bg-blue-600 hover:bg-blue-700"
              >
                Join Room
              </Button>

              <p className="text-center text-sm text-gray-500">
                Ask the host for the room code
              </p>
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
