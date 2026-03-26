import { useEffect, useRef } from 'react'
import styles from './BattleLog.module.css'

interface Props {
  log: string[]
}

export default function BattleLog({ log }: Props) {
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (ref.current) {
      ref.current.scrollTop = ref.current.scrollHeight
    }
  }, [log])

  return (
    <div className={styles.log} ref={ref}>
      {log.map((entry, i) => (
        <div key={i} className={styles.entry}>{entry}</div>
      ))}
    </div>
  )
}
