import React, { useEffect, useRef } from 'react';
import { motion } from 'framer-motion';
import { useCardGame } from '@/lib/stores/useCardGame';
import { useAudio } from '@/lib/stores/useAudio';
import { Card as CardComponent } from './Card';
import { Chat } from './Chat';
import { Button } from '@/components/ui/button';
import { getHandTypeName } from '@shared/gameLogic';
import type { RoundResult, Pile } from '@shared/gameTypes';

export function ResultsScreen() {
  const { gameState, roundResults, playerName, ready } = useCardGame();
  const { playWin, playLose } = useAudio();
  const hasPlayedSound = useRef(false);
  
  const currentPlayer = gameState?.players.find(p => p.name === playerName);
  const myResult = roundResults.find(r => r.playerName === playerName);
  const readyCount = gameState?.players.filter(p => p.isReady).length || 0;
  const currentRound = gameState?.currentRound;

  useEffect(() => {
    if (myResult && !hasPlayedSound.current) {
      hasPlayedSound.current = true;
      if (myResult.roundScore > 0) {
        playWin();
      } else if (myResult.roundScore < 0) {
        playLose();
      }
    }
  }, [myResult, playWin, playLose]);

  useEffect(() => {
    hasPlayedSound.current = false;
  }, [currentRound]);
  
  if (!gameState) return null;

  return (
    <div className="min-h-screen bg-gradient-to-br from-green-800 to-green-900 p-4 overflow-y-auto">
      <div className="max-w-7xl mx-auto">
        <div className="bg-white/90 backdrop-blur rounded-xl p-4 mb-6 text-center">
          <h1 className="text-2xl font-bold text-gray-800">Round {gameState.currentRound} Results</h1>
          <p className="text-gray-600">
            Bet: ${gameState.betAmount} per pile
          </p>
        </div>

        <div className="flex flex-col items-center gap-3 mb-6">
          <div className="text-white text-center">
            <p>{readyCount}/{gameState.players.length} players ready</p>
            <p className="text-sm text-white/70">Game will restart when everyone is ready</p>
          </div>
          
          <Button 
            onClick={ready}
            disabled={currentPlayer?.isReady}
            className={`
              px-8 py-3 text-lg
              ${currentPlayer?.isReady 
                ? 'bg-gray-400 cursor-not-allowed' 
                : 'bg-green-600 hover:bg-green-700'}
            `}
          >
            {currentPlayer?.isReady ? 'Waiting for Others...' : 'Ready for Next Round'}
          </Button>
        </div>

        <div className="grid gap-6 mb-6">
          {roundResults.map((result, index) => {
            const isMe = result.playerName === playerName;
            const scoreColor = result.roundScore > 0 ? 'text-green-600' : 
                              result.roundScore < 0 ? 'text-red-600' : 'text-gray-600';
            
            return (
              <motion.div 
                key={result.playerId}
                initial={{ opacity: 0, y: 30 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5, delay: index * 0.15 }}
                className={`
                  bg-white/95 backdrop-blur rounded-xl p-4 shadow-lg
                  ${isMe ? 'ring-4 ring-blue-400' : ''}
                `}
              >
                <div className="flex flex-wrap justify-between items-center mb-4 gap-2">
                  <div className="flex items-center gap-3">
                    <div className={`w-12 h-12 rounded-full flex items-center justify-center text-white font-bold text-xl ${
                      ['bg-red-500', 'bg-blue-500', 'bg-green-500', 'bg-yellow-500', 'bg-purple-500'][index % 5]
                    }`}>
                      {result.playerName.charAt(0).toUpperCase()}
                    </div>
                    <div>
                      <h3 className="font-bold text-lg text-gray-800">
                        {result.playerName}
                        {isMe && <span className="text-blue-600 text-sm ml-2">(You)</span>}
                      </h3>
                      {result.isDerby && (
                        <span className="px-2 py-0.5 bg-yellow-100 text-yellow-700 text-xs rounded-full font-semibold">
                          DERBY! (5x Bonus)
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className={`text-2xl font-bold ${scoreColor}`}>
                      {result.roundScore > 0 ? '+' : ''}{result.roundScore}
                    </div>
                    <div className="text-sm text-gray-500">Round Score</div>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-4">
                  {result.piles.map((pile, pileIndex) => (
                    <div key={pileIndex} className="bg-gray-50 rounded-lg p-3">
                      <div className="text-center mb-2">
                        <span className="text-sm font-medium text-gray-600">
                          {['Front (Smallest)', 'Middle', 'Back (Largest)'][pileIndex]}
                        </span>
                        {pile.result && (
                          <span className={`
                            ml-2 px-2 py-0.5 rounded-full text-xs font-medium
                            ${pile.result.type === 'three_of_a_kind' ? 'bg-purple-100 text-purple-700' :
                              pile.result.type === 'straight_flush' ? 'bg-blue-100 text-blue-700' :
                              pile.result.type === 'straight' ? 'bg-green-100 text-green-700' :
                              'bg-gray-100 text-gray-700'}
                          `}>
                            {getHandTypeName(pile.result.type)}
                          </span>
                        )}
                      </div>
                      <div className="flex gap-1 justify-center">
                        {pile.cards.map(card => (
                          <CardComponent 
                            key={card.id} 
                            card={card} 
                            size="small"
                          />
                        ))}
                      </div>
                    </div>
                  ))}
                </div>

                {result.breakdown.length > 0 && (
                  <div className="border-t pt-3">
                    <h4 className="text-sm font-semibold text-gray-600 mb-2">vs Opponents:</h4>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                      {result.breakdown.map(b => (
                        <div 
                          key={b.opponentId}
                          className="bg-gray-100 rounded-lg p-2 text-sm"
                        >
                          <div className="flex justify-between items-center mb-1">
                            <span className="font-medium">{b.opponentName}</span>
                            <span className={`font-bold ${
                              b.totalVsOpponent > 0 ? 'text-green-600' : 
                              b.totalVsOpponent < 0 ? 'text-red-600' : 'text-gray-600'
                            }`}>
                              {b.totalVsOpponent > 0 ? '+' : ''}{b.totalVsOpponent}
                            </span>
                          </div>
                          <div className="flex gap-1">
                            {b.pileResults.map((r, i) => (
                              <span 
                                key={i}
                                className={`
                                  w-6 h-6 flex items-center justify-center rounded text-xs font-bold
                                  ${r > 0 ? 'bg-green-200 text-green-700' : 
                                    r < 0 ? 'bg-red-200 text-red-700' : 
                                    'bg-gray-200 text-gray-600'}
                                `}
                              >
                                {r > 0 ? 'W' : r < 0 ? 'L' : 'T'}
                              </span>
                            ))}
                            {b.isBreak && (
                              <span className="px-2 py-0.5 bg-yellow-200 text-yellow-700 rounded text-xs font-bold ml-1">
                                2x
                              </span>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </motion.div>
            );
          })}
        </div>

        <motion.div 
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.4, delay: 0.5 }}
          className="bg-white/95 backdrop-blur rounded-xl p-4 shadow-lg mb-6"
        >
          <h3 className="font-bold text-lg text-gray-800 mb-3 text-center">Total Scores</h3>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3">
            {gameState.players.map((player, index) => (
              <motion.div 
                key={player.id}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.3, delay: 0.6 + index * 0.1 }}
                className={`
                  p-3 rounded-lg text-center relative
                  ${player.name === playerName ? 'bg-blue-100 border-2 border-blue-300' : 'bg-gray-100'}
                `}
              >
                <div className="relative inline-block">
                  <div className={`w-10 h-10 mx-auto mb-2 rounded-full flex items-center justify-center text-white font-bold ${
                    ['bg-red-500', 'bg-blue-500', 'bg-green-500', 'bg-yellow-500', 'bg-purple-500'][index % 5]
                  }`}>
                    {player.name.charAt(0).toUpperCase()}
                  </div>
                  <span className={`absolute -top-1 -right-1 w-3 h-3 rounded-full border-2 border-white ${
                    player.isConnected ? 'bg-green-500' : 'bg-gray-400'
                  }`} />
                </div>
                <div className="font-medium text-sm">{player.name}</div>
                <div className={`text-xl font-bold ${
                  player.totalScore > 0 ? 'text-green-600' : 
                  player.totalScore < 0 ? 'text-red-600' : 'text-gray-600'
                }`}>
                  {player.totalScore > 0 ? '+' : ''}{player.totalScore}
                </div>
                {player.isReady && (
                  <span className="text-xs text-green-600">Ready</span>
                )}
              </motion.div>
            ))}
          </div>
        </motion.div>
      </div>

      <Chat minimized />
    </div>
  );
}
