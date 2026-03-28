import { useState } from 'react'
import styles from './IdentityReveal.module.css'

interface Props {
  onDone: (playerGoesFirst: boolean) => void
}

export default function IdentityReveal({ onDone }: Props) {
  const [spyPos] = useState(() => Math.random() < 0.5 ? 0 : 1)
  const [flipped, setFlipped] = useState<number | null>(null)
  const [revealed, setRevealed] = useState(false)

  function handlePick(pos: number) {
    if (flipped !== null) return
    setFlipped(pos)
    setTimeout(() => setRevealed(true), 800)
  }

  const playerIsSpy = flipped === spyPos
  const identity = playerIsSpy ? '内奸' : '主公'
  const identityDesc = playerIsSpy
    ? '先手，首回合少摸1张。'
    : '后手，对手先行动。'

  return (
    <main className={styles.shell}>
      <section className={styles.stage}>
        <div className={styles.header}>
          <div className={styles.badge}>Identity Draw</div>
          <h1 className={styles.title}>身份抽取</h1>
          <p className={styles.hint}>翻开一张身份牌。</p>
        </div>

        <div className={styles.cards}>
          {[0, 1].map(pos => {
            const isFlipped = flipped === pos
            const isSpy = pos === spyPos
            return (
              <div
                key={pos}
                className={[
                  styles.card,
                  isFlipped ? styles.flipped : '',
                  flipped !== null && !isFlipped ? styles.otherFlipped : '',
                ].join(' ')}
                onClick={() => handlePick(pos)}
              >
                <div className={styles.cardInner}>
                  <div className={styles.cardFront}>
                    <div className={styles.cardSeal}>汉</div>
                    <div className={styles.cardBack}>身份</div>
                  </div>
                  <div className={styles.cardRear}>
                    <div className={[
                      styles.identityLabel,
                      isSpy ? styles.spy : styles.lord,
                    ].join(' ')}>
                      {isSpy ? '内奸' : '主公'}
                    </div>
                    <div className={styles.identityIcon}>{isSpy ? '锋' : '令'}</div>
                    <div className={styles.identityTip}>
                      {isSpy ? '先手' : '后手'}
                    </div>
                  </div>
                </div>
              </div>
            )
          })}
        </div>

        {revealed && (
          <div className={[styles.result, playerIsSpy ? styles.spyResult : styles.lordResult].join(' ')}>
            <div className={styles.resultEyebrow}>你的身份</div>
            <div className={styles.resultTitle}>{identity}</div>
            <div className={styles.resultDesc}>{identityDesc}</div>
            <button className={styles.btn} onClick={() => onDone(playerIsSpy)}>
              进入选将
            </button>
          </div>
        )}
      </section>
    </main>
  )
}
