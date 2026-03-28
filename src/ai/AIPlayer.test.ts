import { describe, expect, it, vi, afterEach } from 'vitest'
import { aiDecide, aiRespond } from './AIPlayer'
import type { GameContext, Card } from '../engine/types'
import type { GameEvent } from '../engine/GameMachine'
import { createDeck } from '../engine/CardDeck'

function makePlayerState(overrides: Partial<GameContext['player']> = {}): GameContext['player'] {
  return {
    identity: 'spy',
    generals: ['sunquan', 'guanyu', 'zhaoyun'],
    selectedGenerals: ['sunquan', 'guanyu', 'zhaoyun'],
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
    ...overrides,
  }
}

function makeContext(opponentHand: Card[], pendingEffect: GameContext['pendingEffect']): GameContext {
  const deck = createDeck()
  return {
    drawPile: deck,
    discardPile: [],
    player: makePlayerState(),
    opponent: makePlayerState({
      identity: 'lord',
      generals: ['lvbu', 'caocao', 'simayi'],
      selectedGenerals: ['lvbu', 'caocao', 'simayi'],
      hand: opponentHand,
    }),
    currentTurn: 'player',
    turnNumber: 1,
    responseStack: [],
    pendingEffect,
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
  }
}

function makeDecisionContext(overrides: Partial<GameContext> = {}): GameContext {
  const deck = createDeck()
  return {
    drawPile: deck,
    discardPile: [],
    player: makePlayerState(),
    opponent: makePlayerState({
      identity: 'lord',
      generals: ['lvbu', 'caocao', 'simayi'],
      selectedGenerals: ['lvbu', 'caocao', 'simayi'],
    }),
    currentTurn: 'opponent',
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
    ...overrides,
  }
}

afterEach(() => {
  vi.useRealTimers()
})

describe('aiDecide', () => {
  it('does not use shunqian or guohe when the target has no cards or equipment', async () => {
    vi.useFakeTimers()
    const deck = createDeck()
    const shunqian = deck.find(card => card.id === 'shunqian-0')!
    const sent: GameEvent[] = []

    const promise = aiDecide(
      makeDecisionContext({
        player: makePlayerState(),
        opponent: makePlayerState({
          identity: 'lord',
          generals: ['caocao', 'lvbu', 'simayi'],
          selectedGenerals: ['caocao', 'lvbu', 'simayi'],
          hand: [shunqian],
        }),
      }),
      event => sent.push(event),
    )

    await vi.advanceTimersByTimeAsync(800)
    await promise

    expect(sent).toEqual([{ type: 'END_TURN' }])
  })

  it('does not use qixi when the target has no cards or equipment', async () => {
    vi.useFakeTimers()
    const deck = createDeck()
    const blackWuxie = deck.find(card => card.id === 'wuxie-1')!
    const sent: GameEvent[] = []

    const promise = aiDecide(
      makeDecisionContext({
        player: makePlayerState(),
        opponent: makePlayerState({
          identity: 'lord',
          generals: ['ganning', 'lvbu', 'simayi'],
          selectedGenerals: ['ganning', 'lvbu', 'simayi'],
          hand: [blackWuxie],
        }),
      }),
      event => sent.push(event),
    )

    await vi.advanceTimersByTimeAsync(800)
    await promise

    expect(sent).toEqual([{ type: 'END_TURN' }])
  })
})

describe('aiRespond', () => {
  it('uses two kills when responding to a wushuang duel', async () => {
    vi.useFakeTimers()
    const deck = createDeck()
    const duel = deck.find(card => card.subtype === 'duel')!
    const kills = deck.filter(card => card.subtype === 'kill').slice(0, 2)
    const sent: GameEvent[] = []

    const promise = aiRespond(
      makeContext(kills, {
        type: 'duel',
        source: 'player',
        target: 'opponent',
        card: duel,
        killsRequired: 2,
      }),
      event => sent.push(event),
    )

    await vi.advanceTimersByTimeAsync(800)
    await promise

    expect(sent).toHaveLength(1)
    expect(sent[0]).toEqual({ type: 'RESPOND_KILL_WUSHUANG', cards: [kills[0], kills[1]] })
  })

  it('passes when it cannot satisfy a wushuang duel with two kills', async () => {
    vi.useFakeTimers()
    const deck = createDeck()
    const duel = deck.find(card => card.subtype === 'duel')!
    const kill = deck.find(card => card.subtype === 'kill')!
    const sent: GameEvent[] = []

    const promise = aiRespond(
      makeContext([kill], {
        type: 'duel',
        source: 'player',
        target: 'opponent',
        card: duel,
        killsRequired: 2,
      }),
      event => sent.push(event),
    )

    await vi.advanceTimersByTimeAsync(800)
    await promise

    expect(sent).toEqual([{ type: 'RESPOND_PASS' }])
  })
})
