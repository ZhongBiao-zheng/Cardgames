import styles from './HomeScreen.module.css'

interface Props {
  onStart: () => void
}

const FEATURES = [
  {
    title: '身份开局',
    description: '翻开身份牌，决定先后手。',
  },
  {
    title: '选将博弈',
    description: '公共武将池与私有武将混合选将。',
  },
  {
    title: '即时对局',
    description: '浏览器内完成一局 1v1 对战。',
  },
]

export default function HomeScreen({ onStart }: Props) {
  return (
    <main className={styles.shell}>
      <section className={styles.hero}>
        <div className={styles.badge}>Browser Demo</div>
        <h1 className={styles.title}>三国杀 1v1</h1>
        <p className={styles.subtitle}>
          抽身份 --〉选将出场顺序 --〉开始游戏，一套流程打完一局 1v1。
        </p>

        <div className={styles.actions}>
          <button className={styles.primaryButton} onClick={onStart}>
            开始游戏
          </button>
          <div className={styles.note}>当前开放 1v1 Demo。</div>
        </div>
      </section>

      <section className={styles.featureGrid} aria-label="游戏特色">
        {FEATURES.map(feature => (
          <article key={feature.title} className={styles.featureCard}>
            <h2 className={styles.featureTitle}>{feature.title}</h2>
            <p className={styles.featureDescription}>{feature.description}</p>
          </article>
        ))}
      </section>
    </main>
  )
}
