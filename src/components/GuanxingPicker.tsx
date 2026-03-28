import { useMemo, useState } from 'react'
import type { Card } from '../engine/types'
import { getSuitColor, getSuitSymbol } from './detailMeta'
import styles from './GuanxingPicker.module.css'

interface Props {
  cards: Card[]
  onConfirm: (topCards: Card[], bottomCards: Card[]) => void
  onSkip: () => void
}

type Zone = 'top' | 'bottom'

export default function GuanxingPicker({ cards, onConfirm, onSkip }: Props) {
  const cardMap = useMemo(
    () => Object.fromEntries(cards.map(card => [card.id, card])) as Record<string, Card>,
    [cards],
  )
  const [topIds, setTopIds] = useState<string[]>([])
  const [bottomIds, setBottomIds] = useState<string[]>(cards.map(card => card.id))

  function moveCard(id: string, target: Zone) {
    setTopIds(prevTop => {
      const nextTop = prevTop.filter(cardId => cardId !== id)
      return target === 'top' ? [...nextTop, id] : nextTop
    })
    setBottomIds(prevBottom => {
      const nextBottom = prevBottom.filter(cardId => cardId !== id)
      return target === 'bottom' ? [...nextBottom, id] : nextBottom
    })
  }

  function handleConfirm() {
    onConfirm(
      topIds.map(id => cardMap[id]),
      bottomIds.map(id => cardMap[id]),
    )
  }

  function renderLane(label: string, hint: string, zone: Zone, ids: string[]) {
    const isTop = zone === 'top'

    return (
      <section className={[styles.zone, isTop ? styles.topZone : styles.bottomZone].join(' ')}>
        <header className={styles.zoneHeader}>
          <div>
            <div className={styles.zoneTitle}>{label}</div>
            <div className={styles.zoneHint}>{hint}</div>
          </div>
          <div className={styles.zoneCount}>{ids.length} 张</div>
        </header>

        <div className={styles.zoneCards}>
          {ids.length === 0 ? (
            <div className={styles.emptySlot}>
              {isTop ? '点击下方卡牌将其移至牌堆顶' : '未置顶的牌会留在这里'}
            </div>
          ) : (
            ids.map((id, index) => {
              const card = cardMap[id]
              if (!card) return null

              return (
                <div
                  key={id}
                  className={[styles.card, isTop ? styles.cardTop : styles.cardBottom].join(' ')}
                  onClick={() => moveCard(id, isTop ? 'bottom' : 'top')}
                >
                  <div className={styles.cardBadge}>#{index + 1}</div>
                  <span className={styles.suit} style={{ color: getSuitColor(card.suit) }}>
                    {getSuitSymbol(card.suit)}
                  </span>
                  <span className={styles.name}>{card.name}</span>
                  <span className={styles.num} style={{ color: getSuitColor(card.suit) }}>{card.number}</span>
                </div>
              )
            })
          )}
        </div>
      </section>
    )
  }

  return (
    <div className={styles.overlay}>
      <div className={styles.picker}>
        <div className={styles.header}>
          <div className={styles.eyebrow}>诸葛亮</div>
          <div className={styles.title}>观星</div>
          <div className={styles.subtitle}>点击卡牌在牌堆顶和牌堆底之间移动。</div>
        </div>

        <div className={styles.zones}>
          {renderLane('牌堆顶', '下一张先摸', 'top', topIds)}
          {renderLane('牌堆底', '之后再摸到', 'bottom', bottomIds)}
        </div>

        <div className={styles.actions}>
          <button className={styles.confirmBtn} onClick={handleConfirm}>
            确定
          </button>
          <button className={styles.skipBtn} onClick={onSkip}>
            跳过
          </button>
        </div>
      </div>
    </div>
  )
}
