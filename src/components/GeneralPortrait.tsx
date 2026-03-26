import type { General, Card, GeneralId } from '../engine/types'
import type { ActorRefFrom } from 'xstate'
import type { gameMachine } from '../engine/GameMachine'
import type { GameContext } from '../engine/types'
import { GENERALS } from '../engine/generals'
import styles from './GeneralPortrait.module.css'

type GameActor = ActorRefFrom<typeof gameMachine>

interface Props {
  general: General
  hp: number
  maxHp: number
  identity: 'lord' | 'spy'
  isActive: boolean
  weapon: Card | null
  armor: Card | null
  bench: GeneralId[]
  handCount: number
  faceDown?: boolean
  actor?: GameActor
  ctx?: GameContext
}

export default function GeneralPortrait({
  general, hp, maxHp, identity, isActive,
  weapon, armor, bench, handCount, faceDown = false,
  actor,
}: Props) {
  const hpPercent = (hp / maxHp) * 100
  const hpColor = hpPercent > 50 ? '#27ae60' : hpPercent > 25 ? '#f39c12' : '#c0392b'

  return (
    <div className={[styles.portrait, isActive ? styles.active : ''].join(' ')}>
      {/* General info */}
      <div className={styles.generalInfo}>
        <div className={styles.name}>{general.name}</div>
        <div className={styles.hpBar}>
          <div className={styles.hpFill} style={{ width: `${hpPercent}%`, background: hpColor }} />
        </div>
        <div className={styles.hpText}>{hp}/{maxHp} ♥</div>
        <span className={[styles.identity, identity === 'lord' ? styles.lord : styles.spy].join(' ')}>
          {identity === 'lord' ? '主公' : '内奸'}
        </span>
      </div>

      {/* Skills */}
      <div className={styles.skills}>
        {general.skills.map(skill => (
          <button
            key={skill.id}
            className={styles.skillBtn}
            title={skill.description}
            onClick={() => actor?.send({ type: 'USE_SKILL', skillId: skill.id })}
            disabled={!actor || skill.type === 'passive' || skill.type === 'entry'}
          >
            {skill.name}
          </button>
        ))}
      </div>

      {/* Equipment */}
      <div className={styles.equips}>
        <div className={[styles.equipSlot, weapon ? styles.filled : ''].join(' ')}>
          {weapon ? weapon.name : '武器'}
        </div>
        <div className={[styles.equipSlot, armor ? styles.filled : ''].join(' ')}>
          {armor ? armor.name : '防具'}
        </div>
      </div>

      {/* Hand count (for AI) or bench */}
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
