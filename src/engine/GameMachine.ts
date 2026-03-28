import { setup, assign } from 'xstate';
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
    generals: selectedGenerals,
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
    zhihengUsed: false,
  };
}

function getCurrentGeneral(ctx: GameContext, who: 'player' | 'opponent') {
  return GENERALS[ctx[who].selectedGenerals[ctx[who].currentGeneralIndex]];
}

function hasSkill(ctx: GameContext, who: 'player' | 'opponent', skillId: string): boolean {
  return getCurrentGeneral(ctx, who)?.skills.some(skill => skill.id === skillId) ?? false;
}

function getDuelKillsRequired(ctx: GameContext, source: 'player' | 'opponent'): 1 | 2 {
  return hasSkill(ctx, source, 'wushuang') ? 2 : 1;
}

function hasHandOrEquip(state: PlayerState): boolean {
  return !!(state.weapon || state.armor || state.hand.length > 0);
}

export function canNullifyPendingEffect(effect: GameContext['pendingEffect']): boolean {
  if (!effect) return false;
  if (effect.card.type !== 'trick') return false;
  return effect.card.subtype === effect.type;
}

export function canUseHandOrEquipTrick(ctx: GameContext, source: 'player' | 'opponent'): boolean {
  const target: 'player' | 'opponent' = source === 'player' ? 'opponent' : 'player';
  return hasHandOrEquip(ctx[target]);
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

  // Check for entry skills on the new general
  const entrySkill = nextGeneral.skills.find(s => s.type === 'entry');
  if (entrySkill) {
    const announceText = entrySkill.id === 'dengchang'
      ? `${nextGeneral.name}【登场技】`
      : `${nextGeneral.name}【${entrySkill.name}】`;
    newCtx = { ...newCtx, entrySkillAnnounce: announceText };
    // Apply entry skill effects
    if (entrySkill.id === 'dengchang') {
      // 貂蝉登场技: if opponent's turn, force current turn to end immediately
      if (newCtx.currentTurn !== who) {
        newCtx = {
          ...newCtx,
          forceTurnEnd: true,
          log: [...newCtx.log, `貂蝉【登场技】：对手回合立即结束！`],
        };
      }
    } else if (entrySkill.id === 'yijue') {
      // 关羽登场技: treat as 水淹七军
      const oppWho: 'player' | 'opponent' = who === 'player' ? 'opponent' : 'player';
      const oppState = newCtx[oppWho];
      const hasEquip = !!(oppState.weapon || oppState.armor);
      if (!hasEquip) {
        newCtx = applyDamage(newCtx, oppWho, 1);
        newCtx = { ...newCtx, log: [...newCtx.log, `关羽【义绝】登场技：水淹七军，AI无装备受1点伤害`] };
      } else {
        // AI/player discards weapon first
        if (oppState.weapon) {
          newCtx = { ...newCtx, [oppWho]: { ...newCtx[oppWho], weapon: null }, discardPile: [...newCtx.discardPile, oppState.weapon] };
          newCtx = { ...newCtx, log: [...newCtx.log, `关羽【义绝】登场技：水淹七军，弃置【${oppState.weapon.name}】`] };
        } else if (oppState.armor) {
          newCtx = { ...newCtx, [oppWho]: { ...newCtx[oppWho], armor: null }, discardPile: [...newCtx.discardPile, oppState.armor] };
          newCtx = { ...newCtx, log: [...newCtx.log, `关羽【义绝】登场技：水淹七军，弃置【${oppState.armor.name}】`] };
        }
      }
    }
  }

  return newCtx;
}

// ── Helper: equip a card ──────────────────────────────────────────────────────

function equipCard(ctx: GameContext, who: 'player' | 'opponent', card: Card): GameContext {
  const target = ctx[who];
  const slot = card.subtype === 'armor' ? 'armor' : 'weapon';
  // Replace existing equip (goes to discard)
  const oldEquip = target[slot];
  const newDiscard = oldEquip ? [...ctx.discardPile, oldEquip] : ctx.discardPile;
  // Remove from hand
  const newHand = target.hand.filter(c => c.id !== card.id);
  return {
    ...ctx,
    discardPile: newDiscard,
    [who]: { ...target, hand: newHand, [slot]: card },
    log: [...ctx.log, `${who === 'player' ? '玩家' : 'AI'} 装备了【${card.name}】`],
  };
}

// ── Helper: apply trick card effects ─────────────────────────────────────────

// 顺手牵羊: set up pending effect for player to choose which card to steal
function setupShunqian(ctx: GameContext, source: 'player' | 'opponent', card: Card): GameContext {
  const target: 'player' | 'opponent' = source === 'player' ? 'opponent' : 'player';
  let newCtx = discardCard(ctx, source, card);
  const targetState = newCtx[target];
  const hasCards = hasHandOrEquip(targetState);

  if (source === 'opponent') {
    // AI auto-steals: prefer equip, then random hand card
    if (!hasCards) {
      return { ...newCtx, selectedCard: null, lastPlayedCard: card, log: [...newCtx.log, `AI 用【顺手牵羊】但对手没有可夺取的牌`] };
    }
    let stolen: Card | null = null;
    if (targetState.weapon) {
      stolen = targetState.weapon;
      newCtx = { ...newCtx, [target]: { ...newCtx[target], weapon: null } };
    } else if (targetState.armor) {
      stolen = targetState.armor;
      newCtx = { ...newCtx, [target]: { ...newCtx[target], armor: null } };
    } else if (targetState.hand.length > 0) {
      const idx = Math.floor(Math.random() * targetState.hand.length);
      stolen = targetState.hand[idx];
      newCtx = { ...newCtx, [target]: { ...newCtx[target], hand: newCtx[target].hand.filter(c => c.id !== stolen!.id) } };
    }
    if (stolen) {
      newCtx = { ...newCtx, [source]: { ...newCtx[source], hand: [...newCtx[source].hand, stolen] } };
      return { ...newCtx, selectedCard: null, lastPlayedCard: card, log: [...newCtx.log, `AI 用【顺手牵羊】夺取了【${stolen.name}】`] };
    }
    return { ...newCtx, selectedCard: null, lastPlayedCard: card };
  }
  // Player: if no cards to steal, just discard the trick with no effect
  if (!hasCards) {
    return { ...newCtx, selectedCard: null, lastPlayedCard: card, log: [...newCtx.log, `【顺手牵羊】：对手没有可夺取的牌`] };
  }
  // Player: set up pending effect for interactive choice
  return {
    ...newCtx,
    selectedCard: null,
    lastPlayedCard: card,
    pendingEffect: { type: 'shunqian' as const, source, target, card, awaitingPlayerChoice: true },
    log: [...newCtx.log, `玩家使用了【顺手牵羊】，请选择要夺取的牌`],
  };
}

// 过河拆桥: set up pending effect for player to choose which card to discard
function setupGuohe(ctx: GameContext, source: 'player' | 'opponent', card: Card): GameContext {
  const target: 'player' | 'opponent' = source === 'player' ? 'opponent' : 'player';
  let newCtx = discardCard(ctx, source, card);
  const targetState = newCtx[target];
  const hasCards = hasHandOrEquip(targetState);

  if (source === 'opponent') {
    // AI auto-discards: prefer equip, then random hand card
    if (!hasCards) {
      return { ...newCtx, selectedCard: null, lastPlayedCard: card, log: [...newCtx.log, `AI 用【过河拆桥】但对手没有可弃置的牌`] };
    }
    let discarded: Card | null = null;
    if (targetState.weapon) {
      discarded = targetState.weapon;
      newCtx = { ...newCtx, [target]: { ...newCtx[target], weapon: null }, discardPile: [...newCtx.discardPile, discarded] };
    } else if (targetState.armor) {
      discarded = targetState.armor;
      newCtx = { ...newCtx, [target]: { ...newCtx[target], armor: null }, discardPile: [...newCtx.discardPile, discarded] };
    } else if (targetState.hand.length > 0) {
      const idx = Math.floor(Math.random() * targetState.hand.length);
      discarded = targetState.hand[idx];
      newCtx = { ...newCtx, [target]: { ...newCtx[target], hand: newCtx[target].hand.filter(c => c.id !== discarded!.id) }, discardPile: [...newCtx.discardPile, discarded] };
    }
    const msg = discarded ? `AI 用【过河拆桥】弃置了【${discarded.name}】` : `【过河拆桥】：对手没有可弃置的牌`;
    return { ...newCtx, selectedCard: null, lastPlayedCard: card, lastDiscardedCard: discarded, log: [...newCtx.log, msg] };
  }
  // Player: if no cards to discard, just discard the trick with no effect
  if (!hasCards) {
    return { ...newCtx, selectedCard: null, lastPlayedCard: card, log: [...newCtx.log, `【过河拆桥】：对手没有可弃置的牌`] };
  }
  return {
    ...newCtx,
    selectedCard: null,
    lastPlayedCard: card,
    pendingEffect: { type: 'guohe' as const, source, target, card, awaitingPlayerChoice: true },
    log: [...newCtx.log, `玩家使用了【过河拆桥】，请选择要弃置的牌`],
  };
}

// 无中生有: draw 2 cards
function applyWuzhong(ctx: GameContext, source: 'player' | 'opponent', card: Card): GameContext {
  let newCtx = discardCard(ctx, source, card);
  newCtx = drawForPlayer(newCtx, source, 2);
  return { ...newCtx, selectedCard: null, lastPlayedCard: card, log: [...newCtx.log, `${source === 'player' ? '玩家' : 'AI'} 用【无中生有】摸了2张牌`] };
}

// 水淹七军: target must choose one equip to discard, or take 1 damage
function setupShuiyan(ctx: GameContext, source: 'player' | 'opponent', card: Card): GameContext {
  const target: 'player' | 'opponent' = source === 'player' ? 'opponent' : 'player';
  let newCtx = discardCard(ctx, source, card);
  const targetState = newCtx[target];
  const hasEquip = !!(targetState.weapon || targetState.armor);

  if (source === 'opponent') {
    // AI is source, player is target — player must respond interactively
    return {
      ...newCtx,
      selectedCard: null,
      lastPlayedCard: card,
      pendingEffect: { type: 'shuiyan' as const, source, target, card, damage: 1, awaitingShuiyanChoice: true },
      log: [...newCtx.log, `AI 使用了【水淹七军】，请选择弃置一件装备或受1点伤害`],
    };
  }
  // Player is source, AI is target
  if (!hasEquip) {
    // No equip: AI takes 1 damage
    newCtx = applyDamage(newCtx, target, 1);
    if (newCtx[target].currentHp <= 0) newCtx = handleGeneralDeath(newCtx, target);
    return { ...newCtx, selectedCard: null, lastPlayedCard: card, log: [...newCtx.log, `【水淹七军】：AI 无装备，受1点伤害`] };
  }
  // AI has equip: AI discards one (prefer weapon)
  let discarded: Card | null = null;
  if (targetState.weapon) {
    discarded = targetState.weapon;
    newCtx = { ...newCtx, [target]: { ...newCtx[target], weapon: null }, discardPile: [...newCtx.discardPile, discarded] };
  } else if (targetState.armor) {
    discarded = targetState.armor;
    newCtx = { ...newCtx, [target]: { ...newCtx[target], armor: null }, discardPile: [...newCtx.discardPile, discarded] };
  }
  return { ...newCtx, selectedCard: null, lastPlayedCard: card, log: [...newCtx.log, `【水淹七军】：AI 弃置了【${discarded?.name}】`] };
}

function resolveJudgeFlip(
  context: GameContext,
  who: 'player' | 'opponent',
  judgeCard: Card,
  flipped: Card,
  remaining: Card[],
  newDiscard: Card[],
): GameContext {
  const isRed = flipped.suit === 'heart' || flipped.suit === 'diamond';
  const isClub = flipped.suit === 'club';
  let newCtx: GameContext = {
    ...context,
    drawPile: remaining,
    discardPile: [...newDiscard, flipped, judgeCard],
    lastPlayedCard: flipped,
    pendingJudgeCard: null,
    [who]: { ...context[who], judgeArea: context[who].judgeArea.slice(1) },
  };

  if (judgeCard.id.startsWith('leyou')) {
    if (!isRed) newCtx = { ...newCtx, skipPlayPhase: true };
    return {
      ...newCtx,
      log: [...newCtx.log, `【乐不思蜀】判定：${flipped.name}（${isRed ? '红色，正常出牌' : '黑色，跳过出牌阶段'}）`],
    };
  }

  if (judgeCard.id.startsWith('bingliang')) {
    if (isClub) newCtx = { ...newCtx, skipDrawPhase: true };
    return {
      ...newCtx,
      log: [...newCtx.log, `【兵粮寸断】判定：${flipped.name}（${isClub ? '梅花，跳过摸牌阶段' : '非梅花，正常摸牌'}）`],
    };
  }

  return newCtx;
}

// ── Machine events ────────────────────────────────────────────────────────────

export type GameEvent =
  | { type: 'START_GAME'; playerGenerals: GeneralId[]; opponentGenerals: GeneralId[]; playerGoesFirst?: boolean }
  | { type: 'SELECT_CARD'; card: Card }
  | { type: 'DESELECT_CARD' }
  | { type: 'PLAY_CARD'; card: Card; target?: 'player' | 'opponent' }
  | { type: 'EQUIP_CARD'; card: Card }
  | { type: 'USE_SKILL'; skillId: string; target?: 'player' | 'opponent' }
  | { type: 'TIANWEI_ACTIVATE'; discardCard: Card }
  | { type: 'TIANWEI_SKIP' }
  | { type: 'CHOOSE_TRICK_TARGET'; targetCard: Card }  // player picks which card to steal/discard/equip-discard
  | { type: 'RESPOND_NULLIFY'; card: Card }
  | { type: 'RESPOND_PASS' }
  | { type: 'RESPOND_DODGE'; card: Card }
  | { type: 'RESPOND_KILL'; card: Card }
  | { type: 'RESPOND_KILL_WUSHUANG'; cards: [Card, Card] }
  | { type: 'END_TURN' }
  | { type: 'DISCARD_CARDS'; cards: Card[] }
  | { type: 'AI_ACTION' }
  | { type: 'GUANXING_ACTIVATE' }
  | { type: 'GUANXING_SKIP' }
  | { type: 'GUANXING_CONFIRM'; topCards: Card[]; bottomCards: Card[] }
  | { type: 'PLAY_ZHANGBA'; cards: [Card, Card] }  // 丈八蛇矛: 2 cards as kill
  | { type: 'BAGUA_FLIP' }
  | { type: 'JUDGE_FLIP' }  // flip top card for judge resolution
  | { type: 'LIJIAN_DISCARD'; card: Card }  // 貂蝉离间: discard a card to trigger duel
  | { type: 'RESPOND_DODGE_WUSHUANG'; cards: [Card, Card] }  // 无双: respond with 2 dodges at once
  | { type: 'USE_ZHIHENG'; cards: Card[] }
  | { type: 'USE_PEACH_RESCUE'; card: Card }  // 濒死救援: use peach to survive
  | { type: 'SKIP_PEACH_RESCUE' }             // 濒死救援: decline peach, general dies
  | { type: 'QIXI_CARD'; card: Card }         // 甘宁奇袭: use black card as 过河拆桥
  | { type: 'WUSHENG_KILL'; card: Card }      // 关羽武圣: use red card as 杀
  | { type: 'JUSHOU_DISCARD'; card: Card }    // 张飞据守: discard to negate damage
  | { type: 'JUSHOU_SKIP' }                   // 张飞据守: take the damage
  | { type: 'GUICAI_REPLACE'; card: Card }    // 司马懿鬼才: replace judge card
  | { type: 'GUICAI_SKIP' }                   // 司马懿鬼才: skip replacement
  | { type: 'CLEAR_ENTRY_SKILL' };

// ── Machine ───────────────────────────────────────────────────────────────────

export const gameMachine = setup({
  types: {
    context: {} as GameContext,
    events: {} as GameEvent,
  },
  guards: {
    isPlayerTurn: ({ context }) => context.currentTurn === 'player',
    isOpponentTurn: ({ context }) => context.currentTurn === 'opponent',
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
  },
  actions: {
    initGame: assign(({ event }) => {
      if (event.type !== 'START_GAME') return {};
      const deck = shuffle(createDeck());
      const firstTurn: 'player' | 'opponent' = event.playerGoesFirst !== false ? 'player' : 'opponent';
      // lord picks generals first; spy goes first in battle
      const playerIdentity: PlayerState['identity'] = firstTurn === 'player' ? 'spy' : 'lord';
      const opponentIdentity: PlayerState['identity'] = firstTurn === 'player' ? 'lord' : 'spy';
      let ctx: GameContext = {
        drawPile: deck,
        discardPile: [],
        player: makePlayer(playerIdentity, event.playerGenerals),
        opponent: makePlayer(opponentIdentity, event.opponentGenerals),
        currentTurn: firstTurn,
        turnNumber: 1,
        responseStack: [],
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
        log: [`游戏开始！${firstTurn === 'player' ? '你' : 'AI'}先手`],
      };
      ctx = dealInitialHands(ctx);
      return ctx;
    }),

    clearEntrySkill: assign(({ context }) => ({ ...context, entrySkillAnnounce: null })),

    drawPhaseCards: assign(({ context }) => {
      const who = context.currentTurn;
      const active = context[who];
      // Spy draws 1 on their first turn (turn 1 if spy goes first, turn 2 if lord goes first)
      const isSpy = active.identity === 'spy';
      const count = isSpy && context.turnNumber === 1 ? 1 : 2;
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
      const hasWushuang = hasSkill(context, who, 'wushuang');
      // 青釭剑: target cannot dodge
      const hasQinggang = newCtx[who].weapon?.id === 'qinggang-jian';
      return {
        ...newCtx,
        [who]: {
          ...newCtx[who],
          killCount: newCtx[who].killCount + 1,
        },
        pendingEffect: {
          type: 'kill' as const,
          source: who,
          target,
          card: event.card,
          damage: 1,
          dodgesRequired: hasWushuang ? 2 : 1,
          // 青釭剑: blocks dodge cards but NOT 八卦阵
          qingangActive: hasQinggang ? true : undefined,
        },
        selectedCard: null,
        lastPlayedCard: event.card,
        log: [...newCtx.log, `${who === 'player' ? '玩家' : 'AI'} 使用了【杀】${hasWushuang ? '（无双：需2张闪）' : ''}${hasQinggang ? '（青釭剑：不能出闪）' : ''}`],
      };
    }),

    // 关羽武圣: use any red card as 杀
    playWushengKill: assign(({ context, event }) => {
      if (event.type !== 'WUSHENG_KILL') return {};
      const who = context.currentTurn;
      const target = who === 'player' ? 'opponent' : 'player';
      const newCtx = discardCard(context, who, event.card);
      const hasWushuang = hasSkill(context, who, 'wushuang');
      const hasQinggang = newCtx[who].weapon?.id === 'qinggang-jian';
      return {
        ...newCtx,
        [who]: {
          ...newCtx[who],
          killCount: newCtx[who].killCount + 1,
        },
        pendingEffect: {
          type: 'kill' as const,
          source: who,
          target,
          card: event.card,
          damage: 1,
          dodgesRequired: hasWushuang ? 2 : 1,
          qingangActive: hasQinggang ? true : undefined,
        },
        selectedCard: null,
        lastPlayedCard: event.card,
        log: [...newCtx.log, `玩家【武圣】：将红色牌当【杀】使用${hasWushuang ? '（无双：需2张闪）' : ''}${hasQinggang ? '（青釭剑：不能出闪）' : ''}`],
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
        lastPlayedCard: event.card,
        log: [...newCtx.log, `${who === 'player' ? '玩家' : 'AI'} 使用了【桃】，回复1点体力`],
      };
    }),

    respondDodge: assign(({ context, event }) => {
      if (event.type !== 'RESPOND_DODGE') return {};
      // The responder is the target of the pending effect
      const who = context.pendingEffect?.target ?? (context.currentTurn === 'player' ? 'opponent' : 'player');
      const newCtx = discardCard(context, who, event.card);
      return {
        ...newCtx,
        pendingEffect: null,
        lastPlayedCard: event.card,
        log: [...newCtx.log, `${who === 'player' ? '玩家' : 'AI'} 打出了【闪】，躲避了攻击`],
      };
    }),

    applyKillDamage: assign(({ context }) => {
      if (!context.pendingEffect) return {};
      const { type, target, card } = context.pendingEffect;
      let { damage = 1 } = context.pendingEffect;
      const targetState = context[target];

      // Judge cards: add to target's judgeArea
      if (type === 'leyou' || type === 'bingliang') {
        return {
          ...context,
          [target]: { ...targetState, judgeArea: [...targetState.judgeArea, card] },
          pendingEffect: null,
          log: [...context.log, `【${card.name}】放入${target === 'player' ? '玩家' : 'AI'}的判定区`],
        };
      }

      // 仁王盾: blocks black-suit kills (spade/club)
      if (
        targetState.armor?.id === 'renwang-dun' &&
        card.subtype === 'kill' &&
        (card.suit === 'spade' || card.suit === 'club')
      ) {
        return {
          ...context,
          pendingEffect: null,
          log: [...context.log, `【仁王盾】格挡了黑色【杀】！`],
        };
      }

      let newCtx = applyDamage(context, target, damage);
      newCtx = { ...newCtx, pendingEffect: null };

      // 司马懿反馈: when 司马懿 takes damage, the damage card goes to his hand (not discard)
      const targetGeneral = getCurrentGeneral(context, target);
      const hasFankui = targetGeneral?.skills.some(s => s.id === 'fankui');
      if (hasFankui && (card.subtype === 'kill' || card.type === 'trick')) {
        // Move the damage card from discard pile to target's hand
        newCtx = {
          ...newCtx,
          discardPile: newCtx.discardPile.filter(c => c.id !== card.id),
          [target]: { ...newCtx[target], hand: [...newCtx[target].hand, card] },
          log: [...newCtx.log, `司马懿【反馈】：获得了【${card.name}】`],
        };
      }

      // Check for death — if dying player has a peach, offer rescue
      if (newCtx[target].currentHp <= 0) {
        const hasPeach = newCtx[target].hand.some(c => c.subtype === 'peach');
        if (hasPeach && target === 'player') {
          // Player can use peach to survive
          return { ...newCtx, pendingDeath: 'player' as const };
        }
        // AI auto-uses peach if available
        if (hasPeach && target === 'opponent') {
          const peach = newCtx[target].hand.find(c => c.subtype === 'peach')!;
          newCtx = discardCard(newCtx, 'opponent', peach);
          newCtx = { ...newCtx, [target]: { ...newCtx[target], currentHp: 1 }, log: [...newCtx.log, `AI 使用【桃】濒死救援，回复1点体力`] };
          return newCtx;
        }
        newCtx = handleGeneralDeath(newCtx, target);
      }
      return newCtx;
    }),

    respondNullify: assign(({ context, event }) => {
      if (event.type !== 'RESPOND_NULLIFY') return {};
      const who = context.currentTurn === 'player' ? 'opponent' : 'player';
      const newCtx = discardCard(context, who, event.card);
      return { ...pushResponse(newCtx, { card: event.card, playedBy: who }), lastPlayedCard: event.card };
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
        [context.currentTurn]: { ...active, killCount: 0, zhihengUsed: false, extraKillUsed: false },
        selectedCard: null,
        lastPlayedCard: null,
        lastDiscardedCard: null,
        forceTurnEnd: false,
        skipPlayPhase: false,
        skipDrawPhase: false,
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
  },
}).createMachine({
  id: 'sanguosha',
  initial: 'idle',
  on: {
    CLEAR_ENTRY_SKILL: {
      actions: 'clearEntrySkill',
    },
  },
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

        // Process judge cards (乐不思蜀, 兵粮寸断) at start of turn
        judgePhase: {
          always: [
            {
              // Has judge cards and no pending judge — set up next judge card
              guard: ({ context }) =>
                context[context.currentTurn].judgeArea.length > 0 && !context.pendingJudgeCard,
              actions: assign(({ context }) => {
                const who = context.currentTurn;
                const judgeCard = context[who].judgeArea[0];
                return {
                  ...context,
                  pendingJudgeCard: judgeCard,
                  log: [...context.log, `【${judgeCard.name}】开始判定`],
                };
              }),
              target: 'judgePhase',
            },
            // Player's 鬼才 can intervene on ANY judge (player's or opponent's turn) — check BEFORE AI auto-flip
            {
              guard: ({ context }) => {
                if (!context.pendingJudgeCard) return false;
                const playerGeneral = GENERALS[context.player.selectedGenerals[context.player.currentGeneralIndex]];
                const hasGuicai = playerGeneral?.skills.some(s => s.id === 'guicai');
                return hasGuicai && context.player.hand.length > 0 && !context.guicaiActive;
              },
              actions: assign(({ context }) => ({ ...context, guicaiActive: true })),
              target: '#sanguosha.battle.playPhase.guicaiPrompt',
            },
            {
              // Both player and AI use the same visible flip flow.
              guard: ({ context }) => !!context.pendingJudgeCard,
              target: 'judgeWaitFlip',
            },
            { target: 'guanxingCheck' },
          ],
        },

        // Wait for a visible judge flip. Player clicks manually; AI auto-triggers the same event from UI.
        judgeWaitFlip: {
          on: {
            JUDGE_FLIP: {
              target: 'judgePhase',
              actions: assign(({ context }) => {
                const who = context.currentTurn;
                const judgeCard = context.pendingJudgeCard!;
                if (!judgeCard) return context;
                const { drawn, remaining, newDiscard } = drawCards(context.drawPile, 1, context.discardPile);
                const flipped = drawn[0];
                if (!flipped) return { ...context, pendingJudgeCard: null };
                return resolveJudgeFlip(context, who, judgeCard, flipped, remaining, newDiscard);
              }),
            },
          },
        },

        // Check if current player has 观星 skill
        guanxingCheck: {
          always: [
            {
              guard: ({ context }) => {
                if (context.currentTurn !== 'player') return false;
                const general = GENERALS[context.player.selectedGenerals[context.player.currentGeneralIndex]];
                return general?.skills.some(s => s.id === 'guanxing') ?? false;
              },
              target: 'guanxingAsk',
            },
            { target: 'bingliangCheck' },
          ],
        },

        // Step 1: Ask player if they want to activate 观星 (don't reveal cards yet)
        guanxingAsk: {
          on: {
            GUANXING_ACTIVATE: {
              target: 'guanxingPrompt',
              actions: assign(({ context }) => {
                const top2 = context.drawPile.slice(0, 2);
                return { ...context, guanxingCards: top2 };
              }),
            },
            GUANXING_SKIP: { target: 'bingliangCheck' },
          },
        },

        // Step 2: Show top 2 cards; player selects which to put on top, rest go to bottom
        guanxingPrompt: {
          on: {
            GUANXING_SKIP: {
              target: 'bingliangCheck',
              actions: assign(({ context }) => ({ ...context, guanxingCards: null })),
            },
            GUANXING_CONFIRM: {
              target: 'bingliangCheck',
              actions: assign(({ context, event }) => {
                if (event.type !== 'GUANXING_CONFIRM') return {};
                // topCards go to top of draw pile, bottomCards go to bottom
                const rest = context.drawPile.slice(2);
                const newDrawPile = [...event.topCards, ...rest, ...event.bottomCards];
                return {
                  ...context,
                  drawPile: newDrawPile,
                  guanxingCards: null,
                  log: [...context.log, `诸葛亮【观星】：${event.topCards.length}张置顶，${event.bottomCards.length}张置底`],
                };
              }),
            },
          },
        },

        // Check if current player should skip draw phase (兵粮寸断 judge failed)
        bingliangCheck: {
          always: [
            {
              guard: ({ context }) => context.skipDrawPhase,
              target: 'playPhase',
              actions: assign(({ context }) => ({
                ...context,
                skipDrawPhase: false,
              })),
            },
            { target: 'drawPhase' },
          ],
        },

        drawPhase: {
          entry: 'drawPhaseCards',
          always: 'playPhase',
        },

        playPhase: {
          always: [
            {
              guard: ({ context }) => context.forceTurnEnd,
              target: '#sanguosha.battle.turnEnd',
            },
          ],
          initial: 'playPhaseCheck',
          states: {
            // Check if play phase should be skipped (乐不思蜀 judge failed)
            playPhaseCheck: {
              always: [
                {
                  guard: ({ context }) => context.skipPlayPhase,
                  target: '#sanguosha.battle.discardPhase',
                  actions: assign(({ context }) => ({
                    ...context,
                    skipPlayPhase: false,
                    log: [...context.log, `【乐不思蜀】：${context.currentTurn === 'player' ? '玩家' : 'AI'} 跳过出牌阶段！`],
                  })),
                },
                { target: 'idle' },
              ],
            },
            idle: {
              on: {
                SELECT_CARD: { actions: 'selectCard' },
                DESELECT_CARD: { actions: 'deselectCard' },
                EQUIP_CARD: {
                  actions: assign(({ context, event }) => {
                    if (event.type !== 'EQUIP_CARD') return {};
                    return { ...equipCard(context, context.currentTurn, event.card), selectedCard: null };
                  }),
                },
                PLAY_CARD: [
                  {
                    guard: ({ event, context }) => {
                      const who = context.currentTurn;
                      const isKill = event.card.subtype === 'kill';
                      const isDodgeAsKill = event.card.subtype === 'dodge' && hasSkill(context, who, 'longdan');
                      if (!isKill && !isDodgeAsKill) return false;
                      const active = context[who];
                      const hasLiannu = active.weapon?.id === 'zhuge-liannu';
                      const hasPaoxiao = hasSkill(context, who, 'paoxiao');
                      if (hasLiannu || hasPaoxiao) return true;
                      if (active.killCount < 1) return true;
                      return false;
                    },
                    target: 'waitingResponse',
                    actions: 'playKill',
                  },
                  {
                    guard: ({ event }) => event.card.subtype === 'peach',
                    actions: 'playPeach',
                  },
                  {
                    guard: ({ event }) => event.card.subtype === 'duel',
                    target: 'trickNullifyCheck',
                    actions: assign(({ context, event }) => {
                      if (event.type !== 'PLAY_CARD') return {};
                      const who = context.currentTurn;
                      const target = who === 'player' ? 'opponent' : 'player';
                      const newCtx = discardCard(context, who, event.card);
                      return {
                        ...newCtx,
                        pendingEffect: {
                          type: 'duel' as const,
                          source: who,
                          target,
                          card: event.card,
                          killsRequired: getDuelKillsRequired(context, who),
                        },
                        selectedCard: null,
                        lastPlayedCard: event.card,
                        log: [...newCtx.log, `${who === 'player' ? '玩家' : 'AI'} 使用了【决斗】${getDuelKillsRequired(context, who) > 1 ? '（无双：对手需出2张杀）' : ''}`],
                      };
                    }),
                  },
                  // 顺手牵羊
                  {
                    guard: ({ event, context }) =>
                      (event.card.subtype === 'shunqian' || event.card.id.startsWith('shunqian')) &&
                      canUseHandOrEquipTrick(context, context.currentTurn),
                    target: 'trickNullifyCheck',
                    actions: assign(({ context, event }) => {
                      if (event.type !== 'PLAY_CARD') return {};
                      return setupShunqian(context, context.currentTurn, event.card);
                    }),
                  },
                  // 过河拆桥
                  {
                    guard: ({ event, context }) =>
                      (event.card.subtype === 'guohe' || event.card.id.startsWith('guohe')) &&
                      canUseHandOrEquipTrick(context, context.currentTurn),
                    target: 'trickNullifyCheck',
                    actions: assign(({ context, event }) => {
                      if (event.type !== 'PLAY_CARD') return {};
                      return setupGuohe(context, context.currentTurn, event.card);
                    }),
                  },
                  // 无中生有
                  {
                    guard: ({ event }) => event.card.subtype === 'wuzhong' || event.card.id.startsWith('wuzhong'),
                    target: 'trickNullifyCheck',
                    actions: assign(({ context, event }) => {
                      if (event.type !== 'PLAY_CARD') return {};
                      return applyWuzhong(context, context.currentTurn, event.card);
                    }),
                  },
                  // 南蛮入侵: opponent must respond with kill or take 1 damage
                  {
                    guard: ({ event }) => event.card.id.startsWith('nanman'),
                    target: 'trickNullifyCheck',
                    actions: assign(({ context, event }) => {
                      if (event.type !== 'PLAY_CARD') return {};
                      const who = context.currentTurn;
                      const target = who === 'player' ? 'opponent' : 'player';
                      const newCtx = discardCard(context, who, event.card);
                      return {
                        ...newCtx,
                        pendingEffect: { type: 'nanman' as const, source: who, target, card: event.card, damage: 1 },
                        selectedCard: null,
                        lastPlayedCard: event.card,
                        log: [...newCtx.log, `${who === 'player' ? '玩家' : 'AI'} 使用了【南蛮入侵】`],
                      };
                    }),
                  },
                  // 万箭齐发: opponent must respond with dodge or take 1 damage
                  {
                    guard: ({ event }) => event.card.id.startsWith('wanjian'),
                    target: 'trickNullifyCheck',
                    actions: assign(({ context, event }) => {
                      if (event.type !== 'PLAY_CARD') return {};
                      const who = context.currentTurn;
                      const target = who === 'player' ? 'opponent' : 'player';
                      const newCtx = discardCard(context, who, event.card);
                      return {
                        ...newCtx,
                        pendingEffect: { type: 'wanjian' as const, source: who, target, card: event.card, damage: 1 },
                        selectedCard: null,
                        lastPlayedCard: event.card,
                        log: [...newCtx.log, `${who === 'player' ? '玩家' : 'AI'} 使用了【万箭齐发】`],
                      };
                    }),
                  },
                  // 水淹七军
                  {
                    guard: ({ event }) => event.card.id.startsWith('shuiyan'),
                    target: 'trickNullifyCheck',
                    actions: assign(({ context, event }) => {
                      if (event.type !== 'PLAY_CARD') return {};
                      return setupShuiyan(context, context.currentTurn, event.card);
                    }),
                  },
                  // 兵粮寸断: target skips their next draw phase
                  {
                    guard: ({ event }) => event.card.id.startsWith('bingliang'),
                    target: 'trickNullifyCheck',
                    actions: assign(({ context, event }) => {
                      if (event.type !== 'PLAY_CARD') return {};
                      const who = context.currentTurn;
                      const target = who === 'player' ? 'opponent' : 'player';
                      const newCtx = discardCard(context, who, event.card);
                      return {
                        ...newCtx,
                        pendingEffect: { type: 'bingliang' as const, source: who, target, card: event.card },
                        selectedCard: null,
                        lastPlayedCard: event.card,
                        log: [...newCtx.log, `${who === 'player' ? '玩家' : 'AI'} 使用了【兵粮寸断】`],
                      };
                    }),
                  },
                  // 乐不思蜀: target must judge at start of their turn; black = skip play phase
                  {
                    guard: ({ event }) => event.card.id.startsWith('leyou'),
                    target: 'trickNullifyCheck',
                    actions: assign(({ context, event }) => {
                      if (event.type !== 'PLAY_CARD') return {};
                      const who = context.currentTurn;
                      const target = who === 'player' ? 'opponent' : 'player';
                      const newCtx = discardCard(context, who, event.card);
                      return {
                        ...newCtx,
                        pendingEffect: { type: 'leyou' as const, source: who, target, card: event.card },
                        selectedCard: null,
                        lastPlayedCard: event.card,
                        log: [...newCtx.log, `${who === 'player' ? '玩家' : 'AI'} 使用了【乐不思蜀】`],
                      };
                    }),
                  },
                ],
                // 丈八蛇矛: play 2 cards as a kill
                PLAY_ZHANGBA: {
                  target: 'waitingResponse',
                  actions: assign(({ context, event }) => {
                    if (event.type !== 'PLAY_ZHANGBA') return {};
                    const who = context.currentTurn;
                    const target = who === 'player' ? 'opponent' : 'player';
                    const general = GENERALS[context[who].selectedGenerals[context[who].currentGeneralIndex]];
                    const hasWushuang = general?.skills.some(s => s.id === 'wushuang');
                    let newCtx = discardCard(context, who, event.cards[0]);
                    newCtx = discardCard(newCtx, who, event.cards[1]);
                    // Use first card as the "kill" card for display
                    const killCard = event.cards[0];
                    return {
                      ...newCtx,
                      [who]: { ...newCtx[who], killCount: newCtx[who].killCount + 1 },
                      pendingEffect: {
                        type: 'kill' as const,
                        source: who,
                        target,
                        card: killCard,
                        damage: 1,
                        dodgesRequired: hasWushuang ? 2 : 1,
                      },
                      selectedCard: null,
                      selectedCards: [],
                      lastPlayedCard: killCard,
                      log: [...newCtx.log, `${who === 'player' ? '玩家' : 'AI'} 用【丈八蛇矛】（弃2张牌）发动了【杀】`],
                    };
                  }),
                },
                // Handle CHOOSE_TRICK_TARGET for interactive shunqian/guohe
                CHOOSE_TRICK_TARGET: {
                  actions: assign(({ context, event }) => {
                    if (event.type !== 'CHOOSE_TRICK_TARGET' || !context.pendingEffect) return {};
                    const { type, source, target } = context.pendingEffect;
                    const chosen = event.targetCard;
                    let newCtx = { ...context };
                    if (type === 'shunqian') {
                      // Remove from target, add to source
                      if (newCtx[target].weapon?.id === chosen.id) {
                        newCtx = { ...newCtx, [target]: { ...newCtx[target], weapon: null } };
                      } else if (newCtx[target].armor?.id === chosen.id) {
                        newCtx = { ...newCtx, [target]: { ...newCtx[target], armor: null } };
                      } else {
                        newCtx = { ...newCtx, [target]: { ...newCtx[target], hand: newCtx[target].hand.filter(c => c.id !== chosen.id) } };
                      }
                      newCtx = { ...newCtx, [source]: { ...newCtx[source], hand: [...newCtx[source].hand, chosen] } };
                      newCtx = { ...newCtx, pendingEffect: null, log: [...newCtx.log, `玩家夺取了【${chosen.name}】`] };
                    } else if (type === 'guohe') {
                      // Remove from target, add to discard
                      if (newCtx[target].weapon?.id === chosen.id) {
                        newCtx = { ...newCtx, [target]: { ...newCtx[target], weapon: null }, discardPile: [...newCtx.discardPile, chosen] };
                      } else if (newCtx[target].armor?.id === chosen.id) {
                        newCtx = { ...newCtx, [target]: { ...newCtx[target], armor: null }, discardPile: [...newCtx.discardPile, chosen] };
                      } else {
                        newCtx = { ...newCtx, [target]: { ...newCtx[target], hand: newCtx[target].hand.filter(c => c.id !== chosen.id) }, discardPile: [...newCtx.discardPile, chosen] };
                      }
                      newCtx = { ...newCtx, pendingEffect: null, lastDiscardedCard: chosen, log: [...newCtx.log, `玩家弃置了对手的【${chosen.name}】`] };
                    } else if (type === 'shuiyan') {
                      // Player chose which equip to discard (responding to AI's shuiyan)
                      if (newCtx[target].weapon?.id === chosen.id) {
                        newCtx = { ...newCtx, [target]: { ...newCtx[target], weapon: null }, discardPile: [...newCtx.discardPile, chosen] };
                      } else if (newCtx[target].armor?.id === chosen.id) {
                        newCtx = { ...newCtx, [target]: { ...newCtx[target], armor: null }, discardPile: [...newCtx.discardPile, chosen] };
                      }
                      newCtx = { ...newCtx, pendingEffect: null, log: [...newCtx.log, `玩家弃置了【${chosen.name}】响应水淹七军`] };
                    }
                    return newCtx;
                  }),
                },
                // RESPOND_PASS for shuiyan: player takes damage instead of discarding equip
                RESPOND_PASS: {
                  guard: ({ context }) => context.pendingEffect?.type === 'shuiyan' && !!context.pendingEffect.awaitingShuiyanChoice,
                  actions: assign(({ context }) => {
                    if (!context.pendingEffect) return {};
                    const { target, damage = 1 } = context.pendingEffect;
                    let newCtx = applyDamage(context, target, damage);
                    newCtx = { ...newCtx, pendingEffect: null, log: [...newCtx.log, `玩家选择受伤，受${damage}点伤害`] };
                    if (newCtx[target].currentHp <= 0) newCtx = handleGeneralDeath(newCtx, target);
                    return newCtx;
                  }),
                },
                USE_SKILL: [
                  {
                    guard: ({ event }) => event.type === 'USE_SKILL' && event.skillId === 'zhiheng',
                    target: 'idle',
                  },
                  { target: 'skillActivated' },
                ],
                // 奇袭: use a black card as 过河拆桥
                QIXI_CARD: {
                  guard: ({ context, event }) => {
                    if (event.type !== 'QIXI_CARD') return false;
                    const who = context.currentTurn;
                    const active = context[who];
                    const general = GENERALS[active.selectedGenerals[active.currentGeneralIndex]];
                    const hasQixi = general?.skills.some(s => s.id === 'qixi');
                    const isBlack = event.card.suit === 'spade' || event.card.suit === 'club';
                    const isInHand = active.hand.some(c => c.id === event.card.id);
                    return !!(hasQixi && isBlack && isInHand && canUseHandOrEquipTrick(context, who));
                  },
                  target: 'trickNullifyCheck',
                  actions: assign(({ context, event }) => {
                    if (event.type !== 'QIXI_CARD') return {};
                    return setupGuohe(context, context.currentTurn, event.card);
                  }),
                },
                // 武圣: use a red card as 杀
                WUSHENG_KILL: {
                  guard: ({ context, event }) => {
                    if (event.type !== 'WUSHENG_KILL') return false;
                    const who = context.currentTurn;
                    if (!hasSkill(context, who, 'wusheng')) return false;
                    const active = context[who];
                    const isRed = event.card.suit === 'heart' || event.card.suit === 'diamond';
                    const isInHand = active.hand.some(c => c.id === event.card.id);
                    if (!isRed || !isInHand) return false;
                    const hasLiannu = active.weapon?.id === 'zhuge-liannu';
                    const hasPaoxiao = hasSkill(context, who, 'paoxiao');
                    return hasLiannu || hasPaoxiao || active.killCount < 1;
                  },
                  target: 'waitingResponse',
                  actions: 'playWushengKill',
                },
                USE_ZHIHENG: {
                  target: 'idle',
                  actions: assign(({ context, event }) => {
                    if (event.type !== 'USE_ZHIHENG') return {};
                    const who = context.currentTurn;
                    const cards = event.cards.slice(0, 2);
                    const active = context[who];
                    if (!hasSkill(context, who, 'zhiheng') || active.zhihengUsed || cards.length === 0) {
                      return context;
                    }
                    const handIds = new Set(active.hand.map(card => card.id));
                    if (!cards.every(card => handIds.has(card.id))) return context;

                    let newCtx = context;
                    for (const card of cards) {
                      newCtx = discardCard(newCtx, who, card);
                    }

                    const { drawn, remaining, newDiscard } = drawCards(newCtx.drawPile, cards.length, newCtx.discardPile);
                    const updatedPlayer = newCtx[who];
                    return {
                      ...newCtx,
                      drawPile: remaining,
                      discardPile: newDiscard,
                      [who]: {
                        ...updatedPlayer,
                        hand: [...updatedPlayer.hand, ...drawn],
                        zhihengUsed: true,
                      },
                      selectedCard: null,
                      lastPlayedCard: cards[cards.length - 1],
                      log: [
                        ...newCtx.log,
                        `${who === 'player' ? '玩家' : 'AI'} 发动【制衡】，弃置了 ${cards.length} 张牌并摸了 ${drawn.length} 张牌`,
                      ],
                    };
                  }),
                },
                END_TURN: '#sanguosha.battle.discardPhase',
                AI_ACTION: { target: '#sanguosha.battle.aiTurn' },
              },
            },

            // After playing a trick, check if opponent can nullify
            trickNullifyCheck: {
              always: [
                // Interactive choices (shunqian/guohe/shuiyan) go back to idle
                {
                  guard: ({ context }) => !!(context.pendingEffect?.awaitingPlayerChoice || context.pendingEffect?.awaitingShuiyanChoice),
                  target: 'idle',
                },
                // If player has 无懈可击 and opponent played the trick, prompt player to nullify
                {
                  guard: ({ context }) => {
                    if (!canNullifyPendingEffect(context.pendingEffect)) return false;
                    if (!context.pendingEffect || context.pendingEffect.source !== 'opponent') return false;
                    return !!context.player.hand.find(c => c.id.startsWith('wuxie'));
                  },
                  target: 'nullifyPrompt',
                  actions: assign(({ context }) => ({
                    ...context,
                    pendingEffect: context.pendingEffect
                      ? { ...context.pendingEffect, awaitingNullify: true }
                      : null,
                  })),
                },
                // If AI has 无懈可击 and player played the trick, AI decides (goes to waitingResponse where aiRespond handles it)
                {
                  guard: ({ context }) => {
                    if (!canNullifyPendingEffect(context.pendingEffect)) return false;
                    if (!context.pendingEffect || context.pendingEffect.source !== 'player') return false;
                    return !!context.opponent.hand.find(c => c.id.startsWith('wuxie'));
                  },
                  target: 'waitingResponse',
                },
                // If there's a pending effect that needs response (nanman/wanjian/duel), go to waitingResponse
                // Judge cards (leyou/bingliang) go directly to resolving — no response needed
                {
                  guard: ({ context }) =>
                    !!(context.pendingEffect) &&
                    context.pendingEffect.type !== 'leyou' &&
                    context.pendingEffect.type !== 'bingliang',
                  target: 'waitingResponse',
                },
                // Judge cards: resolve immediately (place in judgeArea)
                {
                  guard: ({ context }) =>
                    context.pendingEffect?.type === 'leyou' ||
                    context.pendingEffect?.type === 'bingliang',
                  target: 'resolving',
                },
                { target: 'idle' },
              ],
            },

            // Player decides whether to use 无懈可击 against opponent's trick
            nullifyPrompt: {
              on: {
                RESPOND_NULLIFY: {
                  target: 'idle',
                  actions: assign(({ context, event }) => {
                    if (event.type !== 'RESPOND_NULLIFY') return {};
                    const newCtx = discardCard(context, 'player', event.card);
                    return {
                      ...newCtx,
                      pendingEffect: null,
                      lastPlayedCard: event.card,
                      log: [...newCtx.log, `玩家使用【无懈可击】，抵消了效果`],
                    };
                  }),
                },
                RESPOND_PASS: {
                  // Player passes on nullify — proceed to effect resolution
                  actions: assign(({ context }) => ({
                    ...context,
                    pendingEffect: context.pendingEffect
                      ? { ...context.pendingEffect, awaitingNullify: false }
                      : null,
                  })),
                  // Judge cards go to resolving; others go to waitingResponse
                  target: 'trickNullifyCheck',
                },
              },
            },

            waitingResponse: {
              on: {
                RESPOND_NULLIFY: {
                  guard: ({ context }) => canNullifyPendingEffect(context.pendingEffect),
                  actions: 'respondNullify',
                },
                RESPOND_DODGE: [
                  {
                    // 青釭剑: dodge CARD is blocked (but 八卦阵 still allowed — handled by BAGUA_FLIP)
                    guard: ({ context }) => !!context.pendingEffect?.qingangActive,
                    target: 'resolving',
                    actions: assign(({ context }) => ({
                      ...context,
                      log: [...context.log, '【青釭剑】效果：不能使用【闪】！'],
                    })),
                  },
                  {
                    // Normal dodge for kill/wanjian (dodgesRequired must be 1)
                    guard: ({ context }) =>
                      (context.pendingEffect?.type === 'kill' || context.pendingEffect?.type === 'wanjian') &&
                      (context.pendingEffect?.dodgesRequired ?? 1) <= 1,
                    target: 'idle',
                    actions: 'respondDodge',
                  },
                  // Ignore dodge for duel/nanman/wushuang (no-op)
                ],
                // 无双: player submits 2 dodges at once
                RESPOND_DODGE_WUSHUANG: {
                  guard: ({ context }) => (context.pendingEffect?.dodgesRequired ?? 1) > 1,
                  target: 'idle',
                  actions: assign(({ context, event }) => {
                    if (event.type !== 'RESPOND_DODGE_WUSHUANG') return {};
                    const who = context.pendingEffect?.target ?? 'player';
                    let newCtx = discardCard(context, who, event.cards[0]);
                    newCtx = discardCard(newCtx, who, event.cards[1]);
                    return {
                      ...newCtx,
                      pendingEffect: null,
                      lastPlayedCard: event.cards[1],
                      log: [...newCtx.log, `${who === 'player' ? '玩家' : 'AI'} 打出2张【闪】，抵挡了【无双】`],
                    };
                  }),
                },
                RESPOND_KILL: [
                  {
                    // Duel: swap attacker — stay in waitingResponse for counter
                    guard: ({ context }) =>
                      context.pendingEffect?.type === 'duel' &&
                      (context.pendingEffect.killsRequired ?? 1) <= 1,
                    actions: assign(({ context, event }) => {
                      if (event.type !== 'RESPOND_KILL') return {};
                      const who = context.pendingEffect?.target ?? 'opponent';
                      const newCtx = discardCard(context, who, event.card);
                      return {
                        ...newCtx,
                        lastPlayedCard: event.card,
                        pendingEffect: newCtx.pendingEffect
                          ? {
                              ...newCtx.pendingEffect,
                              source: who,
                              target: newCtx.pendingEffect.source,
                              killsRequired: getDuelKillsRequired(newCtx, who),
                            }
                          : null,
                        log: [...newCtx.log, `${who === 'player' ? '玩家' : 'AI'} 打出了【杀】响应决斗`],
                      };
                    }),
                  },
                  {
                    // Nanman: kill cancels the effect — go to idle
                    target: 'idle',
                    actions: assign(({ context, event }) => {
                      if (event.type !== 'RESPOND_KILL') return {};
                      const who = context.pendingEffect?.target ?? 'opponent';
                      const newCtx = discardCard(context, who, event.card);
                      return {
                        ...newCtx,
                        lastPlayedCard: event.card,
                        pendingEffect: null,
                        log: [...newCtx.log, `${who === 'player' ? '玩家' : 'AI'} 打出了【杀】，抵挡了南蛮入侵`],
                      };
                    }),
                  },
                ],
                RESPOND_KILL_WUSHUANG: {
                  guard: ({ context }) =>
                    context.pendingEffect?.type === 'duel' &&
                    (context.pendingEffect.killsRequired ?? 1) > 1,
                  actions: assign(({ context, event }) => {
                    if (event.type !== 'RESPOND_KILL_WUSHUANG') return {};
                    const who = context.pendingEffect?.target ?? 'player';
                    let newCtx = discardCard(context, who, event.cards[0]);
                    newCtx = discardCard(newCtx, who, event.cards[1]);
                    return {
                      ...newCtx,
                      lastPlayedCard: event.cards[1],
                      pendingEffect: newCtx.pendingEffect
                        ? {
                            ...newCtx.pendingEffect,
                            source: who,
                            target: newCtx.pendingEffect.source,
                            killsRequired: getDuelKillsRequired(newCtx, who),
                          }
                        : null,
                      log: [...newCtx.log, `${who === 'player' ? '玩家' : 'AI'} 打出2张【杀】响应【无双】决斗`],
                    };
                  }),
                },
                // 八卦阵: flip top card — if red, counts as dodge
                BAGUA_FLIP: {
                  target: 'baguaResolve',
                  actions: assign(({ context }) => {
                    if (!context.pendingEffect) return {};
                    const target = context.pendingEffect.target;
                    const { drawn, remaining, newDiscard } = drawCards(context.drawPile, 1, context.discardPile);
                    const flipped = drawn[0];
                    if (!flipped) return context;
                    const isRed = flipped.suit === 'heart' || flipped.suit === 'diamond';
                    const newCtx = {
                      ...context,
                      drawPile: remaining,
                      discardPile: [...newDiscard, flipped],
                      lastPlayedCard: flipped,
                    };
                    if (isRed) {
                      return {
                        ...newCtx,
                        pendingEffect: null,
                        log: [...newCtx.log, `【八卦阵】翻出${flipped.name}（红色），视为【闪】！`],
                      };
                    }
                    return {
                      ...newCtx,
                      pendingEffect: newCtx.pendingEffect
                        ? { ...newCtx.pendingEffect, baguaUsed: true }
                        : null,
                      log: [...newCtx.log, `【八卦阵】翻出${flipped.name}（黑色），无效，${target === 'player' ? '玩家' : 'AI'}受到伤害`],
                    };
                  }),
                },
                RESPOND_PASS: {
                  target: 'resolving',
                  actions: 'resolveResponse',
                },
              },
            },

            // After 八卦阵 flip: red=dodged→idle, black=failed→back to waitingResponse to try dodge
            baguaResolve: {
              always: [
                { guard: ({ context }) => !context.pendingEffect, target: 'idle' },
                { target: 'waitingResponse' },
              ],
            },

            resolving: {
              entry: 'applyKillDamage',
              always: [
                { guard: 'playerAllDead', target: '#sanguosha.gameOver' },
                { guard: 'opponentAllDead', target: '#sanguosha.gameOver' },
                // 张飞据守: player can discard to negate damage
                { guard: ({ context }) => !!context.pendingDamage && context.pendingDamage.who === 'player', target: 'jushouPrompt' },
                // If player is dying and has peach, wait for rescue decision
                { guard: ({ context }) => context.pendingDeath === 'player', target: 'deathRescue' },
                { target: 'idle' },
              ],
            },

            // Player濒死救援: can use peach to survive
            deathRescue: {
              on: {
                USE_PEACH_RESCUE: {
                  target: 'idle',
                  actions: assign(({ context, event }) => {
                    if (event.type !== 'USE_PEACH_RESCUE') return {};
                    let newCtx = discardCard(context, 'player', event.card);
                    newCtx = { ...newCtx, player: { ...newCtx.player, currentHp: 1 }, pendingDeath: null };
                    return { ...newCtx, log: [...newCtx.log, `玩家使用【桃】濒死救援，回复1点体力！`] };
                  }),
                },
                SKIP_PEACH_RESCUE: {
                  target: 'idle',
                  actions: assign(({ context }) => {
                    const newCtx = handleGeneralDeath({ ...context, pendingDeath: null as GameContext['pendingDeath'] }, 'player');
                    return newCtx;
                  }),
                },
              },
            },

            // 张飞据守: player can discard a hand card to negate incoming damage
            jushouPrompt: {
              on: {
                JUSHOU_DISCARD: {
                  target: 'idle',
                  actions: assign(({ context, event }) => {
                    if (event.type !== 'JUSHOU_DISCARD' || !context.pendingDamage) return {};
                    const newCtx = discardCard(context, 'player', event.card);
                    return {
                      ...newCtx,
                      pendingDamage: null,
                      log: [...newCtx.log, `张飞【据守】：弃置【${event.card.name}】，抵消伤害！`],
                    };
                  }),
                },
                JUSHOU_SKIP: {
                  target: 'idle',
                  actions: assign(({ context }) => {
                    if (!context.pendingDamage) return context;
                    let newCtx = applyDamage(context, context.pendingDamage.who, context.pendingDamage.amount);
                    newCtx = { ...newCtx, pendingDamage: null };
                    if (newCtx.player.currentHp <= 0) {
                      const hasPeach = newCtx.player.hand.some(c => c.subtype === 'peach');
                      if (hasPeach) return { ...newCtx, pendingDeath: 'player' as const };
                      newCtx = handleGeneralDeath(newCtx, 'player');
                    }
                    return newCtx;
                  }),
                },
              },
            },

            // 司马懿鬼才: can replace judge card with a hand card
            guicaiPrompt: {
              on: {
                GUICAI_REPLACE: {
                  target: '#sanguosha.battle.judgePhase',
                  actions: assign(({ context, event }) => {
                    if (event.type !== 'GUICAI_REPLACE' || !context.pendingJudgeCard) return {};
                    const who = context.currentTurn;
                    // Discard the replacement card, use it as the judge result
                    const newCtx = discardCard(context, 'player', event.card);
                    const judgeCard = context.pendingJudgeCard;
                    const flipped = event.card;
                    const isRed = flipped.suit === 'heart' || flipped.suit === 'diamond';
                    const isClub = flipped.suit === 'club';
                    let result: GameContext = {
                      ...newCtx,
                      discardPile: [...newCtx.discardPile, judgeCard],
                      lastPlayedCard: flipped,
                      pendingJudgeCard: null,
                      guicaiActive: false,
                      [who]: { ...newCtx[who], judgeArea: newCtx[who].judgeArea.slice(1) },
                    };
                    if (judgeCard.id.startsWith('leyou')) {
                      if (!isRed) result = { ...result, skipPlayPhase: true };
                      return { ...result, log: [...result.log, `司马懿【鬼才】替换判定：${flipped.name}（${isRed ? '红色，正常出牌' : '黑色，跳过出牌阶段'}）`] };
                    }
                    if (judgeCard.id.startsWith('bingliang')) {
                      if (isClub) result = { ...result, skipDrawPhase: true };
                      return { ...result, log: [...result.log, `司马懿【鬼才】替换判定：${flipped.name}（${isClub ? '梅花，跳过摸牌阶段' : '非梅花，正常摸牌'}）`] };
                    }
                    return { ...result, log: [...result.log, `司马懿【鬼才】替换判定：${flipped.name}`] };
                  }),
                },
                GUICAI_SKIP: {
                  target: '#sanguosha.battle.judgeWaitFlip',
                  actions: assign(({ context }) => ({ ...context, guicaiActive: false })),
                },
              },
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
