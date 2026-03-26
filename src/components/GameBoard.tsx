import { useSelector } from '@xstate/react'
import type { ActorRefFrom } from 'xstate'
import type { gameMachine } from '../engine/GameMachine'
import type { GameContext, Card } from '../engine/types'
import { GENERALS } from '../engine/generals'
import { aiDecide, aiRespond, aiChooseDiscard } from '../ai/AIPlayer'
import GeneralPortrait from './GeneralPortrait'
import HandCards from './HandCards'
import PhaseBar from './PhaseBar'
import BattleLog from './BattleLog'
import styles from './GameBoard.module.css'
import { useEffect, useRef } from 'react'

type GameActor = ActorRefFrom<typeof gameMachine>

interface Props {
  actor: GameActor
}

export default function GameBoard({ actor }: Props) {
  const state = useSelector(actor, s => s)
  const ctx = state.context as GameContext
  const aiThinking = useRef(false)

  const isPlayerTurn = ctx.currentTurn === 'player'
  const inPlayPhase = state.matches({ battle: { playPhase: 'idle' } })
  const inWaitingResponse = state.matches({ battle: { playPhase: 'waitingResponse' } })
  const inDiscardPhase = state.matches({ battle: 'waitingDiscard' })
  const isGameOver = state.matches('gameOver')

  const playerGeneral = GENERALS[ctx.player.selectedGenerals[ctx.player.currentGeneralIndex]]
  const opponentGeneral = GENERALS[ctx.opponent.selectedGenerals[ctx.opponent.currentGeneralIndex]]

  // AI turn automation
  useEffect(() => {
    if (aiThinking.current) return

    if (!isPlayerTurn && inPlayPhase) {
      aiThinking.current = true
      aiDecide(ctx, e => { actor.send(e); aiThinking.current = false })
    } else if (!isPlayerTurn && inWaitingResponse && ctx.pendingEffect?.target === 'opponent') {
      aiThinking.current = true
      aiRespond(ctx, e => { actor.send(e); aiThinking.current = false })
    } else if (!isPlayerTurn && inDiscardPhase) {
      const toDiscard = aiChooseDiscard(ctx)
      actor.send({ type: 'DISCARD_CARDS', cards: toDiscard })
    }
  })

  // Player response to pending effect
  function handlePlayerRespond(card?: Card) {
    if (!ctx.pendingEffect) return
    if (card?.subtype === 'dodge') {
      actor.send({ type: 'RESPOND_DODGE', card })
    } else if (card?.subtype === 'kill') {
      actor.send({ type: 'RESPOND_KILL', card })
    } else if (card?.subtype === 'wuxie') {
      actor.send({ type: 'RESPOND_NULLIFY', card })
    } else {
      actor.send({ type: 'RESPOND_PASS' })
    }
  }

  function handlePlayCard(card: Card) {
    if (inWaitingResponse && ctx.pendingEffect?.target === 'player') {
      handlePlayerRespond(card)
    } else if (inPlayPhase && isPlayerTurn) {
      actor.send({ type: 'PLAY_CARD', card, target: 'opponent' })
    }
  }

  function handleDiscard(cards: Card[]) {
    actor.send({ type: 'DISCARD_CARDS', cards })
  }

  if (isGameOver) {
    const playerWon = ctx.opponent.currentHp <= 0 &&
      ctx.opponent.currentGeneralIndex >= ctx.opponent.selectedGenerals.length - 1
    return (
      <div className={styles.gameOver}>
        <h1>{playerWon ? '🎉 你赢了！' : '💀 你输了'}</h1>
        <button onClick={() => window.location.reload()}>再来一局</button>
      </div>
    )
  }

  return (
    <div className={styles.board}>
      {/* AI zone */}
      <div className={styles.aiZone}>
        <GeneralPortrait
          general={opponentGeneral}
          hp={ctx.opponent.currentHp}
          maxHp={ctx.opponent.maxHp}
          identity="lord"
          isActive={!isPlayerTurn}
          weapon={ctx.opponent.weapon}
          armor={ctx.opponent.armor}
          bench={ctx.opponent.selectedGenerals.slice(ctx.opponent.currentGeneralIndex + 1)}
          handCount={ctx.opponent.hand.length}
          faceDown
        />
      </div>

      {/* Battlefield */}
      <div className={styles.battlefield}>
        <div className={styles.deckInfo}>
          <div className={styles.deckPile}>{ctx.drawPile.length}</div>
          <div className={styles.deckLabel}>牌堆</div>
        </div>

        <div className={styles.turnInfo}>
          <PhaseBar state={state} />
          <div className={styles.turnBadge}>
            回合 {ctx.turnNumber} · {isPlayerTurn ? '你的回合' : 'AI 回合'}
          </div>
          {ctx.pendingEffect && (
            <div className={styles.pendingBadge}>
              待响应：{ctx.pendingEffect.type === 'kill' ? '【杀】' : '【决斗】'}
              {ctx.pendingEffect.target === 'player' && isPlayerTurn && (
                <button className={styles.passBtn} onClick={() => actor.send({ type: 'RESPOND_PASS' })}>
                  不响应
                </button>
              )}
            </div>
          )}
        </div>

        <div className={styles.discardPile}>
          {ctx.discardPile.length > 0 && (
            <div className={styles.topDiscard}>
              {ctx.discardPile[ctx.discardPile.length - 1].name}
            </div>
          )}
          <div className={styles.deckLabel}>弃牌</div>
        </div>
      </div>

      {/* Player zone */}
      <div className={styles.playerZone}>
        <GeneralPortrait
          general={playerGeneral}
          hp={ctx.player.currentHp}
          maxHp={ctx.player.maxHp}
          identity="spy"
          isActive={isPlayerTurn}
          weapon={ctx.player.weapon}
          armor={ctx.player.armor}
          bench={ctx.player.selectedGenerals.slice(ctx.player.currentGeneralIndex + 1)}
          handCount={ctx.player.hand.length}
          actor={actor}
          ctx={ctx}
        />

        <HandCards
          cards={ctx.player.hand}
          selectedCard={ctx.selectedCard}
          onSelect={card => actor.send({ type: 'SELECT_CARD', card })}
          onPlay={handlePlayCard}
          onDiscard={handleDiscard}
          discardMode={inDiscardPhase && isPlayerTurn}
          discardCount={Math.max(0, ctx.player.hand.length - ctx.player.currentHp)}
          responseMode={inWaitingResponse && ctx.pendingEffect?.target === 'player'}
          pendingEffect={ctx.pendingEffect}
        />

        <div className={styles.actionBar}>
          {isPlayerTurn && inPlayPhase && (
            <button
              className={styles.endTurnBtn}
              onClick={() => actor.send({ type: 'END_TURN' })}
            >
              结束回合
            </button>
          )}
        </div>
      </div>

      {/* Battle log */}
      <BattleLog log={ctx.log} />
    </div>
  )
}
