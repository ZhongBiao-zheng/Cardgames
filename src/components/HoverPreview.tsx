import type { Card, General } from '../engine/types'
import { getCardDescription, getCardSubtypeLabel, getCardTypeLabel, getSuitColor, getSuitSymbol, ROLE_LABEL, SKILL_TYPE_LABEL } from './detailMeta'
import styles from './HoverPreview.module.css'

export type HoverPreviewData =
  | { kind: 'card'; card: Card; x: number; y: number }
  | { kind: 'general'; general: General; x: number; y: number }

interface Props {
  preview: HoverPreviewData | null
}

export default function HoverPreview({ preview }: Props) {
  if (!preview) return null

  const left = Math.max(12, Math.min(preview.x + 18, window.innerWidth - 300))
  const top = Math.max(12, Math.min(preview.y + 18, window.innerHeight - 220))

  return (
    <div className={styles.preview} style={{ left, top }}>
      {preview.kind === 'card' ? (
        <div className={styles.cardContent}>
          <div className={styles.cardMetaRow}>
            <span className={styles.typeTag}>{getCardTypeLabel(preview.card)}</span>
            <span className={styles.subtypeTag}>{getCardSubtypeLabel(preview.card)}</span>
          </div>
          <div className={styles.cardHeader}>
            <span className={styles.suit} style={{ color: getSuitColor(preview.card.suit) }}>
              {getSuitSymbol(preview.card.suit)}
            </span>
            <span className={styles.cardName}>{preview.card.name}</span>
            <span className={styles.number}>{preview.card.number}</span>
          </div>
          <div className={styles.cardDesc}>{getCardDescription(preview.card)}</div>
        </div>
      ) : (
        <div className={styles.generalContent}>
          <div className={styles.generalHeader}>
            <div className={styles.generalName}>{preview.general.name}</div>
            <div className={styles.generalMeta}>
              <span>{ROLE_LABEL[preview.general.role]}</span>
              <span>体力 {preview.general.maxHp}</span>
            </div>
          </div>
          <div className={styles.skillList}>
            {preview.general.skills.map(skill => (
              <div key={skill.id} className={styles.skillEntry}>
                <div className={styles.skillTitle}>
                  <span>{skill.name}</span>
                  <span className={styles.skillType}>{SKILL_TYPE_LABEL[skill.type]}</span>
                </div>
                <div className={styles.skillDesc}>{skill.description}</div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
