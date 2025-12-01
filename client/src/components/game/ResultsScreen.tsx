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

        <div className="space-y-2">
          {roundResults.map((result, playerIndex) => {
            const isMe = result.playerName === playerName;
            return (
              <motion.div 
                key={result.playerId}
                initial={{ opacity: 0, y: 30 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5, delay: playerIndex * 0.1 }}
                className={`bg-white/95 backdrop-blur rounded p-2 shadow-sm ${isMe ? 'ring-2 ring-blue-400' : ''}`}
              >
                <div className="flex items-center gap-2 mb-2">
                  <div className={`w-6 h-6 rounded-full flex items-center justify-center text-white font-bold text-xs flex-shrink-0 ${
                    ['bg-red-500', 'bg-blue-500', 'bg-green-500', 'bg-yellow-500', 'bg-purple-500'][playerIndex % 5]
                  }`}>
                    {result.playerName.charAt(0).toUpperCase()}
                  </div>
                  <h3 className="font-bold text-sm text-gray-800">
                    {result.playerName}
                    {isMe && <span className="text-blue-600 text-xs ml-1">*</span>}
                  </h3>
                </div>
                <div className="flex gap-2 justify-between">
                  {result.piles.map((pile, pileIndex) => (
                    <div key={pileIndex} className="flex-1 flex flex-col items-center gap-1">
                      <div className="text-xs font-medium text-gray-600">
                        {['Front', 'Middle', 'Back'][pileIndex]}
                      </div>
                      <div className="flex gap-0.5 justify-center scale-90 origin-top">
                        {pile.cards.map(card => (
                          <CardComponent 
                            key={card.id} 
                            card={card} 
                            size="small"
                          />
                        ))}
                      </div>
                      {pile.result && (
                        <span className={`
                          text-xs font-medium px-1 py-0.5 rounded leading-tight text-center
                          ${pile.result.type === 'three_of_a_kind' ? 'bg-purple-100 text-purple-700' :
                            pile.result.type === 'straight_flush' ? 'bg-blue-100 text-blue-700' :
                            pile.result.type === 'straight' ? 'bg-green-100 text-green-700' :
                            pile.result.type === 'sian' ? 'bg-pink-100 text-pink-700' :
                            'bg-gray-100 text-gray-700'}
                        `}>
                          {getHandTypeName(pile.result.type)}
                        </span>
                      )}
                    </div>
                  ))}
                </div>
              </motion.div>
            );
          })}
        </div>
      </div>

      <Chat minimized />
    </div>
  );
}
