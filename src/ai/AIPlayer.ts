import type { GameContext, Card, GeneralId } from '../engine/types';
import type { GameEvent } from '../engine/GameMachine';
import { canNullifyPendingEffect, canUseHandOrEquipTrick } from '../engine/GameMachine';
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
  const oppGeneral = GENERALS[opp.selectedGenerals[opp.currentGeneralIndex]];

  // 奇袭: 甘宁 can use any black card as 过河拆桥
  const hasQixi = oppGeneral?.skills.some(s => s.id === 'qixi');
  if (hasQixi && canUseHandOrEquipTrick(ctx, 'opponent')) {
    const blackCard = hand.find(c => c.suit === 'spade' || c.suit === 'club');
    if (blackCard) {
      send({ type: 'QIXI_CARD', card: blackCard });
      return;
    }
  }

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

  const shunqian = hand.find(c => c.id.startsWith('shunqian'));
  if (shunqian && canUseHandOrEquipTrick(ctx, 'opponent')) {
    send({ type: 'PLAY_CARD', card: shunqian, target: 'player' });
    return;
  }

  const guohe = hand.find(c => c.id.startsWith('guohe'));
  if (guohe && canUseHandOrEquipTrick(ctx, 'opponent')) {
    send({ type: 'PLAY_CARD', card: guohe, target: 'player' });
    return;
  }

  const leyou = hand.find(c => c.id.startsWith('leyou'));
  if (leyou) {
    send({ type: 'PLAY_CARD', card: leyou, target: 'player' });
    return;
  }

  const bingliang = hand.find(c => c.id.startsWith('bingliang'));
  if (bingliang) {
    send({ type: 'PLAY_CARD', card: bingliang, target: 'player' });
    return;
  }

  const nanman = hand.find(c => c.id.startsWith('nanman'));
  if (nanman) {
    send({ type: 'PLAY_CARD', card: nanman, target: 'player' });
    return;
  }

  const wanjian = hand.find(c => c.id.startsWith('wanjian'));
  if (wanjian) {
    send({ type: 'PLAY_CARD', card: wanjian, target: 'player' });
    return;
  }

  // Priority 4: Equip weapons/armor
  const equip = hand.find(c => c.type === 'equip');
  if (equip) {
    send({ type: 'EQUIP_CARD', card: equip });
    return;
  }

  // Priority 5: End turn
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
  const general = GENERALS[opp.selectedGenerals[opp.currentGeneralIndex]];

  if (!effect) {
    send({ type: 'RESPOND_PASS' });
    return;
  }

  if (effect.type === 'kill' || effect.type === 'wanjian') {
    const dodgesNeeded = effect.dodgesRequired ?? 1;
    // 八卦阵: only try once (baguaUsed flag)
    if (opp.armor?.id === 'bagua-zhen' && !effect.baguaUsed && dodgesNeeded <= 1) {
      send({ type: 'BAGUA_FLIP' });
      return;
    }
    if (dodgesNeeded > 1) {
      // 无双: need 2 dodges at once
      const dodges = hand.filter(c => c.subtype === 'dodge' || (general?.skills.some(s => s.id === 'longdan') && c.subtype === 'kill'));
      if (dodges.length >= 2) {
        send({ type: 'RESPOND_DODGE_WUSHUANG', cards: [dodges[0], dodges[1]] });
        return;
      }
      send({ type: 'RESPOND_PASS' });
      return;
    }
    const dodge = hasDodge(hand, ctx);
    if (dodge) {
      send({ type: 'RESPOND_DODGE', card: dodge });
      return;
    }
    // Try 八卦阵 if equipped and not yet used
    if (opp.armor?.id === 'bagua-zhen' && !effect.baguaUsed) {
      send({ type: 'BAGUA_FLIP' });
      return;
    }
    send({ type: 'RESPOND_PASS' });
    return;
  }

  if (effect.type === 'nanman') {
    const kill = hasKill(hand, ctx);
    if (kill) {
      send({ type: 'RESPOND_KILL', card: kill });
      return;
    }
    // 龙胆: dodge works as kill
    const general = GENERALS[ctx.opponent.selectedGenerals[ctx.opponent.currentGeneralIndex]];
    if (general?.skills.some(s => s.id === 'longdan')) {
      const dodge = hand.find(c => c.subtype === 'dodge');
      if (dodge) { send({ type: 'RESPOND_KILL', card: dodge }); return; }
    }
    send({ type: 'RESPOND_PASS' });
    return;
  }

  if (effect.type === 'duel') {
    const killsNeeded = effect.killsRequired ?? 1;
    const kills = hand.filter(c => c.subtype === 'kill' || (general?.skills.some(s => s.id === 'longdan') && c.subtype === 'dodge'));
    if (killsNeeded > 1) {
      if (kills.length >= 2) {
        send({ type: 'RESPOND_KILL_WUSHUANG', cards: [kills[0], kills[1]] });
        return;
      }
      send({ type: 'RESPOND_PASS' });
      return;
    }
    const kill = kills[0];
    if (kill) {
      send({ type: 'RESPOND_KILL', card: kill });
      return;
    }
    send({ type: 'RESPOND_PASS' });
    return;
  }

  // Nullification: use if effect targets AI (player played a trick against AI)
  if (effect.target === 'opponent' && canNullifyPendingEffect(effect)) {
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
