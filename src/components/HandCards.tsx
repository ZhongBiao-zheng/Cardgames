import { memo, useState } from 'react'
import type { MouseEvent } from 'react'
import type { Card, PendingEffect } from '../engine/types'
import { getCardSubtypeLabel, getCardTypeLabel, getSuitColor, getSuitSymbol } from './detailMeta'
import styles from './HandCards.module.css'

export interface HandCardVisualState {
  disabled?: boolean
  highlighted?: boolean
  reason?: string
}

interface Props {
  cards: Card[]
  selectedCard: Card | null
  onSelect: (card: Card) => void          // toggle selection (normal play mode)
  onResponseCard: (card: Card) => void    // direct play in response mode
  onInspect: (card: Card) => void
  onDiscard: (cards: Card[]) => void
  discardMode: boolean
  discardCount: number
  responseMode: boolean
  pendingEffect: PendingEffect | null
  highlightedCardIds?: string[]
  cardStates?: Record<string, HandCardVisualState>
  onHoverCard?: (card: Card, event: MouseEvent<HTMLElement>) => void
  onHoverEnd?: () => void
}

function HandCards({
  cards, selectedCard, onSelect, onResponseCard, onInspect, onDiscard,
  discardMode, discardCount, responseMode, pendingEffect, highlightedCardIds = [], cardStates = {},
  onHoverCard, onHoverEnd,
}: Props) {
  const [discardSelected, setDiscardSelected] = useState<string[]>([])

  function handleCardClick(card: Card) {
    const cardState = cardStates[card.id]
    onInspect(card)

    if (cardState?.disabled) return

    if (discardMode) {
      setDiscardSelected(prev =>
        prev.includes(card.id)
          ? prev.filter(id => id !== card.id)
          : prev.length < discardCount ? [...prev, card.id] : prev
      )
      return
    }

    if (responseMode) {
      onResponseCard(card)
      return
    }

    onSelect(card)
  }

  function confirmDiscard() {
    const toDiscard = cards.filter(c => discardSelected.includes(c.id))
    onDiscard(toDiscard)
    setDiscardSelected([])
  }

  function cardBg(card: Card): string {
    if (card.type === 'equip') return styles.equipCard
    if (card.type === 'trick') return styles.trickCard
    return styles.basicCard
  }
  return (
    <div className={styles.container}>
      {discardMode && (
        <div className={styles.discardPrompt}>
          请弃置 {discardCount} 张牌（已选 {discardSelected.length}）
          <button
            className={styles.confirmBtn}
            disabled={discardSelected.length !== discardCount}
            onClick={confirmDiscard}
          >
            确认弃牌
          </button>
        </div>
      )}

      {responseMode && pendingEffect && (
        <div className={styles.responsePrompt}>
          {pendingEffect.type === 'kill'
            ? `点击【闪】响应${(pendingEffect.dodgesRequired ?? 1) > 1 ? '（需两张）' : ''}，或点"不响应"受伤`
            : pendingEffect.type === 'duel'
            ? `点击【杀】响应决斗${(pendingEffect.killsRequired ?? 1) > 1 ? '（需两张）' : ''}，或点"不响应"受伤`
            : '点击【杀】响应，或点"不响应"受伤'}
        </div>
      )}

      <div className={styles.cards}>
        {cards.map(card => {
          const cardState = cardStates[card.id]
          const isSelected = selectedCard?.id === card.id || highlightedCardIds.includes(card.id)
          const isDiscardSelected = discardSelected.includes(card.id)
          const isDisabled = !!cardState?.disabled
          return (
            <div
              key={card.id}
              className={[
                styles.card,
                cardBg(card),
                isSelected ? styles.selected : '',
                isDiscardSelected ? styles.discardMark : '',
                cardState?.highlighted ? styles.highlighted : '',
                isDisabled ? styles.disabled : '',
              ].join(' ')}
              title={cardState?.reason}
              onClick={() => handleCardClick(card)}
              onMouseEnter={event => onHoverCard?.(card, event)}
              onMouseLeave={onHoverEnd}
            >
              <div className={styles.cardRibbon}>
                <span className={styles.cardType}>{getCardTypeLabel(card)}</span>
                <span className={styles.cardSubtype}>{getCardSubtypeLabel(card)}</span>
              </div>
              <span className={styles.suit} style={{ color: getSuitColor(card.suit) }}>
                {getSuitSymbol(card.suit)}
              </span>
              <span className={styles.numTop} style={{ color: getSuitColor(card.suit) }}>{card.number}</span>
              <span className={styles.cardName}>{card.name}</span>
              <span className={styles.num} style={{ color: getSuitColor(card.suit) }}>{card.number}</span>
            </div>
          )
        })}
      </div>
    </div>
  )
}

export default memo(HandCards)
