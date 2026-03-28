import type { Card } from '../engine/types'
import { getCardDescription, getCardSubtypeLabel, getCardTypeLabel, getSuitColor, getSuitLabel, getSuitSymbol } from './detailMeta'
import styles from './CardDetail.module.css'

interface Props {
  card: Card | null
}

export default function CardDetail({ card }: Props) {
  if (!card) {
    return (
      <div className={styles.empty}>
        点击手牌或武将<br />查看详情
      </div>
    )
  }

  return (
    <div className={styles.content}>
      <div className={styles.sectionLabel}>固定详情区</div>
      <div className={styles.cardPreview}>
        <div className={styles.previewTop}>
          <span className={styles.typeBadge}>{getCardTypeLabel(card)}</span>
          <span className={styles.subtypeBadge}>{getCardSubtypeLabel(card)}</span>
        </div>
        <span className={styles.suit} style={{ color: getSuitColor(card.suit) }}>
          {getSuitSymbol(card.suit)}
        </span>
        <div className={styles.cardName}>{card.name}</div>
        <span className={styles.num}>{card.number}</span>
      </div>
      <div className={styles.meta}>
        <span className={styles.metaLabel}>花色</span>
        <span className={styles.metaValue} style={{ color: getSuitColor(card.suit) }}>
          {getSuitSymbol(card.suit)} {getSuitLabel(card.suit)}
        </span>
      </div>
      <div className={styles.desc}>{getCardDescription(card)}</div>
    </div>
  )
}
