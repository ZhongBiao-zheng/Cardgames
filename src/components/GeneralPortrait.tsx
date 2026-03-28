import type { MouseEvent } from 'react'
import type { General, Card, GeneralId } from '../engine/types'
import { GENERALS } from '../engine/generals'
import styles from './GeneralPortrait.module.css'

interface Props {
  general: General
  hp: number
  maxHp: number
  identity: 'lord' | 'spy'
  isActive: boolean
  weapon: Card | null
  armor: Card | null
  judgeArea?: Card[]
  bench: GeneralId[]
  handCount: number
  faceDown?: boolean
  onFocus?: (general: General) => void
  onSkillClick?: (skillId: string) => void
  onEquipFocus?: (card: Card) => void
  skillEnabled?: Record<string, boolean>
  onHoverGeneral?: (general: General, event: MouseEvent<HTMLElement>) => void
  onHoverCard?: (card: Card, event: MouseEvent<HTMLElement>) => void
  onHoverEnd?: () => void
  highlightedEquip?: 'weapon' | 'armor' | null
}

export default function GeneralPortrait({
  general, hp, maxHp, identity, isActive,
  weapon, armor, judgeArea = [], bench, handCount, faceDown = false,
  onFocus, onSkillClick, onEquipFocus, skillEnabled = {}, onHoverGeneral, onHoverCard, onHoverEnd,
  highlightedEquip = null,
}: Props) {
  const hearts = Array.from({ length: maxHp }, (_, i) => i < hp)

  return (
    <div
      className={[styles.portrait, isActive ? styles.active : ''].join(' ')}
      onClick={() => onFocus?.(general)}
      onMouseEnter={event => onHoverGeneral?.(general, event)}
      onMouseLeave={onHoverEnd}
      style={{ cursor: onFocus ? 'pointer' : 'default' }}
    >
      {/* General info */}
      <div className={styles.generalInfo}>
        <div className={styles.name}>{general.name}</div>
        <div className={styles.hearts}>
          {hearts.map((full, i) => (
            <img
              key={i}
              src={full ? '/heart-full.svg' : '/heart-empty.svg'}
              className={styles.heartIcon}
              alt={full ? '♥' : '♡'}
            />
          ))}
        </div>
        <span className={[styles.identity, identity === 'lord' ? styles.lord : styles.spy].join(' ')}>
          {identity === 'lord' ? '主公' : '内奸'}
        </span>
      </div>

      {/* Skills */}
      <div className={styles.skills}>
        {general.skills.map(skill => {
          const isClickable = skill.type === 'active' && !!onSkillClick
          const isEnabled = isClickable && (skillEnabled[skill.id] !== false)
          return (
            <button
              key={skill.id}
              className={[styles.skillBtn, isEnabled ? styles.skillActive : ''].join(' ')}
              title={skill.description}
              disabled={!isEnabled}
              onClick={e => {
                e.stopPropagation()
                if (isEnabled) onSkillClick!(skill.id)
              }}
            >
              {skill.name}
            </button>
          )
        })}
      </div>

      {/* Equipment */}
      <div className={styles.equips}>
        <div
          className={[styles.equipSlot, weapon ? styles.filled : '', highlightedEquip === 'weapon' ? styles.equipActive : ''].join(' ')}
          onClick={e => { e.stopPropagation(); weapon && onEquipFocus?.(weapon) }}
          onMouseEnter={e => weapon && onHoverCard?.(weapon, e)}
          onMouseLeave={onHoverEnd}
          style={{ cursor: weapon && onEquipFocus ? 'pointer' : 'default' }}
        >
          {weapon ? weapon.name : '武器'}
        </div>
        <div
          className={[styles.equipSlot, armor ? styles.filled : '', highlightedEquip === 'armor' ? styles.equipActive : ''].join(' ')}
          onClick={e => { e.stopPropagation(); armor && onEquipFocus?.(armor) }}
          onMouseEnter={e => armor && onHoverCard?.(armor, e)}
          onMouseLeave={onHoverEnd}
          style={{ cursor: armor && onEquipFocus ? 'pointer' : 'default' }}
        >
          {armor ? armor.name : '防具'}
        </div>
      </div>

      {/* Judge area (乐不思蜀, 兵粮寸断) — shown sideways */}
      {judgeArea.length > 0 && (
        <div className={styles.judgeArea}>
          {judgeArea.map(card => (
            <div
              key={card.id}
              className={styles.judgeCard}
              title={card.name}
              onClick={e => {
                e.stopPropagation()
                onEquipFocus?.(card)
              }}
              onMouseEnter={e => onHoverCard?.(card, e)}
              onMouseLeave={onHoverEnd}
            >
              {card.name}
            </div>
          ))}
        </div>
      )}

      {/* Hand count (for AI) */}
      {faceDown && (
        <div className={styles.handCount}>手牌 ×{handCount}</div>
      )}

      {/* Bench generals */}
      {bench.length > 0 && (
        <div className={styles.bench}>
          {bench.map(id => (
            <div key={id} className={[styles.benchCard, faceDown ? styles.benchHidden : ''].join(' ')}>
              {faceDown ? '?' : GENERALS[id]?.name ?? id}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
