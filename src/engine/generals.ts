import type { General } from './types';

export const GENERALS: Record<string, General> = {
  guanyu: {
    id: 'guanyu',
    name: '关羽',
    maxHp: 4,
    role: 'damage',
    skills: [
      {
        id: 'wusheng',
        name: '武圣',
        description: '红牌当【杀】。',
        type: 'passive',
        priority: 10,
      },
      {
        id: 'yijue',
        name: '义绝',
        description: '登场时，视为使用【水淹七军】。',
        type: 'entry',
        priority: 10,
      },
    ],
  },

  zhangfei: {
    id: 'zhangfei',
    name: '张飞',
    maxHp: 4,
    role: 'damage',
    skills: [
      {
        id: 'paoxiao',
        name: '咆哮',
        description: '【杀】无次数限制。',
        type: 'passive',
        priority: 10,
      },
    ],
  },

  ganning: {
    id: 'ganning',
    name: '甘宁',
    maxHp: 4,
    role: 'damage',
    skills: [
      {
        id: 'qixi',
        name: '奇袭',
        description: '黑牌当【过河拆桥】。',
        type: 'passive',
        priority: 10,
      },
    ],
  },

  zhugeliang: {
    id: 'zhugeliang',
    name: '诸葛亮',
    maxHp: 3,
    role: 'control',
    skills: [
      {
        id: 'guanxing',
        name: '观星',
        description: '回合开始时，观看牌堆顶2张牌，调整顶/底顺序。',
        type: 'active',
        priority: 10,
      },
      {
        id: 'kongcheng',
        name: '空城',
        description: '无手牌时，不能成为【杀】和【决斗】的目标。',
        type: 'passive',
        priority: 10,
      },
    ],
  },

  simayi: {
    id: 'simayi',
    name: '司马懿',
    maxHp: 3,
    role: 'control',
    skills: [
      {
        id: 'guicai',
        name: '鬼才',
        description: '判定牌翻出后，可用手牌替换。',
        type: 'active',
        priority: 10,
      },
      {
        id: 'fankui',
        name: '反馈',
        description: '受到伤害后，获得伤害来源牌。',
        type: 'passive',
        priority: 10,
      },
    ],
  },

  diaochan: {
    id: 'diaochan',
    name: '貂蝉',
    maxHp: 3,
    role: 'control',
    skills: [
      {
        id: 'biyue',
        name: '闭月',
        description: '回合结束时，摸1张牌。',
        type: 'passive',
        priority: 10,
      },
      {
        id: 'dengchang',
        name: '登场技',
        description: '若在对手回合登场，立即结束该回合。',
        type: 'entry',
        priority: 10,
      },
    ],
  },

  zhaoyun: {
    id: 'zhaoyun',
    name: '赵云',
    maxHp: 4,
    role: 'support',
    skills: [
      {
        id: 'longdan',
        name: '龙胆',
        description: '【杀】与【闪】可互相转化。',
        type: 'passive',
        priority: 10,
      },
    ],
  },

  sunquan: {
    id: 'sunquan',
    name: '孙权',
    maxHp: 4,
    role: 'support',
    skills: [
      {
        id: 'zhiheng',
        name: '制衡',
        description: '出牌阶段限一次，最多弃置两张手牌，摸等量的牌。',
        type: 'active',
        priority: 10,
      },
    ],
  },

  caocao: {
    id: 'caocao',
    name: '曹操',
    maxHp: 5,
    role: 'burst',
    skills: [
      {
        id: 'jianxiong',
        name: '奸雄',
        description: '受到伤害后，获得造成伤害的牌。',
        type: 'passive',
        priority: 10,
      },
    ],
  },

  lvbu: {
    id: 'lvbu',
    name: '吕布',
    maxHp: 4,
    role: 'burst',
    skills: [
      {
        id: 'wushuang',
        name: '无双',
        description: '你的【杀】需两张【闪】响应；【决斗】需两张【杀】响应。',
        type: 'passive',
        priority: 10,
      },
    ],
  },
};

export const ALL_GENERAL_IDS = Object.keys(GENERALS) as (keyof typeof GENERALS)[];
