import { describe, expect, it } from 'vitest'
import { createActor } from 'xstate'
import { createDeck } from './CardDeck'
import { gameMachine } from './GameMachine'

describe('gameMachine', () => {
  it('blocks playing shunqian when the opponent has no cards or equipment', () => {
    const actor = createActor(gameMachine).start()
    actor.send({
      type: 'START_GAME',
      playerGenerals: ['guanyu', 'zhangfei', 'zhaoyun'],
      opponentGenerals: ['caocao', 'lvbu', 'simayi'],
      playerGoesFirst: true,
    })

    const shunqian = createDeck().find(card => card.id === 'shunqian-0')!
    const snapshot = actor.getSnapshot()
    snapshot.context.player.hand = [shunqian]
    snapshot.context.opponent.hand = []
    snapshot.context.opponent.weapon = null
    snapshot.context.opponent.armor = null
    snapshot.context.discardPile = []

    actor.send({ type: 'PLAY_CARD', card: shunqian, target: 'opponent' })

    const next = actor.getSnapshot()
    expect(next.context.player.hand.map(card => card.id)).toContain(shunqian.id)
    expect(next.context.discardPile.map(card => card.id)).not.toContain(shunqian.id)
    expect(next.context.lastPlayedCard).toBeNull()
    expect(next.context.pendingEffect).toBeNull()
  })

  it('blocks playing guohe when the opponent has no cards or equipment', () => {
    const actor = createActor(gameMachine).start()
    actor.send({
      type: 'START_GAME',
      playerGenerals: ['guanyu', 'zhangfei', 'zhaoyun'],
      opponentGenerals: ['caocao', 'lvbu', 'simayi'],
      playerGoesFirst: true,
    })

    const guohe = createDeck().find(card => card.id === 'guohe-0')!
    const snapshot = actor.getSnapshot()
    snapshot.context.player.hand = [guohe]
    snapshot.context.opponent.hand = []
    snapshot.context.opponent.weapon = null
    snapshot.context.opponent.armor = null
    snapshot.context.discardPile = []

    actor.send({ type: 'PLAY_CARD', card: guohe, target: 'opponent' })

    const next = actor.getSnapshot()
    expect(next.context.player.hand.map(card => card.id)).toContain(guohe.id)
    expect(next.context.discardPile.map(card => card.id)).not.toContain(guohe.id)
    expect(next.context.lastPlayedCard).toBeNull()
    expect(next.context.pendingEffect).toBeNull()
  })

  it('blocks qixi when the opponent has no cards or equipment', () => {
    const actor = createActor(gameMachine).start()
    actor.send({
      type: 'START_GAME',
      playerGenerals: ['ganning', 'guanyu', 'zhaoyun'],
      opponentGenerals: ['caocao', 'lvbu', 'simayi'],
      playerGoesFirst: true,
    })

    const blackCard = createDeck().find(card => card.suit === 'spade' && card.id !== 'guohe-0')!
    const snapshot = actor.getSnapshot()
    snapshot.context.player.hand = [blackCard]
    snapshot.context.opponent.hand = []
    snapshot.context.opponent.weapon = null
    snapshot.context.opponent.armor = null
    snapshot.context.discardPile = []

    actor.send({ type: 'QIXI_CARD', card: blackCard })

    const next = actor.getSnapshot()
    expect(next.context.player.hand.map(card => card.id)).toContain(blackCard.id)
    expect(next.context.discardPile.map(card => card.id)).not.toContain(blackCard.id)
    expect(next.context.lastPlayedCard).toBeNull()
    expect(next.context.pendingEffect).toBeNull()
  })

  it('lets sunquan use zhiheng once to discard up to two cards and draw the same amount', () => {
    const actor = createActor(gameMachine).start()
    actor.send({
      type: 'START_GAME',
      playerGenerals: ['sunquan', 'guanyu', 'zhaoyun'],
      opponentGenerals: ['caocao', 'lvbu', 'simayi'],
      playerGoesFirst: true,
    })

    const deck = createDeck()
    const firstDiscard = deck.find(card => card.id === 'kill-0')!
    const secondDiscard = deck.find(card => card.id === 'dodge-0')!
    const drawOne = deck.find(card => card.id === 'peach-0')!
    const drawTwo = deck.find(card => card.id === 'duel-0')!

    const snapshot = actor.getSnapshot()
    snapshot.context.player.hand = [firstDiscard, secondDiscard]
    snapshot.context.drawPile = [drawOne, drawTwo, ...snapshot.context.drawPile.filter(card =>
      ![firstDiscard.id, secondDiscard.id, drawOne.id, drawTwo.id].includes(card.id),
    )]
    snapshot.context.discardPile = []
    snapshot.context.player.zhihengUsed = false

    actor.send({ type: 'USE_ZHIHENG', cards: [firstDiscard, secondDiscard] })

    const next = actor.getSnapshot()
    expect(next.context.player.hand.map(card => card.id)).toEqual([drawOne.id, drawTwo.id])
    expect(next.context.discardPile.map(card => card.id)).toEqual([firstDiscard.id, secondDiscard.id])
    expect(next.context.player.zhihengUsed).toBe(true)
  })

  it('routes AI judge cards through judgeWaitFlip and resolves bingliang without freezing', () => {
    const actor = createActor(gameMachine).start()
    actor.send({
      type: 'START_GAME',
      playerGenerals: ['guanyu', 'zhangfei', 'zhaoyun'],
      opponentGenerals: ['caocao', 'lvbu', 'simayi'],
      playerGoesFirst: true,
    })

    const deck = createDeck()
    const bingliang = deck.find(card => card.id === 'bingliang-0')!
    const clubFlip = deck.find(card => card.suit === 'club' && card.id !== bingliang.id)!

    const snapshot = actor.getSnapshot()
    const opponentHandCount = snapshot.context.opponent.hand.length
    snapshot.context.opponent.judgeArea = [bingliang]
    snapshot.context.drawPile = [clubFlip, ...snapshot.context.drawPile.filter(card => card.id !== clubFlip.id)]
    snapshot.context.player.hand = []

    actor.send({ type: 'END_TURN' })

    let next = actor.getSnapshot()
    expect(next.matches({ battle: 'judgeWaitFlip' })).toBe(true)
    expect(next.context.currentTurn).toBe('opponent')
    expect(next.context.pendingJudgeCard?.id).toBe(bingliang.id)

    actor.send({ type: 'JUDGE_FLIP' })

    next = actor.getSnapshot()
    expect(next.context.pendingJudgeCard).toBeNull()
    expect(next.context.opponent.judgeArea).toHaveLength(0)
    expect(next.context.lastPlayedCard?.id).toBe(clubFlip.id)
    expect(next.context.opponent.hand).toHaveLength(opponentHandCount)
  })

  it('lets guicai skip return AI judge to judgeWaitFlip so the flip can continue', () => {
    const actor = createActor(gameMachine).start()
    actor.send({
      type: 'START_GAME',
      playerGenerals: ['simayi', 'zhangfei', 'zhaoyun'],
      opponentGenerals: ['caocao', 'lvbu', 'guanyu'],
      playerGoesFirst: true,
    })

    const deck = createDeck()
    const bingliang = deck.find(card => card.id === 'bingliang-0')!
    const flipCard = deck.find(card => card.id === 'kill-0')!

    const snapshot = actor.getSnapshot()
    snapshot.context.opponent.judgeArea = [bingliang]
    snapshot.context.drawPile = [flipCard, ...snapshot.context.drawPile.filter(card => card.id !== flipCard.id)]
    snapshot.context.player.hand = [deck.find(card => card.id === 'dodge-0')!]

    actor.send({ type: 'END_TURN' })

    let next = actor.getSnapshot()
    expect((next.value as { battle?: unknown }).battle).toEqual({ playPhase: 'guicaiPrompt' })
    expect(next.context.pendingJudgeCard?.id).toBe(bingliang.id)

    actor.send({ type: 'GUICAI_SKIP' })

    next = actor.getSnapshot()
    expect(next.matches({ battle: 'judgeWaitFlip' })).toBe(true)
    expect(next.context.pendingJudgeCard?.id).toBe(bingliang.id)

    actor.send({ type: 'JUDGE_FLIP' })

    next = actor.getSnapshot()
    expect(next.context.pendingJudgeCard).toBeNull()
    expect(next.context.lastPlayedCard?.id).toBe(flipCard.id)
    expect(next.context.opponent.judgeArea).toHaveLength(0)
  })

  it('preserves entry skill announcement across end turn until UI consumes it', () => {
    const actor = createActor(gameMachine).start()
    actor.send({
      type: 'START_GAME',
      playerGenerals: ['guanyu', 'diaochan', 'zhaoyun'],
      opponentGenerals: ['caocao', 'lvbu', 'simayi'],
      playerGoesFirst: true,
    })

    const snapshot = actor.getSnapshot()
    snapshot.context.entrySkillAnnounce = '貂蝉【登场技】'

    actor.send({ type: 'END_TURN' })

    let next = actor.getSnapshot()
    expect(next.context.entrySkillAnnounce).toBe('貂蝉【登场技】')

    actor.send({ type: 'CLEAR_ENTRY_SKILL' })

    next = actor.getSnapshot()
    expect(next.context.entrySkillAnnounce).toBeNull()
  })
})
