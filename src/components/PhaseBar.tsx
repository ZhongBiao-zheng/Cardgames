import type { StateFrom } from 'xstate'
import type { gameMachine } from '../engine/GameMachine'
import styles from './PhaseBar.module.css'

const PHASES = [
  { label: '开始', key: 'turnStart' },
  { label: '判定', key: 'judgePhase' },
  { label: '摸牌', key: 'drawPhase' },
  { label: '出牌', key: 'playPhase' },
  { label: '弃牌', key: 'discardPhase' },
  { label: '结束', key: 'turnEnd' },
]

interface Props {
  state: StateFrom<typeof gameMachine>
}

export default function PhaseBar({ state }: Props) {
  function isActive(key: string): boolean {
    // Use string-based matching to avoid XState strict type issues
    const stateValue = JSON.stringify(state.value)
    return stateValue.includes(key)
  }

  return (
    <div className={styles.bar}>
      {PHASES.map(p => (
        <div key={p.key} className={[styles.phase, isActive(p.key) ? styles.active : ''].join(' ')}>
          {p.label}
        </div>
      ))}
    </div>
  )
}
