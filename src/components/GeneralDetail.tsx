import type { General } from '../engine/types'
import { ROLE_LABEL, SKILL_TYPE_LABEL } from './detailMeta'
import styles from './GeneralDetail.module.css'

interface Props {
  general: General | null
}

export default function GeneralDetail({ general }: Props) {
  return (
    <div className={styles.panel}>
      {general ? (
        <div className={styles.content}>
          <div className={styles.sectionLabel}>固定详情区</div>
          <div className={styles.name}>{general.name}</div>
          <div className={styles.meta}>
            <span className={styles.role}>{ROLE_LABEL[general.role]}</span>
            <span className={styles.hp}>体力 ♥ {general.maxHp}</span>
          </div>
          <div className={styles.skills}>
            {general.skills.map(skill => (
              <div key={skill.id} className={styles.skillEntry}>
                <div className={styles.skillHeader}>
                  <span className={styles.skillName}>{skill.name}</span>
                  <span className={styles.skillType}>{SKILL_TYPE_LABEL[skill.type]}</span>
                </div>
                <div className={styles.skillDesc}>{skill.description}</div>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div className={styles.empty}>
          点击武将<br />查看技能介绍
        </div>
      )}
    </div>
  )
}
