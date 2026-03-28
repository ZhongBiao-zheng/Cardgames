import { describe, expect, it } from 'vitest'
import { GENERALS } from './generals'

describe('general skill definitions', () => {
  it('keeps only paoxiao for zhangfei', () => {
    expect(GENERALS.zhangfei.skills.map(skill => skill.id)).toEqual(['paoxiao'])
  })

  it('keeps only zhiheng for sunquan with the capped discard rule', () => {
    expect(GENERALS.sunquan.skills.map(skill => skill.id)).toEqual(['zhiheng'])
    expect(GENERALS.sunquan.skills[0].description).toContain('最多弃置两张手牌')
  })

  it('keeps only wushuang for lvbu with both kill and duel behavior', () => {
    expect(GENERALS.lvbu.skills.map(skill => skill.id)).toEqual(['wushuang'])
    expect(GENERALS.lvbu.skills[0].description).toContain('两张【闪】')
    expect(GENERALS.lvbu.skills[0].description).toContain('两张【杀】')
  })
})
