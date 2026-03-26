import { memo, useState } from 'react'
import type { Card, PendingEffect } from '../engine/types'
import styles from './HandCards.module.css'

interface Props {
  cards: Card[]
  selectedCard: Card | null
  onSelect: (card: Card) => void
  onPlay: (card: Card) => void
  onDiscard: (cards: Card[]) => void
  discardMode: boolean
  discardCount: number
  responseMode: boolean
  pendingEffect: PendingEffect | null
}

function HandCards({
  cards, selectedCard: _selectedCard, onSelect: _onSelect, onPlay, onDiscard,
  discardMode, discardCount, responseMode, pendingEffect,
}: Props) {
  const [discardSelected, setDiscardSelected] = useState<string[]>([])
  const [equipMenuCard, setEquipMenuCard] = useState<Card | null>(null)

  function handleCardClick(card: Card) {
    if (discardMode) {
      setDiscardSelected(prev =>
        prev.includes(card.id)
          ? prev.filter(id => id !== card.id)
          : prev.length < discardCount ? [...prev, card.id] : prev
      )
      return
    }

    if (responseMode) {
      onPlay(card)
      return
    }

    if (card.type === 'equip') {
      setEquipMenuCard(card)
      return
    }

    onPlay(card)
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

  function suitColor(suit: string): string {
    return suit === 'heart' || suit === 'diamond' ? '#c0392b' : '#222'
  }

  function suitSymbol(suit: string): string {
    return { spade: '♠', heart: '♥', diamond: '♦', club: '♣' }[suit] ?? ''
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
          {pendingEffect.type === 'kill' ? '请打出【闪】，或点击"不响应"' : '请打出【杀】响应决斗'}
        </div>
      )}

      <div className={styles.cards}>
        {cards.map(card => {
          const isSelected = _selectedCard?.id === card.id
          const isDiscardSelected = discardSelected.includes(card.id)
          return (
            <div
              key={card.id}
              className={[
                styles.card,
                cardBg(card),
                isSelected ? styles.selected : '',
                isDiscardSelected ? styles.discardMark : '',
              ].join(' ')}
              onClick={() => handleCardClick(card)}
            >
              <span className={styles.suit} style={{ color: suitColor(card.suit) }}>
                {suitSymbol(card.suit)}
              </span>
              <span className={styles.cardName}>{card.name}</span>
              <span className={styles.num}>{card.number}</span>
            </div>
          )
        })}
      </div>

      {/* Equipment menu */}
      {equipMenuCard && (
        <div className={styles.equipMenu}>
          <p>装备：{equipMenuCard.name}</p>
          <button onClick={() => { onPlay(equipMenuCard); setEquipMenuCard(null) }}>装备</button>
          <button onClick={() => setEquipMenuCard(null)}>取消</button>
        </div>
      )}
    </div>
  )
}

export default memo(HandCards)
