import type { Card, Suit } from './types';

// ── Card definitions ──────────────────────────────────────────────────────────

function makeCard(
  id: string,
  name: string,
  type: 'basic' | 'trick' | 'equip',
  suit: Suit,
  number: number,
  subtype?: string,
): Card {
  return { id, name, type, suit, number, subtype };
}

export function createDeck(): Card[] {
  const deck: Card[] = [];

  // Basic cards — 杀 (16)
  const killSuits: [Suit, number][] = [
    ['spade', 7], ['spade', 8], ['spade', 9], ['spade', 10], ['spade', 11],
    ['heart', 4], ['heart', 5], ['heart', 6], ['heart', 7],
    ['diamond', 6], ['diamond', 7], ['diamond', 8], ['diamond', 9], ['diamond', 10],
    ['club', 6], ['club', 7],
  ];
  killSuits.forEach(([suit, num], i) => {
    deck.push(makeCard(`kill-${i}`, '杀', 'basic', suit, num, 'kill'));
  });

  // 闪 (8)
  const dodgeSuits: [Suit, number][] = [
    ['heart', 2], ['heart', 3], ['heart', 8], ['heart', 9],
    ['diamond', 2], ['diamond', 3], ['diamond', 4], ['diamond', 5],
  ];
  dodgeSuits.forEach(([suit, num], i) => {
    deck.push(makeCard(`dodge-${i}`, '闪', 'basic', suit, num, 'dodge'));
  });

  // 桃 (4)
  const peachSuits: [Suit, number][] = [
    ['heart', 1], ['heart', 10], ['heart', 11], ['heart', 12],
  ];
  peachSuits.forEach(([suit, num], i) => {
    deck.push(makeCard(`peach-${i}`, '桃', 'basic', suit, num, 'peach'));
  });

  // Trick cards
  const tricks: [string, string, Suit, number][] = [
    ['duel-0', '决斗', 'spade', 1],
    ['duel-1', '决斗', 'club', 1],
    ['leyou-0', '乐不思蜀', 'heart', 6],
    ['bingliang-0', '兵粮寸断', 'spade', 3],
    ['wuzhong-0', '无中生有', 'heart', 7],
    ['wuzhong-1', '无中生有', 'heart', 8],
    ['shunqian-0', '顺手牵羊', 'spade', 3],
    ['shunqian-1', '顺手牵羊', 'diamond', 3],
    ['shunqian-2', '顺手牵羊', 'club', 3],
    ['guohe-0', '过河拆桥', 'spade', 12],
    ['guohe-1', '过河拆桥', 'spade', 13],
    ['guohe-2', '过河拆桥', 'club', 12],
    ['wuxie-0', '无懈可击', 'heart', 13],
    ['wuxie-1', '无懈可击', 'club', 13],
    ['shuiyan-0', '水淹七军', 'spade', 2],
    ['nanman-0', '南蛮入侵', 'spade', 7],
    ['wanjian-0', '万箭齐发', 'heart', 1],
  ];
  tricks.forEach(([id, name, suit, num]) => {
    deck.push(makeCard(id, name, 'trick', suit, num, id.split('-')[0]));
  });

  // Equipment cards (7)
  const equips: [string, string, Suit, number, string][] = [
    ['zhuge-liannu', '诸葛连弩', 'spade', 1, 'weapon'],
    ['zhangba-shemao', '丈八蛇矛', 'spade', 12, 'weapon'],
    ['qinggang-jian', '青釭剑', 'spade', 6, 'weapon'],
    ['guanshi-fu', '贯石斧', 'diamond', 1, 'weapon'],
    ['hanbing-jian', '寒冰剑', 'spade', 2, 'weapon'],
    ['bagua-zhen', '八卦阵', 'club', 2, 'armor'],
    ['renwang-dun', '仁王盾', 'spade', 11, 'armor'],
  ];
  equips.forEach(([id, name, suit, num, subtype]) => {
    deck.push(makeCard(id, name, 'equip', suit, num, subtype));
  });

  return deck;
}

// ── Shuffle (Fisher-Yates) ────────────────────────────────────────────────────

export function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// ── Draw cards (handles pile exhaustion) ─────────────────────────────────────

export function drawCards(
  drawPile: Card[],
  count: number,
  discardPile: Card[] = [],
): { drawn: Card[]; remaining: Card[]; newDiscard: Card[] } {
  // If draw pile doesn't have enough cards, append reshuffled discard BELOW remaining draw pile
  let pile = [...drawPile];
  let discard = [...discardPile];

  if (pile.length < count && discard.length > 0) {
    const reshuffled = shuffle(discard);
    pile = [...pile, ...reshuffled];
    discard = [];
  }

  const drawn = pile.splice(0, count);
  return { drawn, remaining: pile, newDiscard: discard };
}
