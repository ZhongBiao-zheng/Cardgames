import type { Card, PendingEffect, PlayerState } from '../engine/types'
import styles from './TrickTargetPicker.module.css'

interface Props {
  effect: PendingEffect
  opponentState: PlayerState  // the state of the player who must give up a card
  onChoose: (card: Card) => void
  onPass?: () => void  // for shuiyan: take damage instead
}

function suitSymbol(suit: string): string {
  return { spade: '♠', heart: '♥', diamond: '♦', club: '♣' }[suit] ?? ''
}

function suitColor(suit: string): string {
  return suit === 'heart' || suit === 'diamond' ? '#c0392b' : '#222'
}

export default function TrickTargetPicker({ effect, opponentState, onChoose, onPass }: Props) {
  const isShuiyan = effect.type === 'shuiyan'
  const isShunqian = effect.type === 'shunqian'

  const title = isShunqian
    ? '顺手牵羊：选择要夺取的牌'
    : isShuiyan
    ? '水淹七军：选择弃置一件装备，或受1点伤害'
    : '过河拆桥：选择要弃置的牌'

  // Build list of selectable cards
  const equips: Card[] = []
  if (opponentState.weapon) equips.push(opponentState.weapon)
  if (opponentState.armor) equips.push(opponentState.armor)

  // For shuiyan, only equips are selectable
  const handCount = isShuiyan ? 0 : opponentState.hand.length

  const hasChoices = equips.length > 0 || handCount > 0

  return (
    <div className={styles.overlay}>
      <div className={styles.picker}>
        <div className={styles.title}>{title}</div>

        {equips.length > 0 && (
          <div className={styles.section}>
            <div className={styles.sectionLabel}>装备牌</div>
            <div className={styles.cards}>
              {equips.map(card => (
                <div
                  key={card.id}
                  className={[styles.card, styles.equipCard].join(' ')}
                  onClick={() => onChoose(card)}
                >
                  <span className={styles.suit} style={{ color: suitColor(card.suit) }}>
                    {suitSymbol(card.suit)}
                  </span>
                  <span className={styles.cardName}>{card.name}</span>
                  <span className={styles.num}>{card.number}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Hand cards shown face-down — player picks one randomly */}
        {handCount > 0 && (
          <div className={styles.section}>
            <div className={styles.sectionLabel}>手牌（{handCount}张，随机选一张）</div>
            <div className={styles.cards}>
              {opponentState.hand.map((card, idx) => (
                <div
                  key={card.id}
                  className={[styles.card, styles.faceDownCard].join(' ')}
                  onClick={() => onChoose(card)}
                >
                  <span className={styles.cardBack}>#{idx + 1}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {!hasChoices && !onPass && (
          <div className={styles.empty}>对手没有可选择的牌</div>
        )}

        {onPass && (
          <button className={styles.passBtn} onClick={onPass}>
            {hasChoices ? '不弃装备，受1点伤害' : '受1点伤害'}
          </button>
        )}
      </div>
    </div>
  )
}
