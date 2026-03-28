import type { Card, General } from '../engine/types'

const CARD_DESCRIPTIONS: Record<string, string> = {
  kill: '造成1点伤害，可被【闪】抵消。',
  dodge: '抵消一次【杀】或【万箭齐发】。',
  peach: '回复1点体力。',
  duel: '双方依次出【杀】，先断者受伤。',
  shunqian: '获得对手的一张手牌或装备。',
  guohe: '弃置对手的一张手牌或装备。',
  wuzhong: '摸2张牌。',
  wuxie: '抵消一张正在结算的锦囊。',
  nanman: '对手出【杀】，否则受1点伤害。',
  wanjian: '对手出【闪】，否则受1点伤害。',
  shuiyan: '对手弃一件装备，或受1点伤害。',
  bingliang: '置入判定区。判定失败时跳过摸牌。',
  leyou: '置入判定区。判定失败时跳过出牌。',
  weapon: '装备后获得武器效果。',
  armor: '装备后获得防具效果。',
}

const EQUIP_DESCRIPTIONS: Record<string, string> = {
  'zhuge-liannu': '出牌阶段，【杀】无次数限制。',
  'zhangba-shemao': '两张手牌可当【杀】使用。',
  'qinggang-jian': '你使用的【杀】不可被【闪】响应。',
  'guanshi-fu': '【杀】被闪避后，可弃2张牌令其继续生效。',
  'hanbing-jian': '【杀】造成伤害时，可改为弃对手2张牌。',
  'bagua-zhen': '判定为红色时，视为打出【闪】。',
  'renwang-dun': '黑色【杀】对你无效。',
}

export const ROLE_LABEL: Record<General['role'], string> = {
  damage: '输出',
  control: '控制',
  support: '辅助',
  burst: '爆发',
}

export const SKILL_TYPE_LABEL: Record<General['skills'][number]['type'], string> = {
  active: '主动',
  passive: '被动',
  entry: '登场技',
}

export function getSuitSymbol(suit: Card['suit']): string {
  return { spade: '♠', heart: '♥', diamond: '♦', club: '♣' }[suit] ?? ''
}

export function getSuitColor(suit: Card['suit']): string {
  return suit === 'heart' || suit === 'diamond' ? '#c0392b' : '#1f2933'
}

export function getSuitLabel(suit: Card['suit']): string {
  return {
    spade: '黑桃',
    heart: '红桃',
    diamond: '方片',
    club: '梅花',
  }[suit] ?? suit
}

export function getCardTypeLabel(card: Card): string {
  if (card.type === 'basic') return '基本牌'
  if (card.type === 'trick') return '锦囊牌'
  return '装备牌'
}

export function getCardSubtypeLabel(card: Card): string {
  switch (card.subtype) {
    case 'kill':
      return '杀'
    case 'dodge':
      return '闪'
    case 'peach':
      return '桃'
    case 'duel':
      return '决斗'
    case 'shunqian':
      return '顺手牵羊'
    case 'guohe':
      return '过河拆桥'
    case 'wuzhong':
      return '无中生有'
    case 'wuxie':
      return '无懈可击'
    case 'nanman':
      return '南蛮入侵'
    case 'wanjian':
      return '万箭齐发'
    case 'shuiyan':
      return '水淹七军'
    case 'bingliang':
      return '兵粮寸断'
    case 'leyou':
      return '乐不思蜀'
    case 'weapon':
      return '武器'
    case 'armor':
      return '防具'
    default:
      return card.name
  }
}

export function getCardDescription(card: Card): string {
  return EQUIP_DESCRIPTIONS[card.id] ?? CARD_DESCRIPTIONS[card.subtype ?? ''] ?? '暂无描述'
}
