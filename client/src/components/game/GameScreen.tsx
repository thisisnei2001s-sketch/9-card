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
    <div className="min-h-screen bg-gradient-to-br from-green-800 to-green-900 p-[clamp(0.25rem,1vw,0.75rem)] overflow-y-auto">
      <div className="max-w-6xl mx-auto w-full">
        <div className="bg-white/90 backdrop-blur rounded-xl p-[clamp(0.375rem,1.2vw,0.75rem)] mb-[clamp(0.375rem,1vw,0.75rem)]">
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-[clamp(0.25rem,0.75vw,0.5rem)] mb-[clamp(0.25rem,0.75vw,0.5rem)]">
            <div>
              <h1 className="text-[clamp(0.875rem,3.5vw,1.25rem)] font-bold text-gray-800">Round {gameState?.currentRound}</h1>
              <p className="text-[clamp(0.5rem,1.2vw,0.75rem)] text-gray-600 leading-tight">
                Bet: ${gameState?.betAmount} per pile | 
                {submitted ? ' Waiting...' : ' Arrange'}
              </p>
            </div>
            <div className="text-right text-[clamp(0.5rem,1.2vw,0.75rem)]">
              <p className="text-gray-600 leading-tight">
                {waitingCount} player{waitingCount !== 1 ? 's' : ''} arranging
              </p>
            </div>
          </div>
          
          <div className="flex flex-wrap gap-[clamp(0.125rem,0.5vw,0.375rem)] justify-center border-t pt-[clamp(0.25rem,0.5vw,0.375rem)]">
            {gameState?.players.map((player, index) => (
              <div 
                key={player.id}
                className={`flex items-center gap-[clamp(0.125rem,0.25vw,0.25rem)] px-[clamp(0.25rem,0.75vw,0.5rem)] py-[clamp(0.125rem,0.375vw,0.25rem)] rounded-full text-[clamp(0.5rem,1vw,0.75rem)] whitespace-nowrap ${
                  player.name === playerName 
                    ? 'bg-blue-100 border border-blue-300' 
                    : 'bg-gray-100'
                }`}
              >
                <span className={`w-1.5 h-1.5 rounded-full ${
                  player.isConnected ? 'bg-green-500' : 'bg-gray-400'
                }`} />
                <span className="font-medium">{player.name.substring(0, 8)}</span>
                {player.piles ? (
                  <span className="text-green-600 text-[clamp(0.375rem,0.8vw,0.5rem)]">✓</span>
                ) : (
                  <span className="text-yellow-600 text-[clamp(0.375rem,0.8vw,0.5rem)]">...</span>
                )}
              </div>
            ))}
          </div>
        </div>

        <div className="flex justify-center gap-[clamp(0.25rem,1vw,0.75rem)] px-[clamp(0.25rem,0.75vw,0.5rem)] py-[clamp(0.25rem,0.5vw,0.375rem)] bg-white/90 backdrop-blur rounded-lg mb-[clamp(0.375rem,1vw,0.75rem)] shadow-md">
          <Button 
            onClick={handleSubmit}
            disabled={submitted || piles.some(p => p.length !== 3)}
            className="bg-green-600 hover:bg-green-700 px-[clamp(0.75rem,2.5vw,1.5rem)] py-[clamp(0.375rem,0.8vw,0.625rem)] text-[clamp(0.625rem,1.3vw,0.875rem)]"
          >
            {submitted ? 'Submitted!' : 'Submit'}
          </Button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-[clamp(0.25rem,1vw,0.75rem)] mb-[clamp(0.375rem,1vw,0.75rem)]">
          {[0, 1, 2].map(pileIndex => {
            const pile = piles[pileIndex];
            const evaluation = getPileEvaluation(pile);
            const pileLabels = ['Pile 1', 'Pile 2', 'Pile 3'];
            
            return (
              <div 
                key={pileIndex}
                onClick={() => !submitted && setCurrentPileIndex(pileIndex)}
                className={`
                  bg-white/95 backdrop-blur rounded-lg p-[clamp(0.375rem,1vw,0.75rem)] transition-all cursor-pointer
                  ${currentPileIndex === pileIndex && !submitted ? 'ring-[clamp(0.075rem,0.2vw,0.15rem)] ring-yellow-400 shadow-lg' : 'shadow-md'}
                  ${submitted ? 'opacity-80' : ''}
                `}
              >
                <div className="flex justify-between items-center mb-[clamp(0.25rem,0.75vw,0.5rem)] gap-1">
                  <h3 className="font-semibold text-[clamp(0.5rem,1.5vw,0.75rem)] text-gray-700">{pileLabels[pileIndex]}</h3>
                  <span className="text-[clamp(0.5rem,1.2vw,0.65rem)] text-gray-500">{pile.length}/3</span>
                </div>
                
                <div className="flex gap-[clamp(0.125rem,0.75vw,0.375rem)] justify-center min-h-[clamp(3.5rem,10vw,6.5rem)] items-center">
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
                      px-[clamp(0.375rem,1vw,0.625rem)] py-[clamp(0.125rem,0.3vw,0.25rem)] rounded-full text-[clamp(0.375rem,0.9vw,0.625rem)] font-medium leading-tight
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
          <div className="bg-red-100 border border-red-300 text-red-700 px-[clamp(0.5rem,1vw,0.75rem)] py-[clamp(0.25rem,0.5vw,0.375rem)] rounded-lg mb-[clamp(0.375rem,1vw,0.75rem)] text-[clamp(0.5rem,1.2vw,0.75rem)] text-center">
            {validationError}
          </div>
        )}

        {!submitted && (
          <div className="bg-white/95 backdrop-blur rounded-lg p-[clamp(0.375rem,1vw,0.75rem)] shadow-md mb-[clamp(0.375rem,1vw,0.75rem)]">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-[clamp(0.25rem,0.75vw,0.5rem)] mb-[clamp(0.25rem,0.75vw,0.5rem)]">
              <h3 className="font-semibold text-[clamp(0.625rem,1.8vw,0.875rem)] text-gray-700">Your Cards</h3>
              <div className="flex gap-[clamp(0.125rem,0.5vw,0.375rem)] w-full sm:w-auto">
                <Button 
                  variant="outline" 
                  size="sm"
                  onClick={handleAutoArrange}
                  disabled={submitted}
                  className="text-[clamp(0.5rem,1vw,0.625rem)] px-[clamp(0.375rem,1vw,0.625rem)] py-[clamp(0.125rem,0.3vw,0.25rem)] h-auto"
                >
                  Auto
                </Button>
                <Button 
                  variant="outline" 
                  size="sm"
                  onClick={handleClear}
                  disabled={submitted}
                  className="text-[clamp(0.5rem,1vw,0.625rem)] px-[clamp(0.375rem,1vw,0.625rem)] py-[clamp(0.125rem,0.3vw,0.25rem)] h-auto"
                >
                  Clear
                </Button>
              </div>
            </div>
            
            <div className="flex flex-wrap gap-[clamp(0.125rem,0.75vw,0.5rem)] justify-center min-h-[clamp(3.5rem,10vw,6rem)] items-center">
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
          <div className="bg-white/95 backdrop-blur rounded-lg p-[clamp(0.375rem,1vw,0.75rem)] shadow-md mb-[clamp(0.375rem,1vw,0.75rem)]">
            <h3 className="font-semibold text-[clamp(0.625rem,1.8vw,0.875rem)] text-gray-700 mb-[clamp(0.25rem,0.75vw,0.5rem)]">All Players</h3>
            <div className="grid grid-cols-2 lg:grid-cols-3 gap-[clamp(0.25rem,0.75vw,0.5rem)]">
              {gameState?.players.map(player => (
                <div key={player.id} className="border rounded p-[clamp(0.25rem,0.5vw,0.375rem)]">
                  <p className="font-semibold text-[clamp(0.475rem,1.2vw,0.7rem)] mb-[clamp(0.125rem,0.4vw,0.25rem)] text-gray-700 truncate">
                    {player.name.substring(0, 12)} {player.name === playerName && '👤'}
                  </p>
                  {player.piles ? (
                    <div className="flex gap-[clamp(0.125rem,0.5vw,0.25rem)] justify-center">
                      {player.piles.map((pile, pIdx) => (
                        <div key={pIdx} className="flex flex-col gap-[clamp(0.06rem,0.25vw,0.125rem)]">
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
                    <p className="text-[clamp(0.475rem,1vw,0.625rem)] text-gray-500">Arranging...</p>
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
