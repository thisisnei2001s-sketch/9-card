import type { Card, Suit, Rank, HandType, HandResult, Pile, Player, RoundResult } from './gameTypes';

const SUITS: Suit[] = ['clubs', 'diamonds', 'hearts', 'spades'];
const RANKS: Rank[] = ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A'];

const RANK_VALUES: Record<Rank, number> = {
  '2': 2, '3': 3, '4': 4, '5': 5, '6': 6, '7': 7, '8': 8, '9': 9, '10': 10,
  'J': 11, 'Q': 12, 'K': 13, 'A': 14
};

const SUIT_VALUES: Record<Suit, number> = {
  'clubs': 1, 'diamonds': 2, 'hearts': 3, 'spades': 4
};

export function createDeck(): Card[] {
  const deck: Card[] = [];
  for (const suit of SUITS) {
    for (const rank of RANKS) {
      deck.push({
        suit,
        rank,
        id: `${rank}_${suit}`
      });
    }
  }
  return deck;
}

export function shuffleDeck(deck: Card[]): Card[] {
  const shuffled = [...deck];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  return shuffled;
}

export function dealCards(deck: Card[], numPlayers: number): Card[][] {
  const hands: Card[][] = [];
  for (let i = 0; i < numPlayers; i++) {
    hands.push(deck.slice(i * 9, (i + 1) * 9));
  }
  return hands;
}

export function getCardValue(card: Card): number {
  return RANK_VALUES[card.rank] * 10 + SUIT_VALUES[card.suit];
}

export function compareCards(a: Card, b: Card): number {
  const rankDiff = RANK_VALUES[a.rank] - RANK_VALUES[b.rank];
  if (rankDiff !== 0) return rankDiff;
  return SUIT_VALUES[a.suit] - SUIT_VALUES[b.suit];
}

export function getHighCard(cards: Card[]): Card {
  return cards.reduce((highest, card) => 
    compareCards(card, highest) > 0 ? card : highest
  );
}

export function isThreeOfAKind(cards: Card[]): boolean {
  if (cards.length !== 3) return false;
  return cards[0].rank === cards[1].rank && cards[1].rank === cards[2].rank;
}

export function isStraight(cards: Card[]): boolean {
  if (cards.length !== 3) return false;
  const sortedRanks = cards
    .map(c => RANK_VALUES[c.rank])
    .sort((a, b) => a - b);
  return sortedRanks[2] - sortedRanks[1] === 1 && sortedRanks[1] - sortedRanks[0] === 1;
}

export function isFlush(cards: Card[]): boolean {
  if (cards.length !== 3) return false;
  return cards[0].suit === cards[1].suit && cards[1].suit === cards[2].suit;
}

export function isStraightFlush(cards: Card[]): boolean {
  return isStraight(cards) && isFlush(cards);
}

export function isSian(cards: Card[]): boolean {
  if (cards.length !== 3) return false;
  
  // Check if all cards are J, Q, or K
  const jqkCards = cards.filter(c => c.rank === 'J' || c.rank === 'Q' || c.rank === 'K');
  if (jqkCards.length !== 3) return false;
  
  // Check if it's NOT a straight (JQK or QKA patterns wouldn't exist since we only have J,Q,K)
  // For J,Q,K cards, the only valid straight would be JQK
  if (isStraight(cards)) return false;
  
  // If we have 3 cards from {J,Q,K} and it's not a straight, it's a Sian
  return true;
}

export function evaluateHand(cards: Card[]): HandResult {
  const highCard = getHighCard(cards);
  const highCardValue = getCardValue(highCard);
  
  if (isThreeOfAKind(cards)) {
    return {
      type: 'three_of_a_kind',
      value: 4000 + highCardValue,
      highCard,
      cards
    };
  }
  
  if (isStraightFlush(cards)) {
    return {
      type: 'straight_flush',
      value: 3000 + highCardValue,
      highCard,
      cards
    };
  }
  
  if (isSian(cards)) {
    return {
      type: 'sian',
      value: 2000 + highCardValue,
      highCard,
      cards
    };
  }
  
  if (isStraight(cards)) {
    return {
      type: 'straight',
      value: 1500 + highCardValue,
      highCard,
      cards
    };
  }
  
  // High card: points (0-9) are sum of ranks mod 10
  // Tiebreaker 1: control cards (compare by rank from smallest to largest)
  // Tiebreaker 2: suit of control cards
  const points = cards.reduce((sum, card) => sum + RANK_VALUES[card.rank], 0) % 10;
  
  // Sort cards by rank value (ascending) for control card comparison
  const sortedByRank = [...cards].sort((a, b) => RANK_VALUES[a.rank] - RANK_VALUES[b.rank]);
  
  // Create a value that prioritizes: points > control cards (in order) > suits
  let finalValue = 1000 + points * 100;
  
  // Add control card values (sorted from smallest to largest)
  for (const card of sortedByRank) {
    finalValue = finalValue * 1000 + RANK_VALUES[card.rank] * 10 + SUIT_VALUES[card.suit];
  }
  
  return {
    type: 'high_card',
    value: finalValue,
    highCard,
    cards
  };
}

export function validatePiles(piles: [Pile, Pile, Pile]): { valid: boolean; error?: string } {
  const pile1Result = evaluateHand(piles[0].cards);
  const pile2Result = evaluateHand(piles[1].cards);
  const pile3Result = evaluateHand(piles[2].cards);
  
  if (pile1Result.value > pile2Result.value) {
    return { valid: false, error: 'First pile must be smaller than or equal to the middle pile' };
  }
  
  if (pile2Result.value > pile3Result.value) {
    return { valid: false, error: 'Middle pile must be smaller than or equal to the last pile' };
  }
  
  return { valid: true };
}

export function comparePiles(pile1: Pile, pile2: Pile): number {
  const result1 = pile1.result || evaluateHand(pile1.cards);
  const result2 = pile2.result || evaluateHand(pile2.cards);
  
  if (result1.value > result2.value) return 1;
  if (result1.value < result2.value) return -1;
  return 0;
}

export function calculateRoundResults(players: Player[], betAmount: number): RoundResult[] {
  const results: RoundResult[] = [];
  
  for (const player of players) {
    if (!player.piles) continue;
    
    const breakdown: RoundResult['breakdown'] = [];
    let totalScore = 0;
    let allWins = true;
    
    for (const opponent of players) {
      if (opponent.id === player.id || !opponent.piles) continue;
      
      // Compare pile-by-pile (ONLY matching piles)
      const pileResults: [number, number, number] = [0, 0, 0];
      
      // Pile 1 vs Pile 1: +1 if win, -1 if loss, 0 if tie
      pileResults[0] = comparePiles(player.piles[0], opponent.piles[0]);
      
      // Pile 2 vs Pile 2: +1 if win, -1 if loss, 0 if tie
      pileResults[1] = comparePiles(player.piles[1], opponent.piles[1]);
      
      // Pile 3 vs Pile 3: +1 if win, -1 if loss, 0 if tie
      pileResults[2] = comparePiles(player.piles[2], opponent.piles[2]);
      
      // Sum all pile results: ranges from -3 to +3
      const pileSum = pileResults[0] + pileResults[1] + pileResults[2];
      
      // Check for break (player wins all 3 piles)
      const isBreak = pileResults[0] === 1 && pileResults[1] === 1 && pileResults[2] === 1;
      const multiplier = isBreak ? 2 : 1;
      
      // Calculate score: if positive, player wins; if negative, player loses
      const totalVsOpponent = pileSum * multiplier * betAmount;
      
      totalScore += totalVsOpponent;
      
      // Track if this is not a break (for derby check)
      if (!isBreak && pileSum > 0) {
        allWins = false;
      } else if (pileSum < 0) {
        allWins = false;
      }
      
      breakdown.push({
        opponentId: opponent.id,
        opponentName: opponent.name,
        pileResults,
        isBreak,
        multiplier,
        totalVsOpponent
      });
    }
    
    // Apply derby multiplier (2x if player wins all piles against ALL opponents)
    const isDerby = allWins && breakdown.length > 0 && breakdown.every(b => b.isBreak);
    if (isDerby) {
      totalScore *= 2;
    }
    
    results.push({
      playerId: player.id,
      playerName: player.name,
      piles: player.piles,
      roundScore: Math.round(totalScore),
      breakdown,
      isDerby
    });
  }
  
  return results;
}

export function getHandTypeName(type: HandType): string {
  switch (type) {
    case 'three_of_a_kind': return 'Three of a Kind';
    case 'straight_flush': return 'Straight Flush';
    case 'straight': return 'Straight';
    case 'sian': return 'Sian';
    case 'high_card': return 'High Card';
  }
}

export function getSuitColor(suit: Suit): 'red' | 'black' {
  return suit === 'hearts' || suit === 'diamonds' ? 'red' : 'black';
}

export function getSuitSymbol(suit: Suit): string {
  switch (suit) {
    case 'clubs': return '♣';
    case 'diamonds': return '♦';
    case 'hearts': return '♥';
    case 'spades': return '♠';
  }
}

export function generateRoomCode(): string {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return code;
}

export function subtlyBetterHand(regularHand: Card[], deck: Card[]): Card[] {
  const availableCards = deck.filter(c => !regularHand.some(rc => rc.id === c.id));
  const swapCount = Math.random() < 0.6 ? 1 : 2;
  const hand = [...regularHand];

  const highValueCards = availableCards.filter(c => RANK_VALUES[c.rank] >= 10).sort((a, b) => RANK_VALUES[b.rank] - RANK_VALUES[a.rank]);
  
  for (let i = 0; i < swapCount && highValueCards.length > 0; i++) {
    const lowValueIdx = hand.findIndex(c => RANK_VALUES[c.rank] < 7);
    if (lowValueIdx !== -1 && highValueCards.length > 0) {
      hand[lowValueIdx] = highValueCards.shift()!;
    }
  }

  return hand;
}

export function generateSpecialHand(deck: Card[], handType: 'three_of_a_kind' | 'straight_flush'): Card[] {
  const availableCards = [...deck];
  const hand: Card[] = [];

  if (handType === 'three_of_a_kind') {
    const ranks = [...RANKS];
    const selectedRank = ranks[Math.floor(Math.random() * ranks.length)];
    
    const threeOfAKindCards = availableCards.filter(c => c.rank === selectedRank).slice(0, 3);
    hand.push(...threeOfAKindCards);
    
    for (let i = 0; i < 6; i++) {
      const randomIdx = Math.floor(Math.random() * availableCards.length);
      const card = availableCards[randomIdx];
      if (!hand.some(c => c.id === card.id)) {
        hand.push(card);
        if (hand.length === 9) break;
      }
    }
  } else if (handType === 'straight_flush') {
    const suits = [...SUITS];
    const selectedSuit = suits[Math.floor(Math.random() * suits.length)];
    
    const startIdx = Math.floor(Math.random() * (RANKS.length - 2));
    const straightRanks = RANKS.slice(startIdx, startIdx + 3);
    
    const straightFlushCards = straightRanks.map(rank => 
      availableCards.find(c => c.rank === rank && c.suit === selectedSuit)
    ).filter((c): c is Card => c !== undefined);
    
    hand.push(...straightFlushCards);
    
    for (let i = 0; i < 6; i++) {
      const randomIdx = Math.floor(Math.random() * availableCards.length);
      const card = availableCards[randomIdx];
      if (!hand.some(c => c.id === card.id)) {
        hand.push(card);
        if (hand.length === 9) break;
      }
    }
  }

  while (hand.length < 9) {
    const randomIdx = Math.floor(Math.random() * availableCards.length);
    const card = availableCards[randomIdx];
    if (!hand.some(c => c.id === card.id)) {
      hand.push(card);
    }
  }

  return hand.slice(0, 9);
}

export function aiArrangeCards(cards: Card[]): [Card[], Card[], Card[]] | null {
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

  return bestArrangement;
}
