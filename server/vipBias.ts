// vipBias.ts
import type { Card, Player } from "@shared/gameTypes";
import { createDeck } from "@shared/gameLogic";

// รายชื่อ VIP
const VIP_NAMES = ['noeyisthebest','nitb','น้องเนย','เติดระแบด'];

// ตรวจสอบว่า player เป็น VIP หรือไม่
export function isVIP(player: Player): boolean {
  return VIP_NAMES.includes(player.name.toLowerCase());
}

// --------------------------------------------------------------
// ฟังก์ชันสร้างไพ่พิเศษต่าง ๆ
// --------------------------------------------------------------

function generateTriple(): Card[] {
  const deck = createDeck();
  const groups = groupByRank(deck).filter(g => g.length >= 3);
  const chosen = groups[Math.floor(Math.random() * groups.length)];
  return chosen.slice(0, 3);
}

function generateStraightFlush(): Card[] | null {
  const deck = createDeck();
  const bySuit = groupBySuit(deck);

  for (const suit of Object.values(bySuit)) {
    const sorted = suit.sort((a, b) => rankValue(a.rank) - rankValue(b.rank));
    for (let i = 0; i <= sorted.length - 3; i++) {
      if (rankValue(sorted[i+1].rank) === rankValue(sorted[i].rank) + 1 &&
          rankValue(sorted[i+2].rank) === rankValue(sorted[i].rank) + 2) {
        return [sorted[i], sorted[i+1], sorted[i+2]];
      }
    }
  }

  return null;
}

function generateTrain9(): Card[] | null {
  const deck = createDeck().sort((a, b) => rankValue(a.rank) - rankValue(b.rank));
  for (let i = 0; i <= deck.length - 9; i++) {
    let ok = true;
    for (let j = 0; j < 8; j++) {
      if (rankValue(deck[i+j+1].rank) !== rankValue(deck[i+j].rank) + 1) {
        ok = false;
        break;
      }
    }
    if (ok) return deck.slice(i, i+9);
  }
  return null;
}

function generateTripleTriple(): Card[] | null {
  const deck = createDeck();
  const groups = groupByRank(deck).filter(g => g.length >= 3);
  if (groups.length < 3) return null;
  const selected = shuffle(groups).slice(0, 3);
  return [
    ...selected[0].slice(0, 3),
    ...selected[1].slice(0, 3),
    ...selected[2].slice(0, 3),
  ];
}

function generateSpecial9(): Card[] {
  const deck = createDeck();
  return shuffle(deck).slice(0, 9);
}

// --------------------------------------------------------------
// ฟังก์ชันหลักสร้างไพ่ VIP
// --------------------------------------------------------------
// vipBias.ts
import type { Card, Player } from "@shared/gameTypes";
import { createDeck } from "@shared/gameLogic";

// รายชื่อ VIP
const VIP_NAMES = ['noeyisthebest','nitb','น้องเนย','เติดระแบด'];

// ตรวจสอบว่า player เป็น VIP หรือไม่
export function isVIP(player: Player): boolean {
  return VIP_NAMES.includes(player.name.toLowerCase());
}

// --------------------------------------------------------------
// ฟังก์ชันสร้างไพ่พิเศษต่าง ๆ
// --------------------------------------------------------------

function generateTriple(): Card[] {
  const deck = createDeck();
  const groups = groupByRank(deck).filter(g => g.length >= 3);
  const chosen = groups[Math.floor(Math.random() * groups.length)];
  return chosen.slice(0, 3);
}

function generateStraightFlush(): Card[] | null {
  const deck = createDeck();
  const bySuit = groupBySuit(deck);

  for (const suit of Object.values(bySuit)) {
    const sorted = suit.sort((a, b) => rankValue(a.rank) - rankValue(b.rank));
    for (let i = 0; i <= sorted.length - 3; i++) {
      if (rankValue(sorted[i+1].rank) === rankValue(sorted[i].rank) + 1 &&
          rankValue(sorted[i+2].rank) === rankValue(sorted[i].rank) + 2) {
        return [sorted[i], sorted[i+1], sorted[i+2]];
      }
    }
  }

  return null;
}

function generateTrain9(): Card[] | null {
  const deck = createDeck().sort((a, b) => rankValue(a.rank) - rankValue(b.rank));
  for (let i = 0; i <= deck.length - 9; i++) {
    let ok = true;
    for (let j = 0; j < 8; j++) {
      if (rankValue(deck[i+j+1].rank) !== rankValue(deck[i+j].rank) + 1) {
        ok = false;
        break;
      }
    }
    if (ok) return deck.slice(i, i+9);
  }
  return null;
}

function generateTripleTriple(): Card[] | null {
  const deck = createDeck();
  const groups = groupByRank(deck).filter(g => g.length >= 3);
  if (groups.length < 3) return null;
  const selected = shuffle(groups).slice(0, 3);
  return [
    ...selected[0].slice(0, 3),
    ...selected[1].slice(0, 3),
    ...selected[2].slice(0, 3),
  ];
}

function generateSpecial9(): Card[] {
  const deck = createDeck();
  return shuffle(deck).slice(0, 9);
}

// --------------------------------------------------------------
// ฟังก์ชันหลักสร้างไพ่ VIP
// --------------------------------------------------------------
export function generateVipHand(): Card[] {
  const roll = Math.random() * 100;
  let hand: Card[] = [];

  // เปอร์เซ็นต์ตามที่ต้องการ
  const P_TRIPLE_FLUSH = 66;
  const P_SPECIAL9 = 20;
  const P_TRAIN9 = 9;
  const P_TRIPLE_TRIPLE = 5;

  const deck = shuffle(createDeck());

  if (roll < P_TRIPLE_FLUSH) {
    // ตอง หรือ สเตรทฟลัช
    const mainCards = Math.random() < 0.5 ? generateTriple() : generateStraightFlush();

    if (mainCards) {
      hand.push(...mainCards);
    }

    // เติมไพ่ปกติจาก deck ให้ครบ 9 ใบ
    const remainingDeck = deck.filter(c => !hand.includes(c));
    while (hand.length < 9 && remainingDeck.length > 0) {
      hand.push(remainingDeck.pop()!);
    }

    console.log(
      'VIP got Triple/StraightFlush + filler:',
      hand.map(c => `${c.rank}${c.suit}`).join(', ')
    );
  } else if (roll < P_TRIPLE_FLUSH + P_SPECIAL9) {
    hand = generateSpecial9();
    console.log('VIP got Special 9:', hand.map(c => `${c.rank}${c.suit}`).join(', '));
  } else if (roll < P_TRIPLE_FLUSH + P_SPECIAL9 + P_TRAIN9) {
    const train = generateTrain9();
    if (train) hand = train;
    console.log('VIP got Train 9:', hand.map(c => `${c.rank}${c.suit}`).join(', '));
  } else if (roll < P_TRIPLE_FLUSH + P_SPECIAL9 + P_TRAIN9 + P_TRIPLE_TRIPLE) {
    const tripleTriple = generateTripleTriple();
    if (tripleTriple) hand = tripleTriple;
    console.log('VIP got TripleTriple:', hand.map(c => `${c.rank}${c.suit}`).join(', '));
  }

  // กรณีไม่ถึง จะใส่ไพ่ปกติเต็ม 9 ใบ
  if (hand.length < 9) {
    const remainingDeck = deck.filter(c => !hand.includes(c));
    while (hand.length < 9 && remainingDeck.length > 0) {
      hand.push(remainingDeck.pop()!);
    }
  }

  return hand;
}

// --------------------------------------------------------------
// ฟังก์ชันช่วยเหลือ
// --------------------------------------------------------------

function groupByRank(deck: Card[]): Card[][] {
  const map: Record<string, Card[]> = {};
  deck.forEach(c => {
    map[c.rank] = map[c.rank] || [];
    map[c.rank].push(c);
  });
  return Object.values(map);
}

function groupBySuit(deck: Card[]): Record<string, Card[]> {
  const map: Record<string, Card[]> = {};
  deck.forEach(c => {
    map[c.suit] = map[c.suit] || [];
    map[c.suit].push(c);
  });
  return map;
}

function rankValue(rank: string): number {
  const RANK_VALUES: Record<string, number> = {
    '2': 2, '3': 3, '4': 4, '5': 5, '6': 6, '7': 7, '8': 8,
    '9': 9, '10': 10, 'J': 11, 'Q': 12, 'K': 13, 'A': 14
  };
  return RANK_VALUES[rank];
}

export function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// --------------------------------------------------------------
// ฟังก์ชันช่วยเหลือ
// --------------------------------------------------------------

function groupByRank(deck: Card[]): Card[][] {
  const map: Record<string, Card[]> = {};
  deck.forEach(c => {
    map[c.rank] = map[c.rank] || [];
    map[c.rank].push(c);
  });
  return Object.values(map);
}

function groupBySuit(deck: Card[]): Record<string, Card[]> {
  const map: Record<string, Card[]> = {};
  deck.forEach(c => {
    map[c.suit] = map[c.suit] || [];
    map[c.suit].push(c);
  });
  return map;
}

function rankValue(rank: string): number {
  const RANK_VALUES: Record<string, number> = {
    '2': 2, '3': 3, '4': 4, '5': 5, '6': 6, '7': 7, '8': 8,
    '9': 9, '10': 10, 'J': 11, 'Q': 12, 'K': 13, 'A': 14
  };
  return RANK_VALUES[rank];
}

export function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}