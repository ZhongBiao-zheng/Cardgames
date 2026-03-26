import { setup, assign, enqueueActions } from 'xstate';
import type { GameContext, PlayerState, Card, GeneralId } from './types';
import { createDeck, shuffle, drawCards } from './CardDeck';
import { GENERALS } from './generals';
import { pushResponse, resolveResponseStack } from './ResponseStack';

// ── Helper: build initial PlayerState ────────────────────────────────────────

function makePlayer(
  identity: PlayerState['identity'],
  selectedGenerals: GeneralId[],
): PlayerState {
  const firstGeneral = GENERALS[selectedGenerals[0]];
  return {
    identity,
    generals: selectedGenerals, // reuse as "all generals" for simplicity
    selectedGenerals,
    currentGeneralIndex: 0,
    currentHp: firstGeneral.maxHp,
    maxHp: firstGeneral.maxHp,
    hand: [],
    weapon: null,
    armor: null,
    judgeArea: [],
    killCount: 0,
    extraKillUsed: false,
  };
}

// ── Helper: deal initial hands ────────────────────────────────────────────────

function dealInitialHands(ctx: GameContext): GameContext {
  let { drawPile, discardPile } = ctx;
  let playerHand: Card[] = [];
  let opponentHand: Card[] = [];

  const r1 = drawCards(drawPile, 4, discardPile);
  playerHand = r1.drawn;
  drawPile = r1.remaining;
  discardPile = r1.newDiscard;

  const r2 = drawCards(drawPile, 4, discardPile);
  opponentHand = r2.drawn;
  drawPile = r2.remaining;
  discardPile = r2.newDiscard;

  return {
    ...ctx,
    drawPile,
    discardPile,
    player: { ...ctx.player, hand: playerHand },
    opponent: { ...ctx.opponent, hand: opponentHand },
  };
}

// ── Helper: draw N cards for a player ────────────────────────────────────────

function drawForPlayer(
  ctx: GameContext,
  who: 'player' | 'opponent',
  count: number,
): GameContext {
  const { drawn, remaining, newDiscard } = drawCards(ctx.drawPile, count, ctx.discardPile);
  const target = ctx[who];
  return {
    ...ctx,
    drawPile: remaining,
    discardPile: newDiscard,
    [who]: { ...target, hand: [...target.hand, ...drawn] },
    log: [...ctx.log, `${who === 'player' ? '玩家' : 'AI'} 摸了 ${drawn.length} 张牌`],
  };
}

// ── Helper: discard a card ────────────────────────────────────────────────────

function discardCard(ctx: GameContext, who: 'player' | 'opponent', card: Card): GameContext {
  const target = ctx[who];
  return {
    ...ctx,
    discardPile: [...ctx.discardPile, card],
    [who]: { ...target, hand: target.hand.filter(c => c.id !== card.id) },
  };
}

// ── Helper: apply damage ──────────────────────────────────────────────────────

function applyDamage(
  ctx: GameContext,
  who: 'player' | 'opponent',
  amount: number,
): GameContext {
  const target = ctx[who];
  const newHp = Math.max(0, target.currentHp - amount);
  return {
    ...ctx,
    [who]: { ...target, currentHp: newHp },
    log: [...ctx.log, `${who === 'player' ? '玩家' : 'AI'} 受到 ${amount} 点伤害（${newHp}/${target.maxHp}）`],
  };
}

// ── Helper: handle general death & replacement ────────────────────────────────

function handleGeneralDeath(ctx: GameContext, who: 'player' | 'opponent'): GameContext {
  const target = ctx[who];
  const nextIndex = target.currentGeneralIndex + 1;

  if (nextIndex >= target.selectedGenerals.length) {
    // All generals dead — game over handled by guard
    return ctx;
  }

  const nextGeneralId = target.selectedGenerals[nextIndex];
  const nextGeneral = GENERALS[nextGeneralId];

  // Discard all cards to discard pile
  const allCards = [
    ...target.hand,
    ...(target.weapon ? [target.weapon] : []),
    ...(target.armor ? [target.armor] : []),
    ...target.judgeArea,
  ];

  let newCtx: GameContext = {
    ...ctx,
    discardPile: [...ctx.discardPile, ...allCards],
    [who]: {
      ...target,
      currentGeneralIndex: nextIndex,
      currentHp: nextGeneral.maxHp,
      maxHp: nextGeneral.maxHp,
      hand: [],
      weapon: null,
      armor: null,
      judgeArea: [],
      killCount: 0,
    },
    log: [...ctx.log, `${who === 'player' ? '玩家' : 'AI'} 的 ${GENERALS[target.selectedGenerals[target.currentGeneralIndex]].name} 阵亡，${nextGeneral.name} 登场！`],
  };

  // Draw 4 cards for new general
  newCtx = drawForPlayer(newCtx, who, 4);

  return newCtx;
}

// ── Machine events ────────────────────────────────────────────────────────────

export type GameEvent =
  | { type: 'START_GAME'; playerGenerals: GeneralId[]; opponentGenerals: GeneralId[] }
  | { type: 'SELECT_CARD'; card: Card }
  | { type: 'DESELECT_CARD' }
  | { type: 'PLAY_CARD'; card: Card; target?: 'player' | 'opponent' }
  | { type: 'USE_SKILL'; skillId: string; target?: 'player' | 'opponent' }
  | { type: 'RESPOND_NULLIFY'; card: Card }
  | { type: 'RESPOND_PASS' }
  | { type: 'RESPOND_DODGE'; card: Card }
  | { type: 'RESPOND_KILL'; card: Card }
  | { type: 'END_TURN' }
  | { type: 'DISCARD_CARDS'; cards: Card[] }
  | { type: 'CONFIRM_GUANXING'; order: Card[] }
  | { type: 'CONFIRM_EQUIP'; card: Card }
  | { type: 'AI_ACTION' };

// ── Machine ───────────────────────────────────────────────────────────────────

export const gameMachine = setup({
  types: {
    context: {} as GameContext,
    events: {} as GameEvent,
  },
  guards: {
    isPlayerTurn: ({ context }) => context.currentTurn === 'player',
    isOpponentTurn: ({ context }) => context.currentTurn === 'opponent',
    hasJudgeCards: ({ context }) => {
      const active = context.currentTurn === 'player' ? context.player : context.opponent;
      return active.judgeArea.length > 0;
    },
    playerDead: ({ context }) => context.player.currentHp <= 0,
    opponentDead: ({ context }) => context.opponent.currentHp <= 0,
    playerAllDead: ({ context }) =>
      context.player.currentHp <= 0 &&
      context.player.currentGeneralIndex >= context.player.selectedGenerals.length - 1,
    opponentAllDead: ({ context }) =>
      context.opponent.currentHp <= 0 &&
      context.opponent.currentGeneralIndex >= context.opponent.selectedGenerals.length - 1,
    needsDiscard: ({ context }) => {
      const active = context.currentTurn === 'player' ? context.player : context.opponent;
      return active.hand.length > active.currentHp;
    },
    responseStackEmpty: ({ context }) => context.responseStack.length === 0,
    hasPendingEffect: ({ context }) => context.pendingEffect !== null,
  },
  actions: {
    initGame: assign(({ event }) => {
      if (event.type !== 'START_GAME') return {};
      const deck = shuffle(createDeck());
      let ctx: GameContext = {
        drawPile: deck,
        discardPile: [],
        player: makePlayer('spy', event.playerGenerals),
        opponent: makePlayer('lord', event.opponentGenerals),
        currentTurn: 'spy' as unknown as 'player', // spy goes first
        turnNumber: 1,
        responseStack: [],
        pendingEffect: null,
        selectedCard: null,
        log: ['游戏开始！'],
      };
      // Spy (player) goes first
      ctx = { ...ctx, currentTurn: 'player' as const };
      ctx = dealInitialHands(ctx);
      return ctx;
    }),

    drawPhaseCards: assign(({ context }) => {
      const who = context.currentTurn;
      // First turn: spy draws 1 instead of 2
      const count = context.turnNumber === 1 && who === 'player' ? 1 : 2;
      return drawForPlayer(context, who, count);
    }),

    selectCard: assign(({ context, event }) => {
      if (event.type !== 'SELECT_CARD') return {};
      return { ...context, selectedCard: event.card };
    }),

    deselectCard: assign(({ context }) => ({ ...context, selectedCard: null })),

    playKill: assign(({ context, event }) => {
      if (event.type !== 'PLAY_CARD') return {};
      const who = context.currentTurn;
      const target = who === 'player' ? 'opponent' : 'player';
      const newCtx = discardCard(context, who, event.card);
      return {
        ...newCtx,
        [who]: { ...newCtx[who], killCount: newCtx[who].killCount + 1 },
        pendingEffect: {
          type: 'kill' as const,
          source: who,
          target,
          card: event.card,
          damage: 1,
        },
        selectedCard: null,
        log: [...newCtx.log, `${who === 'player' ? '玩家' : 'AI'} 使用了【杀】`],
      };
    }),

    playPeach: assign(({ context, event }) => {
      if (event.type !== 'PLAY_CARD') return {};
      const who = context.currentTurn;
      const target = context[who];
      const newHp = Math.min(target.currentHp + 1, target.maxHp);
      const newCtx = discardCard(context, who, event.card);
      return {
        ...newCtx,
        [who]: { ...newCtx[who], currentHp: newHp },
        selectedCard: null,
        log: [...newCtx.log, `${who === 'player' ? '玩家' : 'AI'} 使用了【桃】，回复1点体力`],
      };
    }),

    respondDodge: assign(({ context, event }) => {
      if (event.type !== 'RESPOND_DODGE') return {};
      const who = context.currentTurn === 'player' ? 'opponent' : 'player';
      const newCtx = discardCard(context, who, event.card);
      return {
        ...newCtx,
        pendingEffect: null,
        log: [...newCtx.log, `${who === 'player' ? '玩家' : 'AI'} 打出了【闪】`],
      };
    }),

    applyKillDamage: assign(({ context }) => {
      if (!context.pendingEffect) return {};
      const { target, damage = 1 } = context.pendingEffect;
      let newCtx = applyDamage(context, target, damage);
      newCtx = { ...newCtx, pendingEffect: null };

      // Check for death
      if (newCtx[target].currentHp <= 0) {
        newCtx = handleGeneralDeath(newCtx, target);
      }
      return newCtx;
    }),

    respondNullify: assign(({ context, event }) => {
      if (event.type !== 'RESPOND_NULLIFY') return {};
      const who = context.currentTurn === 'player' ? 'opponent' : 'player';
      const newCtx = discardCard(context, who, event.card);
      return pushResponse(newCtx, { card: event.card, playedBy: who });
    }),

    resolveResponse: assign(({ context }) => {
      const { nullified, ctx } = resolveResponseStack(context);
      if (nullified) {
        return { ...ctx, pendingEffect: null, log: [...ctx.log, '【无懈可击】生效，效果被抵消'] };
      }
      return ctx;
    }),

    endTurn: assign(({ context }) => {
      const next: 'player' | 'opponent' = context.currentTurn === 'player' ? 'opponent' : 'player';
      const newTurn = next === 'player' ? context.turnNumber + 1 : context.turnNumber;
      const active = context[context.currentTurn];
      return {
        ...context,
        currentTurn: next,
        turnNumber: newTurn,
        [context.currentTurn]: { ...active, killCount: 0 },
        selectedCard: null,
        log: [...context.log, `--- 回合 ${newTurn} · ${next === 'player' ? '玩家' : 'AI'} 的回合 ---`],
      };
    }),

    discardSelected: assign(({ context, event }) => {
      if (event.type !== 'DISCARD_CARDS') return {};
      let newCtx = context;
      for (const card of event.cards) {
        newCtx = discardCard(newCtx, context.currentTurn, card);
      }
      return newCtx;
    }),

    addLog: enqueueActions(({ context, enqueue }, params: { msg: string }) => {
      enqueue.assign({ log: [...context.log, params.msg] });
    }),
  },
}).createMachine({
  id: 'sanguosha',
  initial: 'idle',
  context: {
    drawPile: [],
    discardPile: [],
    player: makePlayer('spy', ['guanyu', 'zhangfei', 'zhaoyun']),
    opponent: makePlayer('lord', ['caocao', 'lvbu', 'simayi']),
    currentTurn: 'player',
    turnNumber: 1,
    responseStack: [],
    pendingEffect: null,
    selectedCard: null,
    log: [],
  },
  states: {
    idle: {
      on: {
        START_GAME: {
          target: 'battle',
          actions: 'initGame',
        },
      },
    },

    battle: {
      initial: 'turnStart',
      states: {
        turnStart: {
          always: 'judgePhase',
        },

        judgePhase: {
          always: [
            { guard: 'hasJudgeCards', target: 'judgeResolving' },
            { target: 'drawPhase' },
          ],
        },

        judgeResolving: {
          // Auto-resolve judge cards (simplified: just discard them)
          entry: assign(({ context }) => {
            const who = context.currentTurn;
            const active = context[who];
            if (active.judgeArea.length === 0) return {};
            const judgeCard = active.judgeArea[0];
            // Draw a judge card from deck
            const { drawn, remaining, newDiscard } = drawCards(context.drawPile, 1, context.discardPile);
            const judgeResult = drawn[0];
            let passed = false;
            let newCtx = { ...context, drawPile: remaining, discardPile: newDiscard };

            if (judgeCard.subtype === 'leyou') {
              // 乐不思蜀: pass if red (heart/diamond)
              passed = judgeResult ? (judgeResult.suit === 'heart' || judgeResult.suit === 'diamond') : false;
            } else if (judgeCard.subtype === 'bingliang') {
              // 兵粮寸断: pass if not club
              passed = judgeResult ? judgeResult.suit !== 'club' : false;
            }

            // Discard judge card
            newCtx = {
              ...newCtx,
              discardPile: [...newCtx.discardPile, judgeCard, ...(judgeResult ? [judgeResult] : [])],
              [who]: {
                ...newCtx[who],
                judgeArea: newCtx[who].judgeArea.slice(1),
              },
              log: [...newCtx.log, `判定：${judgeCard.name} → ${judgeResult?.name ?? '无牌'} → ${passed ? '通过' : '失败'}`],
            };

            return newCtx;
          }),
          always: [
            { guard: 'hasJudgeCards', target: 'judgeResolving' },
            { target: 'drawPhase' },
          ],
        },

        drawPhase: {
          entry: 'drawPhaseCards',
          always: 'playPhase',
        },

        playPhase: {
          initial: 'idle',
          states: {
            idle: {
              on: {
                SELECT_CARD: { actions: 'selectCard' },
                DESELECT_CARD: { actions: 'deselectCard' },
                PLAY_CARD: [
                  {
                    guard: ({ event }) => event.card.subtype === 'kill',
                    target: 'waitingResponse',
                    actions: 'playKill',
                  },
                  {
                    guard: ({ event }) => event.card.subtype === 'peach',
                    actions: 'playPeach',
                  },
                  {
                    guard: ({ event }) => event.card.subtype === 'duel',
                    target: 'waitingResponse',
                    actions: assign(({ context, event }) => {
                      if (event.type !== 'PLAY_CARD') return {};
                      const who = context.currentTurn;
                      const target = who === 'player' ? 'opponent' : 'player';
                      const newCtx = discardCard(context, who, event.card);
                      return {
                        ...newCtx,
                        pendingEffect: { type: 'duel' as const, source: who, target, card: event.card },
                        selectedCard: null,
                        log: [...newCtx.log, `${who === 'player' ? '玩家' : 'AI'} 使用了【决斗】`],
                      };
                    }),
                  },
                ],
                USE_SKILL: { target: 'skillActivated' },
                END_TURN: '#sanguosha.battle.discardPhase',
                AI_ACTION: { target: '#sanguosha.battle.aiTurn' },
              },
            },

            waitingResponse: {
              on: {
                RESPOND_NULLIFY: { actions: 'respondNullify' },
                RESPOND_DODGE: {
                  target: 'idle',
                  actions: 'respondDodge',
                },
                RESPOND_KILL: {
                  // For duel: target responds with kill
                  actions: assign(({ context, event }) => {
                    if (event.type !== 'RESPOND_KILL') return {};
                    const who = context.pendingEffect?.target ?? 'opponent';
                    const newCtx = discardCard(context, who, event.card);
                    // Duel continues — source must now respond
                    return {
                      ...newCtx,
                      pendingEffect: newCtx.pendingEffect
                        ? { ...newCtx.pendingEffect, source: who, target: newCtx.pendingEffect.source }
                        : null,
                      log: [...newCtx.log, `${who === 'player' ? '玩家' : 'AI'} 打出了【杀】响应决斗`],
                    };
                  }),
                },
                RESPOND_PASS: {
                  target: 'resolving',
                  actions: 'resolveResponse',
                },
              },
            },

            resolving: {
              entry: 'applyKillDamage',
              always: [
                { guard: 'playerAllDead', target: '#sanguosha.gameOver' },
                { guard: 'opponentAllDead', target: '#sanguosha.gameOver' },
                { target: 'idle' },
              ],
            },

            skillActivated: {
              on: {
                END_TURN: '#sanguosha.battle.discardPhase',
                PLAY_CARD: { target: 'idle' },
              },
            },
          },
        },

        aiTurn: {
          // AI turn is handled externally by AIPlayer; this state just signals it
          on: {
            AI_ACTION: '#sanguosha.battle.discardPhase',
            END_TURN: '#sanguosha.battle.discardPhase',
          },
        },

        discardPhase: {
          always: [
            { guard: 'needsDiscard', target: 'waitingDiscard' },
            { target: 'turnEnd' },
          ],
        },

        waitingDiscard: {
          on: {
            DISCARD_CARDS: {
              target: 'turnEnd',
              actions: 'discardSelected',
            },
          },
        },

        turnEnd: {
          entry: 'endTurn',
          always: 'turnStart',
        },
      },
    },

    gameOver: {
      type: 'final',
    },
  },
});
