import React, { useState, useEffect } from 'react';
import { useCardGame } from '@/lib/stores/useCardGame';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

interface LobbyProps {
  onBack: () => void;
}

export function Lobby({ onBack }: LobbyProps) {
  const { 
    gameState, 
    playerName, 
    roomCode,
    startGame,
    error,
    clearError,
    addAI,
    removeAI,
    kickPlayer
  } = useCardGame();

  if (!gameState) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-green-800 to-green-900 flex items-center justify-center">
        <Card className="w-full max-w-md">
          <CardContent className="pt-6">
            <p className="text-center text-gray-600">Connecting to room...</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  const isHost = gameState.players.find(p => p.name === playerName)?.isHost;
  const canStart = isHost && gameState.players.length >= 2;

  return (
    <div className="min-h-screen bg-gradient-to-br from-green-800 to-green-900 p-4 flex items-center justify-center">
      <Card className="w-full max-w-lg">
        <CardHeader className="text-center">
          <CardTitle className="text-2xl">Game Lobby</CardTitle>
          <div className="mt-2">
            <span className="text-sm text-gray-500">Room Code:</span>
            <span className="ml-2 text-2xl font-mono font-bold text-blue-600 tracking-widest">
              {roomCode}
            </span>
          </div>
          <p className="text-sm text-gray-500 mt-1">
            Share this code with friends on the same network to join!
          </p>
        </CardHeader>

        <CardContent className="space-y-6">
          <div className="bg-gray-100 rounded-lg p-4">
            <div className="flex justify-between items-center mb-3">
              <h3 className="font-semibold">Players ({gameState.players.length}/{gameState.maxPlayers})</h3>
              <span className="text-sm text-gray-500">
                Bet: ${gameState.betAmount} per pile
              </span>
            </div>
            
            <div className="space-y-2">
              {gameState.players.map((player, index) => (
                <div 
                  key={player.id} 
                  className={`flex items-center justify-between p-3 rounded-lg ${
                    player.name === playerName ? 'bg-blue-100 border-2 border-blue-300' : 'bg-white'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <div className={`w-10 h-10 rounded-full flex items-center justify-center text-white font-bold ${
                      ['bg-red-500', 'bg-blue-500', 'bg-green-500', 'bg-yellow-500', 'bg-purple-500'][index]
                    }`}>
                      {player.name.charAt(0).toUpperCase()}
                    </div>
                    <span className="font-medium">{player.name}</span>
                    {player.name === playerName && (
                      <span className="text-xs text-blue-600">(You)</span>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    {player.isAI && (
                      <span className="px-2 py-1 bg-purple-100 text-purple-700 text-xs rounded-full">
                        AI
                      </span>
                    )}
                    {player.isHost && (
                      <span className="px-2 py-1 bg-yellow-100 text-yellow-700 text-xs rounded-full">
                        Host
                      </span>
                    )}
                    {player.isAI && isHost && (
                      <button
                        onClick={() => removeAI(player.id)}
                        className="w-6 h-6 flex items-center justify-center bg-red-100 text-red-600 rounded-full hover:bg-red-200 transition-colors text-xs font-bold"
                        title="Remove AI"
                      >
                        X
                      </button>
                    )}
                    {!player.isAI && !player.isHost && isHost && (
                      <button
                        onClick={() => kickPlayer(player.id)}
                        className="w-6 h-6 flex items-center justify-center bg-red-100 text-red-600 rounded-full hover:bg-red-200 transition-colors text-xs font-bold"
                        title="Kick Player"
                      >
                        ⚠
                      </button>
                    )}
                    <span className={`w-3 h-3 rounded-full ${
                      player.isConnected ? 'bg-green-500' : 'bg-gray-300'
                    }`} />
                  </div>
                </div>
              ))}
              
              {Array.from({ length: gameState.maxPlayers - gameState.players.length }).map((_, i) => (
                <div 
                  key={`empty-${i}`}
                  className="flex items-center justify-center p-3 rounded-lg bg-gray-50 border-2 border-dashed border-gray-200"
                >
                  <span className="text-gray-400">Waiting for player...</span>
                </div>
              ))}
            </div>
          </div>

          {error && (
            <div className="bg-red-100 border border-red-300 text-red-700 px-4 py-2 rounded-lg flex justify-between items-center">
              <span>{error}</span>
              <button onClick={clearError} className="text-red-500 hover:text-red-700">
                &times;
              </button>
            </div>
          )}

          {isHost && gameState.players.length < gameState.maxPlayers && (
            <Button 
              onClick={addAI}
              variant="outline"
              className="w-full border-purple-300 text-purple-700 hover:bg-purple-50"
            >
              + Add AI Opponent
            </Button>
          )}

          <div className="flex gap-3">
            <Button 
              variant="outline" 
              onClick={onBack}
              className="flex-1"
            >
              Leave Room
            </Button>
            
            {isHost && (
              <Button 
                onClick={startGame}
                disabled={!canStart}
                className="flex-1 bg-green-600 hover:bg-green-700"
              >
                {gameState.players.length < 2 
                  ? 'Need 2+ Players' 
                  : 'Start Game'}
              </Button>
            )}
          </div>

          {!isHost && (
            <p className="text-center text-sm text-gray-500">
              Waiting for the host to start the game...
            </p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
