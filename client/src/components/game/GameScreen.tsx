import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useCardGame } from '@/lib/stores/useCardGame';
import { useAudio } from '@/lib/stores/useAudio';
import { Card as CardComponent, CardPlaceholder } from './Card';
import { Chat } from './Chat';
import { Button } from '@/components/ui/button';
import type { Card } from '@shared/gameTypes';
import { evaluateHand, getHandTypeName } from '@shared/gameLogic';

export function GameScreen() {
  const { myHand, gameState, submitPiles, playerName } = useCardGame();
  const { playCardPlace, playCardDeal, playSuccess } = useAudio();
  const [selectedCards, setSelectedCards] = useState<Card[]>([]);
  const [piles, setPiles] = useState<[Card[], Card[], Card[]]>([[], [], []]);
  const [currentPileIndex, setCurrentPileIndex] = useState(0);
  const [submitted, setSubmitted] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [isNewDeal, setIsNewDeal] = useState(true);
  const prevHandLength = useRef(0);

  const availableCards = useMemo(() => {
    const usedIds = new Set([
      ...piles[0].map(c => c.id),
      ...piles[1].map(c => c.id),
      ...piles[2].map(c => c.id)
    ]);
    return myHand.filter(c => !usedIds.has(c.id));
  }, [myHand, piles]);

  useEffect(() => {
    if (myHand.length === 9 && prevHandLength.current === 0) {
      setIsNewDeal(true);
      for (let i = 0; i < 9; i++) {
        setTimeout(() => playCardDeal(), i * 80);
      }
      setTimeout(() => setIsNewDeal(false), 1000);
    }
    prevHandLength.current = myHand.length;
  }, [myHand.length, playCardDeal]);

  const handleCardClick = (card: Card) => {
    if (submitted) return;

    const isInPile = piles.flat().find(c => c.id === card.id);
    
    if (isInPile) {
      setPiles(prev => {
        const newPiles: [Card[], Card[], Card[]] = [
          prev[0].filter(c => c.id !== card.id),
          prev[1].filter(c => c.id !== card.id),
          prev[2].filter(c => c.id !== card.id)
        ];
        return newPiles;
      });
      setValidationError(null);
    } else {
      playCardPlace();
      if (piles[currentPileIndex].length >= 3) {
        const nextPile = piles.findIndex(p => p.length < 3);
        if (nextPile === -1) return;
        setCurrentPileIndex(nextPile);
        setPiles(prev => {
          const newPiles: [Card[], Card[], Card[]] = [...prev] as [Card[], Card[], Card[]];
          newPiles[nextPile] = [...newPiles[nextPile], card];
          return newPiles;
        });
      } else {
        setPiles(prev => {
          const newPiles: [Card[], Card[], Card[]] = [...prev] as [Card[], Card[], Card[]];
          newPiles[currentPileIndex] = [...newPiles[currentPileIndex], card];
          return newPiles;
        });
      }
      setValidationError(null);
    }
  };

  const handleSubmit = () => {
    if (piles.some(p => p.length !== 3)) {
      setValidationError('Each pile must have exactly 3 cards');
      return;
    }

    playSuccess();
    setSubmitted(true);
    submitPiles(piles);
  };

  const handleClear = () => {
    setPiles([[], [], []]);
    setCurrentPileIndex(0);
    setValidationError(null);
  };

  const handleAutoArrange = () => {
    const cards = [...myHand];
    setPiles([
      cards.slice(0, 3),
      cards.slice(3, 6),
      cards.slice(6, 9)
    ]);
    setValidationError(null);
  };

  const getPileEvaluation = (pile: Card[]) => {
    if (pile.length !== 3) return null;
    return evaluateHand(pile);
  };

  const waitingCount = gameState?.players.filter(p => !p.piles).length || 0;

  return (
    <div className="min-h-screen bg-gradient-to-br from-green-800 to-green-900 p-2 sm:p-3 md:p-4 overflow-y-auto">
      <div className="max-w-6xl mx-auto w-full">
        <div className="bg-white/90 backdrop-blur rounded-lg sm:rounded-xl p-2 sm:p-3 mb-2 sm:mb-3">
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-1 sm:gap-2 mb-2">
            <div>
              <h1 className="text-sm sm:text-base md:text-lg font-bold text-gray-800">Round {gameState?.currentRound}</h1>
              <p className="text-xs sm:text-sm text-gray-600 leading-tight">
                Bet: ${gameState?.betAmount} per pile | 
                {submitted ? ' Waiting...' : ' Arrange'}
              </p>
            </div>
            <div className="text-right text-xs sm:text-sm">
              <p className="text-gray-600 leading-tight">
                {waitingCount} player{waitingCount !== 1 ? 's' : ''} arranging
              </p>
            </div>
          </div>
          
          <div className="flex flex-wrap gap-1 sm:gap-1.5 justify-center border-t pt-2">
            {gameState?.players.map((player, index) => (
              <div 
                key={player.id}
                className={`flex items-center gap-1 px-2 py-0.5 sm:px-2.5 sm:py-1 rounded-full text-xs sm:text-sm whitespace-nowrap ${
                  player.name === playerName 
                    ? 'bg-blue-100 border border-blue-300' 
                    : 'bg-gray-100'
                }`}
              >
                <span className={`w-1.5 h-1.5 rounded-full ${
                  player.isConnected ? 'bg-green-500' : 'bg-gray-400'
                }`} />
                <span className="font-medium">{player.name.substring(0, 6)}</span>
                {player.piles ? (
                  <span className="text-green-600 text-xs">✓</span>
                ) : (
                  <span className="text-yellow-600 text-xs">...</span>
                )}
              </div>
            ))}
          </div>
        </div>

        <div className="flex justify-center gap-2 px-2 py-2 bg-white/90 backdrop-blur rounded-lg mb-2 sm:mb-3 shadow-md">
          <Button 
            onClick={handleSubmit}
            disabled={submitted || piles.some(p => p.length !== 3)}
            className="bg-green-600 hover:bg-green-700 px-4 sm:px-6 py-2 sm:py-2.5 text-sm sm:text-base font-semibold"
          >
            {submitted ? 'Submitted!' : 'Submit'}
          </Button>
        </div>

        <div className="grid grid-cols-3 gap-1.5 sm:gap-2 md:gap-3 mb-2 sm:mb-3">
          {[0, 1, 2].map(pileIndex => {
            const pile = piles[pileIndex];
            const evaluation = getPileEvaluation(pile);
            const pileLabels = ['P1', 'P2', 'P3'];
            
            return (
              <div 
                key={pileIndex}
                onClick={() => !submitted && setCurrentPileIndex(pileIndex)}
                className={`
                  bg-white/95 backdrop-blur rounded-lg p-1.5 sm:p-2 md:p-3 transition-all cursor-pointer
                  ${currentPileIndex === pileIndex && !submitted ? 'ring-2 ring-yellow-400 shadow-lg' : 'shadow-md'}
                  ${submitted ? 'opacity-80' : ''}
                `}
              >
                <div className="flex justify-between items-center mb-1 sm:mb-2 gap-1">
                  <h3 className="font-semibold text-xs sm:text-sm text-gray-700">{pileLabels[pileIndex]}</h3>
                  <span className="text-xs text-gray-500">{pile.length}/3</span>
                </div>
                
                <div className="flex gap-0.5 sm:gap-1 justify-center min-h-[60px] sm:min-h-[80px] md:min-h-[100px] items-center">
                  {pile.length === 0 ? (
                    <div className="flex gap-2">
                      <CardPlaceholder />
                      <CardPlaceholder />
                      <CardPlaceholder />
                    </div>
                  ) : (
                    <>
                      {pile.map(card => (
                        <CardComponent 
                          key={card.id} 
                          card={card} 
                          onClick={() => handleCardClick(card)}
                          size="small"
                          animationType="place"
                        />
                      ))}
                      {Array.from({ length: 3 - pile.length }).map((_, i) => (
                        <CardPlaceholder key={`empty-${i}`} size="small" />
                      ))}
                    </>
                  )}
                </div>

                {evaluation && (
                  <div className="mt-1 text-center">
                    <span className={`
                      px-1.5 sm:px-2 py-0.5 rounded-full text-[10px] sm:text-xs font-medium leading-tight
                      ${evaluation.type === 'three_of_a_kind' ? 'bg-purple-100 text-purple-700' :
                        evaluation.type === 'straight_flush' ? 'bg-blue-100 text-blue-700' :
                        evaluation.type === 'straight' ? 'bg-green-100 text-green-700' :
                        'bg-gray-100 text-gray-700'}
                    `}>
                      {getHandTypeName(evaluation.type).split(' ')[0]}
                    </span>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {validationError && (
          <div className="bg-red-100 border border-red-300 text-red-700 px-2 sm:px-3 py-1.5 sm:py-2 rounded-lg mb-2 sm:mb-3 text-xs sm:text-sm text-center">
            {validationError}
          </div>
        )}

        {!submitted && (
          <div className="bg-white/95 backdrop-blur rounded-lg p-2 sm:p-3 shadow-md mb-2 sm:mb-3">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2 mb-2">
              <h3 className="font-semibold text-sm sm:text-base text-gray-700">Your Cards</h3>
              <div className="flex gap-1.5 w-full sm:w-auto">
                <Button 
                  variant="outline" 
                  size="sm"
                  onClick={handleAutoArrange}
                  disabled={submitted}
                  className="text-xs sm:text-sm px-2 sm:px-3 py-1 h-auto flex-1 sm:flex-none"
                >
                  Auto
                </Button>
                <Button 
                  variant="outline" 
                  size="sm"
                  onClick={handleClear}
                  disabled={submitted}
                  className="text-xs sm:text-sm px-2 sm:px-3 py-1 h-auto flex-1 sm:flex-none"
                >
                  Clear
                </Button>
              </div>
            </div>
            
            <div className="flex flex-wrap gap-1 sm:gap-1.5 justify-center min-h-[60px] sm:min-h-[80px] items-center">
              {availableCards.length === 0 && !submitted ? (
                <p className="text-gray-400">All cards placed in piles</p>
              ) : (
                availableCards.map((card, index) => (
                  <CardComponent 
                    key={card.id} 
                    card={card} 
                    onClick={() => handleCardClick(card)}
                    size="small"
                    animationType={isNewDeal ? 'deal' : 'none'}
                    animationDelay={isNewDeal ? index * 0.08 : 0}
                  />
                ))
              )}
            </div>
          </div>
        )}

        {submitted && (
          <div className="bg-white/95 backdrop-blur rounded-lg p-2 sm:p-3 shadow-md mb-2 sm:mb-3">
            <h3 className="font-semibold text-sm sm:text-base text-gray-700 mb-2">All Players</h3>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-1.5 sm:gap-2">
              {gameState?.players.map(player => (
                <div key={player.id} className="border rounded p-1.5 sm:p-2">
                  <p className="font-semibold text-[10px] sm:text-xs mb-1 text-gray-700 truncate">
                    {player.name.substring(0, 8)} {player.name === playerName && '👤'}
                  </p>
                  {player.piles ? (
                    <div className="flex gap-0.5 justify-center">
                      {player.piles.map((pile, pIdx) => (
                        <div key={pIdx} className="flex flex-col gap-0.5">
                          {pile.cards && pile.cards.length > 0 ? (
                            pile.cards.map(card => (
                              <CardComponent 
                                key={card.id}
                                card={card}
                                size="xs"
                              />
                            ))
                          ) : (
                            <div className="text-[clamp(0.375rem,0.8vw,0.5rem)] text-gray-400">...</div>
                          )}
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-[10px] sm:text-xs text-gray-500">Arranging...</p>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      <Chat minimized />
    </div>
  );
}
