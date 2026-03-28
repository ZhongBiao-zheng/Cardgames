import { describe, it, expect } from 'vitest';
import { pushResponse, resolveResponseStack, canRespond, whoRespondsNext } from './ResponseStack';
import type { GameContext } from './types';
import { createDeck } from './CardDeck';

function makeCtx(stack: GameContext['responseStack'] = []): GameContext {
  const deck = createDeck();
  const base = {
    drawPile: deck,
    discardPile: [],
    currentTurn: 'player' as const,
    turnNumber: 1,
    responseStack: stack,
    pendingEffect: null,
    selectedCard: null,
    selectedCards: [],
    lastPlayedCard: null,
    lastDiscardedCard: null,
    guanxingCards: null,
    pendingJudgeCard: null,
    pendingDeath: null,
    entrySkillAnnounce: null,
    forceTurnEnd: false,
    pendingDamage: null,
    guicaiActive: false,
    skipPlayPhase: false,
    skipDrawPhase: false,
    log: [],
  };
  const playerState = {
    identity: 'spy' as const,
    generals: ['guanyu', 'zhangfei', 'zhaoyun', 'sunquan'] as GameContext['player']['generals'],
    selectedGenerals: ['guanyu', 'zhangfei', 'zhaoyun'] as GameContext['player']['selectedGenerals'],
    currentGeneralIndex: 0,
    currentHp: 4,
    maxHp: 4,
    hand: [],
    weapon: null,
    armor: null,
    judgeArea: [],
    killCount: 0,
    extraKillUsed: false,
    zhihengUsed: false,
  };
  return { ...base, player: playerState, opponent: { ...playerState, identity: 'lord' as const } };
}

const wuxie = createDeck().find(c => c.id === 'wuxie-0')!;

describe('ResponseStack', () => {
  it('starts empty', () => {
    const ctx = makeCtx();
    expect(ctx.responseStack).toHaveLength(0);
  });

  it('pushResponse adds entry', () => {
    const ctx = makeCtx();
    const next = pushResponse(ctx, { card: wuxie, playedBy: 'player' });
    expect(next.responseStack).toHaveLength(1);
  });

  it('resolves odd stack as nullified', () => {
    const ctx = makeCtx([{ card: wuxie, playedBy: 'player' }]);
    const { nullified, ctx: resolved } = resolveResponseStack(ctx);
    expect(nullified).toBe(true);
    expect(resolved.responseStack).toHaveLength(0);
  });

  it('resolves even stack as not nullified', () => {
    const wuxie2 = createDeck().find(c => c.id === 'wuxie-1')!;
    const ctx = makeCtx([
      { card: wuxie, playedBy: 'player' },
      { card: wuxie2, playedBy: 'opponent' },
    ]);
    const { nullified } = resolveResponseStack(ctx);
    expect(nullified).toBe(false);
  });

  it('resolves empty stack as not nullified', () => {
    const { nullified } = resolveResponseStack(makeCtx());
    expect(nullified).toBe(false);
  });

  it('anti-loop: same player cannot respond twice in a row', () => {
    const ctx = makeCtx([{ card: wuxie, playedBy: 'player' }]);
    const next = pushResponse(ctx, { card: wuxie, playedBy: 'player' });
    expect(next.responseStack).toHaveLength(1); // not added
  });

  it('canRespond returns false for same player as last entry', () => {
    const ctx = makeCtx([{ card: wuxie, playedBy: 'player' }]);
    expect(canRespond(ctx, 'player')).toBe(false);
    expect(canRespond(ctx, 'opponent')).toBe(true);
  });

  it('whoRespondsNext returns opposite of last player', () => {
    const ctx = makeCtx([{ card: wuxie, playedBy: 'player' }]);
    expect(whoRespondsNext(ctx)).toBe('opponent');
  });

  it('whoRespondsNext returns null for empty stack', () => {
    expect(whoRespondsNext(makeCtx())).toBeNull();
  });
});
