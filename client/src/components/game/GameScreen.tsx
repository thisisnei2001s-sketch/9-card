import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useCardGame } from '@/lib/stores/useCardGame';
import { useAudio } from '@/lib/stores/useAudio';
import { Card as CardComponent, CardPlaceholder } from './Card';
import { Chat } from './Chat';
import { Button } from '@/components/ui/button';
import type { Card } from '@shared/gameTypes';
import { evaluateHand, getHandTypeName, validatePiles } from '@shared/gameLogic';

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

    const formattedPiles = piles.map(p => ({ cards: p, result: evaluateHand(p) })) as any;
    const validation = validatePiles(formattedPiles);
    
    if (!validation.valid) {
      setValidationError(validation.error || 'Invalid pile arrangement');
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
    
    const getCombinations = (indices: number[]): number[][] => {
      const result: number[][] = [];
      for (let i = 0; i < indices.length; i++) {
        for (let j = i + 1; j < indices.length; j++) {
          for (let k = j + 1; k < indices.length; k++) {
            result.push([indices[i], indices[j], indices[k]]);
          }
        }
      }
      return result;
    };
    
    const allIndices = [0, 1, 2, 3, 4, 5, 6, 7, 8];
    const frontCombos = getCombinations(allIndices);
    
    frontCombos.sort((a, b) => {
      const aCards = a.map(i => cards[i]);
      const bCards = b.map(i => cards[i]);
      return evaluateHand(aCards).value - evaluateHand(bCards).value;
    });
    
    let bestArrangement: [Card[], Card[], Card[]] | null = null;
    let bestScore = -1;
    
    for (const frontIndices of frontCombos) {
      const frontCards = frontIndices.map(i => cards[i]);
      const frontValue = evaluateHand(frontCards).value;
      
      const remainingIndices = allIndices.filter(i => !frontIndices.includes(i));
      const middleCombos = getCombinations(remainingIndices);
      
      for (const middleIndices of middleCombos) {
        const middleCards = middleIndices.map(i => cards[i]);
        const middleValue = evaluateHand(middleCards).value;
        
        if (middleValue < frontValue) continue;
        
        const backIndices = remainingIndices.filter(i => !middleIndices.includes(i));
        const backCards = backIndices.map(i => cards[i]);
        const backValue = evaluateHand(backCards).value;
        
        if (backValue >= middleValue) {
          const totalScore = frontValue + middleValue + backValue;
          if (totalScore > bestScore) {
            bestScore = totalScore;
            bestArrangement = [frontCards, middleCards, backCards];
          }
        }
      }
    }
    
    if (bestArrangement) {
      setPiles(bestArrangement);
      setValidationError(null);
    } else {
      setValidationError('Could not find valid arrangement - please arrange manually');
    }
  };

  const getPileEvaluation = (pile: Card[]) => {
    if (pile.length !== 3) return null;
    return evaluateHand(pile);
  };

  const waitingCount = gameState?.players.filter(p => !p.piles).length || 0;

  return (
    <div className="min-h-screen bg-gradient-to-br from-green-800 to-green-900 p-[clamp(0.5rem,2vw,1.5rem)]">
      <div className="max-w-6xl mx-auto w-full">
        <div className="bg-white/90 backdrop-blur rounded-xl p-[clamp(0.5rem,2vw,1.5rem)] mb-[clamp(0.75rem,2.5vw,2rem)]">
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-[clamp(0.5rem,1.5vw,1rem)] mb-[clamp(0.5rem,1.5vw,1rem)]">
            <div>
              <h1 className="text-[clamp(1.125rem,4vw,1.5rem)] font-bold text-gray-800">Round {gameState?.currentRound}</h1>
              <p className="text-[clamp(0.625rem,1.5vw,0.875rem)] text-gray-600">
                Bet: ${gameState?.betAmount} per pile | 
                {submitted ? ' Waiting for others...' : ' Arrange your cards'}
              </p>
            </div>
            <div className="text-right text-[clamp(0.625rem,1.5vw,0.875rem)]">
              <p className="text-gray-600">
                {waitingCount} player{waitingCount !== 1 ? 's' : ''} still arranging
              </p>
            </div>
          </div>
          
          <div className="flex flex-wrap gap-[clamp(0.25rem,0.75vw,0.5rem)] justify-center border-t pt-[clamp(0.5rem,1vw,0.75rem)]">
            {gameState?.players.map((player, index) => (
              <div 
                key={player.id}
                className={`flex items-center gap-[clamp(0.25rem,0.5vw,0.5rem)] px-[clamp(0.5rem,1.5vw,0.75rem)] py-[clamp(0.25rem,0.75vw,0.5rem)] rounded-full text-[clamp(0.625rem,1.5vw,0.875rem)] ${
                  player.name === playerName 
                    ? 'bg-blue-100 border border-blue-300' 
                    : 'bg-gray-100'
                }`}
              >
                <span className={`w-2 h-2 rounded-full ${
                  player.isConnected ? 'bg-green-500' : 'bg-gray-400'
                }`} />
                <span className="font-medium">{player.name}</span>
                {player.piles ? (
                  <span className="text-green-600 text-xs">Ready</span>
                ) : (
                  <span className="text-yellow-600 text-xs">Arranging...</span>
                )}
              </div>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-[clamp(0.5rem,1.5vw,1rem)] mb-[clamp(1rem,2.5vw,2rem)]">
          {[0, 1, 2].map(pileIndex => {
            const pile = piles[pileIndex];
            const evaluation = getPileEvaluation(pile);
            const pileLabels = ['Front (Smallest)', 'Middle', 'Back (Largest)'];
            
            return (
              <div 
                key={pileIndex}
                onClick={() => !submitted && setCurrentPileIndex(pileIndex)}
                className={`
                  bg-white/95 backdrop-blur rounded-xl p-[clamp(0.5rem,1.5vw,1rem)] transition-all cursor-pointer
                  ${currentPileIndex === pileIndex && !submitted ? 'ring-[clamp(0.125rem,0.3vw,0.25rem)] ring-yellow-400 shadow-xl' : 'shadow-lg'}
                  ${submitted ? 'opacity-80' : ''}
                `}
              >
                <div className="flex justify-between items-center mb-[clamp(0.5rem,1.5vw,0.75rem)] gap-1">
                  <h3 className="font-semibold text-[clamp(0.625rem,2vw,0.875rem)] text-gray-700">{pileLabels[pileIndex]}</h3>
                  <span className="text-[clamp(0.625rem,1.5vw,0.75rem)] text-gray-500">{pile.length}/3</span>
                </div>
                
                <div className="flex gap-[clamp(0.25rem,1vw,0.5rem)] justify-center min-h-[clamp(5rem,15vw,10rem)] items-center">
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
                  <div className="mt-2 sm:mt-3 text-center">
                    <span className={`
                      px-2 sm:px-3 py-0.5 sm:py-1 rounded-full text-xs sm:text-sm font-medium
                      ${evaluation.type === 'three_of_a_kind' ? 'bg-purple-100 text-purple-700' :
                        evaluation.type === 'straight_flush' ? 'bg-blue-100 text-blue-700' :
                        evaluation.type === 'straight' ? 'bg-green-100 text-green-700' :
                        'bg-gray-100 text-gray-700'}
                    `}>
                      {getHandTypeName(evaluation.type)}
                    </span>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {validationError && (
          <div className="bg-red-100 border border-red-300 text-red-700 px-[clamp(0.75rem,1.5vw,1rem)] py-[clamp(0.5rem,1vw,0.75rem)] rounded-lg mb-[clamp(0.75rem,2vw,1rem)] text-[clamp(0.625rem,1.5vw,0.875rem)] text-center">
            {validationError}
          </div>
        )}

        <div className="bg-white/95 backdrop-blur rounded-xl p-[clamp(0.5rem,1.5vw,1rem)] shadow-lg mb-[clamp(0.75rem,2vw,1rem)]">
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-[clamp(0.5rem,1.5vw,1rem)] mb-[clamp(0.5rem,1.5vw,0.75rem)]">
            <h3 className="font-semibold text-[clamp(0.75rem,2vw,1rem)] text-gray-700">Your Cards</h3>
            <div className="flex gap-[clamp(0.25rem,0.75vw,0.5rem)] w-full sm:w-auto">
              <Button 
                variant="outline" 
                size="sm"
                onClick={handleAutoArrange}
                disabled={submitted}
                className="text-[clamp(0.625rem,1.5vw,0.75rem)]"
              >
                Auto
              </Button>
              <Button 
                variant="outline" 
                size="sm"
                onClick={handleClear}
                disabled={submitted}
                className="text-[clamp(0.625rem,1.5vw,0.75rem)]"
              >
                Clear
              </Button>
            </div>
          </div>
          
          <div className="flex flex-wrap gap-[clamp(0.25rem,1vw,0.75rem)] justify-center min-h-[clamp(5rem,12vw,8rem)] items-center">
            {availableCards.length === 0 && !submitted ? (
              <p className="text-gray-400">All cards placed in piles</p>
            ) : availableCards.length === 0 && submitted ? (
              <p className="text-gray-400">Cards submitted - waiting for other players...</p>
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

        <div className="flex justify-center gap-[clamp(0.5rem,1.5vw,1rem)] px-[clamp(0.5rem,1vw,0.75rem)]">
          <Button 
            onClick={handleSubmit}
            disabled={submitted || piles.some(p => p.length !== 3)}
            className="bg-green-600 hover:bg-green-700 px-[clamp(1rem,3vw,2rem)] py-[clamp(0.5rem,1vw,0.75rem)] text-[clamp(0.75rem,1.5vw,1rem)] w-full sm:w-auto"
          >
            {submitted ? 'Submitted!' : 'Submit Piles'}
          </Button>
        </div>
      </div>

      <Chat minimized />
    </div>
  );
}
