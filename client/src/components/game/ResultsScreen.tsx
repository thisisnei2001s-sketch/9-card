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
    <div className="min-h-screen bg-gradient-to-br from-green-800 to-green-900 p-2 overflow-y-auto">
      <div className="w-full">
        <div className="bg-white/90 backdrop-blur rounded-lg p-3 mb-3 text-center">
          <h1 className="text-xl font-bold text-gray-800">Round {gameState.currentRound} Results</h1>
          <p className="text-xs text-gray-600">
            Bet: ${gameState.betAmount} per pile
          </p>
        </div>

        <div className="flex flex-col items-center gap-2 mb-3">
          <div className="text-white text-center">
            <p className="text-sm">{readyCount}/{gameState.players.length} players ready</p>
            <p className="text-xs text-white/70">Game will restart when everyone is ready</p>
          </div>
          
          <Button 
            onClick={ready}
            disabled={currentPlayer?.isReady}
            className={`
              px-6 py-2 text-sm w-full max-w-xs
              ${currentPlayer?.isReady 
                ? 'bg-gray-400 cursor-not-allowed' 
                : 'bg-green-600 hover:bg-green-700'}
            `}
          >
            {currentPlayer?.isReady ? 'Waiting...' : 'Ready for Next Round'}
          </Button>
        </div>

        <div className="grid gap-2 mb-3">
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
                  bg-white/95 backdrop-blur rounded-lg p-2 shadow-lg
                  ${isMe ? 'ring-2 ring-blue-400' : ''}
                `}
              >
                <div className="flex justify-between items-start mb-2 gap-1">
                  <div className="flex items-center gap-2">
                    <div className={`w-10 h-10 rounded-full flex items-center justify-center text-white font-bold text-lg ${
                      ['bg-red-500', 'bg-blue-500', 'bg-green-500', 'bg-yellow-500', 'bg-purple-500'][index % 5]
                    }`}>
                      {result.playerName.charAt(0).toUpperCase()}
                    </div>
                    <div>
                      <h3 className="font-bold text-sm text-gray-800">
                        {result.playerName}
                        {isMe && <span className="text-blue-600 text-xs ml-1">(You)</span>}
                      </h3>
                      {result.isDerby && (
                        <span className="px-1 py-0 bg-yellow-100 text-yellow-700 text-xs rounded-full font-semibold">
                          DERBY! 5x
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className={`text-lg font-bold ${scoreColor}`}>
                      {result.roundScore > 0 ? '+' : ''}{result.roundScore}
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-1 mb-2">
                  {result.piles.map((pile, pileIndex) => (
                    <div key={pileIndex} className="bg-gray-50 rounded p-2">
                      <div className="text-center mb-1">
                        <span className="text-xs font-medium text-gray-600">
                          {['Front', 'Middle', 'Back'][pileIndex]}
                        </span>
                        {pile.result && (
                          <span className={`
                            ml-1 px-1 py-0 rounded text-xs font-medium
                            ${pile.result.type === 'three_of_a_kind' ? 'bg-purple-100 text-purple-700' :
                              pile.result.type === 'straight_flush' ? 'bg-blue-100 text-blue-700' :
                              pile.result.type === 'straight' ? 'bg-green-100 text-green-700' :
                              'bg-gray-100 text-gray-700'}
                          `}>
                            {getHandTypeName(pile.result.type)}
                          </span>
                        )}
                      </div>
                      <div className="flex gap-0.5 justify-center">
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
                  <div className="border-t pt-2">
                    <h4 className="text-xs font-semibold text-gray-600 mb-1">vs:</h4>
                    <div className="grid grid-cols-1 gap-1">
                      {result.breakdown.map(b => (
                        <div 
                          key={b.opponentId}
                          className="bg-gray-100 rounded p-1 text-xs"
                        >
                          <div className="flex justify-between items-center mb-0.5">
                            <span className="font-medium text-xs">{b.opponentName}</span>
                            <span className={`font-bold text-xs ${
                              b.totalVsOpponent > 0 ? 'text-green-600' : 
                              b.totalVsOpponent < 0 ? 'text-red-600' : 'text-gray-600'
                            }`}>
                              {b.totalVsOpponent > 0 ? '+' : ''}{b.totalVsOpponent}
                            </span>
                          </div>
                          <div className="flex gap-0.5">
                            {b.pileResults.map((r, i) => (
                              <span 
                                key={i}
                                className={`
                                  w-5 h-5 flex items-center justify-center rounded text-xs font-bold
                                  ${r > 0 ? 'bg-green-200 text-green-700' : 
                                    r < 0 ? 'bg-red-200 text-red-700' : 
                                    'bg-gray-200 text-gray-600'}
                                `}
                              >
                                {r > 0 ? 'W' : r < 0 ? 'L' : 'T'}
                              </span>
                            ))}
                            {b.isBreak && (
                              <span className="px-1 bg-yellow-200 text-yellow-700 rounded text-xs font-bold">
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
          className="bg-white/95 backdrop-blur rounded-lg p-2 shadow-lg mb-3"
        >
          <h3 className="font-bold text-sm text-gray-800 mb-2 text-center">Total Scores</h3>
          <div className="grid grid-cols-2 gap-2">
            {gameState.players.map((player, index) => (
              <motion.div 
                key={player.id}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.3, delay: 0.6 + index * 0.1 }}
                className={`
                  p-2 rounded-lg text-center relative
                  ${player.name === playerName ? 'bg-blue-100 border border-blue-300' : 'bg-gray-100'}
                `}
              >
                <div className="relative inline-block">
                  <div className={`w-8 h-8 mx-auto mb-1 rounded-full flex items-center justify-center text-white font-bold text-sm ${
                    ['bg-red-500', 'bg-blue-500', 'bg-green-500', 'bg-yellow-500', 'bg-purple-500'][index % 5]
                  }`}>
                    {player.name.charAt(0).toUpperCase()}
                  </div>
                  <span className={`absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full border border-white ${
                    player.isConnected ? 'bg-green-500' : 'bg-gray-400'
                  }`} />
                </div>
                <div className="font-medium text-xs truncate">{player.name}</div>
                <div className={`text-lg font-bold ${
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
