import type { GameContext, Card, GeneralId } from '../engine/types';
import type { GameEvent } from '../engine/GameMachine';
import { GENERALS } from '../engine/generals';

const AI_DELAY_MS = 800;

function delay(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}

// ── Card helpers ──────────────────────────────────────────────────────────────

function hasCard(hand: Card[], subtype: string): Card | undefined {
  return hand.find(c => c.subtype === subtype);
}

function hasKill(hand: Card[], ctx: GameContext): Card | undefined {
  const general = GENERALS[ctx.opponent.selectedGenerals[ctx.opponent.currentGeneralIndex]];
  // 龙胆: dodge can be used as kill
  if (general?.id === 'zhaoyun') {
    return hand.find(c => c.subtype === 'kill' || c.subtype === 'dodge');
  }
  return hand.find(c => c.subtype === 'kill');
}

function hasDodge(hand: Card[], ctx: GameContext): Card | undefined {
  const general = GENERALS[ctx.opponent.selectedGenerals[ctx.opponent.currentGeneralIndex]];
  // 龙胆: kill can be used as dodge
  if (general?.id === 'zhaoyun') {
    return hand.find(c => c.subtype === 'dodge' || c.subtype === 'kill');
  }
  return hand.find(c => c.subtype === 'dodge');
}

function canUseKill(ctx: GameContext): boolean {
  const opp = ctx.opponent;
  const generalId = opp.selectedGenerals[opp.currentGeneralIndex] as GeneralId;
  const general = GENERALS[generalId];
  // 咆哮: unlimited kills
  if (general?.skills.some(s => s.id === 'paoxiao')) return true;
  // 陷阵: one extra kill
  if (general?.skills.some(s => s.id === 'xianzhen') && !opp.extraKillUsed && opp.killCount < 2) return true;
  return opp.killCount < 1;
}

// ── AI decision logic ─────────────────────────────────────────────────────────

export async function aiDecide(
  ctx: GameContext,
  send: (event: GameEvent) => void,
): Promise<void> {
  await delay(AI_DELAY_MS);

  const opp = ctx.opponent;
  const hand = opp.hand;

  // Priority 1: Use peach if HP is low (< 50%)
  if (opp.currentHp < opp.maxHp / 2) {
    const peach = hasCard(hand, 'peach');
    if (peach) {
      send({ type: 'PLAY_CARD', card: peach });
      return;
    }
  }

  // Priority 2: Use kill if available
  if (canUseKill(ctx)) {
    const kill = hasKill(hand, ctx);
    if (kill) {
      send({ type: 'PLAY_CARD', card: kill, target: 'player' });
      return;
    }
  }

  // Priority 3: Use trick cards
  const duel = hasCard(hand, 'duel');
  if (duel) {
    send({ type: 'PLAY_CARD', card: duel, target: 'player' });
    return;
  }

  const wuzhong = hasCard(hand, 'wuzhong');
  if (wuzhong) {
    send({ type: 'PLAY_CARD', card: wuzhong });
    return;
  }

  // Priority 4: End turn
  send({ type: 'END_TURN' });
}

// ── AI response to pending effects ───────────────────────────────────────────

export async function aiRespond(
  ctx: GameContext,
  send: (event: GameEvent) => void,
): Promise<void> {
  await delay(AI_DELAY_MS);

  const opp = ctx.opponent;
  const hand = opp.hand;
  const effect = ctx.pendingEffect;

  if (!effect) {
    send({ type: 'RESPOND_PASS' });
    return;
  }

  if (effect.type === 'kill') {
    const dodge = hasDodge(hand, ctx);
    if (dodge) {
      send({ type: 'RESPOND_DODGE', card: dodge });
      return;
    }
    // No dodge — take damage
    send({ type: 'RESPOND_PASS' });
    return;
  }

  if (effect.type === 'duel') {
    const kill = hasKill(hand, ctx);
    if (kill) {
      send({ type: 'RESPOND_KILL', card: kill });
      return;
    }
    send({ type: 'RESPOND_PASS' });
    return;
  }

  // Nullification: use if effect targets AI
  if (effect.target === 'opponent') {
    const wuxie = hasCard(hand, 'wuxie');
    if (wuxie) {
      send({ type: 'RESPOND_NULLIFY', card: wuxie });
      return;
    }
  }

  send({ type: 'RESPOND_PASS' });
}

// ── AI discard logic ──────────────────────────────────────────────────────────

export function aiChooseDiscard(ctx: GameContext): Card[] {
  const opp = ctx.opponent;
  const excess = opp.hand.length - opp.currentHp;
  if (excess <= 0) return [];

  // Discard lowest-priority cards: equips first, then tricks, then basic
  const sorted = [...opp.hand].sort((a, b) => {
    const priority = (c: Card) => {
      if (c.type === 'equip') return 0;
      if (c.type === 'trick') return 1;
      if (c.subtype === 'peach') return 3;
      if (c.subtype === 'dodge') return 2;
      return 1;
    };
    return priority(a) - priority(b);
  });

  return sorted.slice(0, excess);
}
