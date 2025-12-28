import type { Card, Player } from "@shared/gameTypes";
import { createDeck, shuffleDeck } from "@shared/gameLogic";

const VIP_NAMES = [
  "noeyisthebest",
  "nitb",
  "น้องเนย",
  "เติดระแบด",
  "น้องเนยขอตอง",
  "ปลดหนี้จ้าา",
];

export function isVIP(player: Player) {
  return VIP_NAMES.includes(player.name.toLowerCase());
}

// --------------------------------------------------------------
// 1) สุ่มไพ่พิเศษแบบต่าง ๆ
// --------------------------------------------------------------

function generateTriple() {
  const deck = createDeck();
  const groups = groupByRank(deck).filter((g) => g.length >= 3);
  const chosen = groups[Math.floor(Math.random() * groups.length)];
  return chosen.slice(0, 3);
}

function generateStraightFlush() {
  const deck = createDeck();
  const bySuit = groupBySuit(deck);

  let candidates: Card[] = [];

  for (const suit of Object.values(bySuit)) {
    const sorted = suit.sort((a, b) => a.rank - b.rank);
    for (let i = 0; i <= sorted.length - 3; i++) {
      if (
        sorted[i + 1].rank === sorted[i].rank + 1 &&
        sorted[i + 2].rank === sorted[i].rank + 2
      ) {
        candidates.push(sorted[i], sorted[i + 1], sorted[i + 2]);
      }
    }
  }

  if (candidates.length < 3) return null;

  return [candidates[0], candidates[1], candidates[2]];
}

function generateTrain9() {
  const deck = createDeck();
  const sorted = deck.sort((a, b) => a.rank - b.rank);

  for (let i = 0; i <= sorted.length - 9; i++) {
    let ok = true;
    for (let j = 0; j < 8; j++) {
      if (sorted[i + j + 1].rank !== sorted[i + j].rank + 1) {
        ok = false;
        break;
      }
    }
    if (ok) return sorted.slice(i, i + 9);
  }

  return null;
}

function generateTripleTriple() {
  const deck = createDeck();
  const groups = groupByRank(deck).filter((g) => g.length >= 3);

  if (groups.length < 3) return null;

  // random 3 ชุด
  const selected = shuffle(groups).slice(0, 3);
  return [
    ...selected[0].slice(0, 3),
    ...selected[1].slice(0, 3),
    ...selected[2].slice(0, 3),
  ];
}

// --------------------------------------------------------------

export function generateVipHand(): Card[] {
  const roll = Math.random() * 100;
  let baseCards: Card[] = [];

  // 🎯 96% ตองหรือสเตรทฟลัช
  if (roll < 57) {
    if (Math.random() < 0.9) {
      baseCards = generateTriple();
    } else {
      const sf = generateStraightFlush3();
      baseCards = sf ?? generateTriple();
    }
  }

  // 1% special
  else if (roll < 60) {
    return generateSpecial9();
  }

  // 1% รถไฟ
  else if (roll < 80) {
    const train = generateTrain9();
    return train ?? generateSpecial9();
  }

  // 1% ตอง 3 ชุด
  else if (roll < 81) {
    const ttt = generateTripleTriple();
    return ttt ?? generateSpecial9();
  }

  // 🔒 fallback เผื่อหลุด
  if (baseCards.length === 0) {
    baseCards = generateTriple();
  }

  // 🔒 เติมไพ่โดยไม่ทำลายตอง
  const lockedRanks = new Set(baseCards.map((c) => c.rank));

  const deck = shuffleDeck(
    createDeck().filter(
      (c) => !baseCards.some((b) => b.id === c.id) && !lockedRanks.has(c.rank),
    ),
  );

  const hand = [...baseCards];
  while (hand.length < 9 && deck.length > 0) {
    hand.push(deck.pop()!);
  }

  return hand;
}

function generateSpecial9() {
  const deck = createDeck();
  return shuffle(deck).slice(0, 9);
}

// --------------------------------------------------------------

function groupByRank(deck: Card[]) {
  const map: Record<string, Card[]> = {};
  deck.forEach((c) => {
    map[c.rank] = map[c.rank] || [];
    map[c.rank].push(c);
  });
  return Object.values(map);
}

function groupBySuit(deck: Card[]) {
  const map: Record<string, Card[]> = {};
  deck.forEach((c) => {
    map[c.suit] = map[c.suit] || [];
    map[c.suit].push(c);
  });
  return map;
}

export function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
