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

        <div className="space-y-1 mb-2">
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
                  bg-white/95 backdrop-blur rounded p-1 shadow-sm
                  ${isMe ? 'ring-2 ring-blue-400' : ''}
                `}
              >
                <div className="flex items-center gap-1 mb-0.5">
                  <div className={`w-6 h-6 rounded-full flex items-center justify-center text-white font-bold text-xs flex-shrink-0 ${
                    ['bg-red-500', 'bg-blue-500', 'bg-green-500', 'bg-yellow-500', 'bg-purple-500'][index % 5]
                  }`}>
                    {result.playerName.charAt(0).toUpperCase()}
                  </div>
                  <h3 className="font-bold text-xs text-gray-800 truncate flex-1 min-w-0">
                    {result.playerName}
                    {isMe && <span className="text-blue-600 text-xs ml-0.5">*</span>}
                  </h3>
                  {result.isDerby && (
                    <span className="text-xs text-yellow-600 font-semibold flex-shrink-0">DERBY</span>
                  )}
                  <div className={`text-sm font-bold flex-shrink-0 ${scoreColor}`}>
                    {result.roundScore > 0 ? '+' : ''}{result.roundScore}
                  </div>
                </div>

                {/* Bet calculation breakdown - Horizontal layout */}
                <div className="mt-1 bg-gray-50 rounded p-1">
                  <div className="text-xs font-semibold text-gray-700 mb-1 text-center">การคำนวณเงินเดิมพัน</div>
                  <div className="flex gap-1 overflow-x-auto pb-0.5">
                    {result.breakdown.map((b) => {
                      const totalColor = b.totalVsOpponent > 0 ? 'text-green-600' : 
                                        b.totalVsOpponent < 0 ? 'text-red-600' : 'text-gray-600';
                      const wins = b.pileResults.filter(r => r === 1).length;
                      const losses = b.pileResults.filter(r => r === -1).length;
                      const ties = b.pileResults.filter(r => r === 0).length;
                      
                      return (
                        <div key={b.opponentId} className="flex-shrink-0 bg-white rounded px-2 py-1 min-w-[85px] text-center">
                          <div className="text-xs font-medium text-gray-700 truncate mb-0.5">{b.opponentName}</div>
                          <div className={`text-base font-bold ${totalColor} leading-tight`}>
                            {b.totalVsOpponent > 0 ? '+' : ''}{b.totalVsOpponent}
                          </div>
                          <div className="text-xs text-gray-500 mt-0.5">
                            <div>{wins}W {losses}L {ties}T</div>
                            {b.isBreak && <div className="text-yellow-600 font-semibold">เบรก x2</div>}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                  {result.isDerby && (
                    <div className="text-xs bg-yellow-50 rounded px-2 py-1 text-yellow-700 font-semibold text-center mt-1">
                      🏆 Derby Bonus: คูณ 2.5 เท่า!
                    </div>
                  )}
                </div>

                <div className="flex gap-1 justify-between">
                  {result.piles.map((pile, pileIndex) => {
                    // Find which opponent won this pile (if any)
                    let losToOpponent = null;
                    for (const breakdown of result.breakdown) {
                      if (breakdown.pileResults[pileIndex] === -1) {
                        const opponent = gameState.players.find(p => p.id === breakdown.opponentId);
                        if (opponent?.piles?.[pileIndex]) {
                          losToOpponent = {
                            name: breakdown.opponentName,
                            hand: opponent.piles[pileIndex].result
                          };
                          break; // Only show first opponent if multiple (shouldn't happen in 1v1)
                        }
                      }
                    }
                    
                    return (
                      <div key={pileIndex} className="flex-1 flex flex-col items-center gap-0.5">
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
                          <div className="w-full">
                            <span className={`
                              text-xs font-medium px-1 rounded leading-tight block text-center
                              ${pile.result.type === 'three_of_a_kind' ? 'bg-purple-100 text-purple-700' :
                                pile.result.type === 'straight_flush' ? 'bg-blue-100 text-blue-700' :
                                pile.result.type === 'straight' ? 'bg-green-100 text-green-700' :
                                pile.result.type === 'sian' ? 'bg-pink-100 text-pink-700' :
                                'bg-gray-100 text-gray-700'}
                            `}>
                              {getHandTypeName(pile.result.type)}
                            </span>
                            {losToOpponent && (
                              <div className="text-xs bg-red-50 text-red-700 px-1 rounded mt-0.5 text-center leading-tight">
                                <div className="font-semibold">Lost to {losToOpponent.name}</div>
                                {losToOpponent.hand && (
                                  <div className="text-xs">{getHandTypeName(losToOpponent.hand.type)}</div>
                                )}
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </motion.div>
            );
          })}
        </div>

        <motion.div 
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.4, delay: 0.5 }}
          className="bg-white/95 backdrop-blur rounded-lg p-1 shadow-lg"
        >
          <h3 className="font-bold text-xs text-gray-800 mb-1 text-center">Totals</h3>
          <div className="flex gap-1 justify-between overflow-x-auto">
            {gameState.players.map((player, index) => (
              <div 
                key={player.id}
                className={`
                  p-1 rounded text-center relative text-xs flex-shrink-0
                  ${player.name === playerName ? 'bg-blue-100 border border-blue-300' : 'bg-gray-100'}
                `}
              >
                <div className="relative inline-block">
                  <div className={`w-6 h-6 mx-auto rounded-full flex items-center justify-center text-white font-bold text-xs ${
                    ['bg-red-500', 'bg-blue-500', 'bg-green-500', 'bg-yellow-500', 'bg-purple-500'][index % 5]
                  }`}>
                    {player.name.charAt(0).toUpperCase()}
                  </div>
                </div>
                <div className="font-medium text-xs truncate leading-tight">{player.name}</div>
                <div className={`text-sm font-bold ${
                  player.totalScore > 0 ? 'text-green-600' : 
                  player.totalScore < 0 ? 'text-red-600' : 'text-gray-600'
                }`}>
                  {player.totalScore > 0 ? '+' : ''}{player.totalScore}
                </div>
              </div>
            ))}
          </div>
        </motion.div>
      </div>

      <Chat minimized />
    </div>
  );
}
