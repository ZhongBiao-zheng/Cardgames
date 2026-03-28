import styles from './ModeSelectScreen.module.css'

interface Props {
  onBack: () => void
  onSelectMode: () => void
}

const UPCOMING_MODES = ['2v2', '军争场', '身份局']

export default function ModeSelectScreen({ onBack, onSelectMode }: Props) {
  return (
    <main className={styles.shell}>
      <section className={styles.header}>
        <button className={styles.backButton} onClick={onBack}>
          返回首页
        </button>
        <div>
          <div className={styles.eyebrow}>模式选择</div>
          <h1 className={styles.title}>1v1 对战</h1>
          <p className={styles.subtitle}>
            身份抽取、选将、出场顺序、正式对局。
          </p>
        </div>
      </section>

      <section className={styles.grid}>
        <article className={[styles.modeCard, styles.activeCard].join(' ')}>
          <div className={styles.modeTag}>现已开放</div>
          <h2 className={styles.modeTitle}>1v1 对战</h2>
          <p className={styles.modeDescription}>
            单人对战模式，完整体验身份、选将与对局流程。
          </p>
          <ul className={styles.modeMeta}>
            <li>对手：规则型对手</li>
            <li>流程：身份 / 选将 / 开战</li>
            <li>节奏：单局快速完成</li>
          </ul>
          <button className={styles.enterButton} onClick={onSelectMode}>
            进入对局
          </button>
        </article>

        <aside className={styles.sidePanel}>
          <div className={styles.panelTitle}>更多模式开发中</div>
          <p className={styles.panelText}>
            当前先聚焦 1v1 体验，多人模式后续开放。
          </p>
          <div className={styles.comingSoonList}>
            {UPCOMING_MODES.map(mode => (
              <div key={mode} className={styles.comingSoonItem}>
                <span>{mode}</span>
                <span className={styles.comingSoonBadge}>开发中</span>
              </div>
            ))}
          </div>
        </aside>
      </section>
    </main>
  )
}
