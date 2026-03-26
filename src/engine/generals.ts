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
        description: '你可以将任意一张红色牌当【杀】使用或打出。',
        type: 'passive',
        priority: 10,
      },
      {
        id: 'yijue',
        name: '义绝',
        description: '登场技：登场时视为使用一张【水淹七军】。',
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
        description: '你使用【杀】无次数限制。',
        type: 'passive',
        priority: 10,
      },
      {
        id: 'jushou',
        name: '据守',
        description: '当你受到伤害时，你可以弃置一张牌来抵消1点伤害。',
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
        description: '你可以将任意一张黑色锦囊牌当【顺手牵羊】使用。',
        type: 'passive',
        priority: 10,
      },
      {
        id: 'qinlue',
        name: '侵略',
        description: '每回合限一次：你使用【杀】造成伤害时，可额外造成1点伤害。',
        type: 'active',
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
        description: '回合开始时，你可以观看牌堆顶的5张牌并重新排列顺序。',
        type: 'active',
        priority: 10,
      },
      {
        id: 'kongcheng',
        name: '空城',
        description: '当你没有手牌时，你不能成为【杀】和【决斗】的目标。',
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
        description: '判定牌翻出后，你可以打出一张手牌替换判定牌。',
        type: 'active',
        priority: 10,
      },
      {
        id: 'fankui',
        name: '反馈',
        description: '当你受到伤害时，你可以获得造成伤害的来源牌。',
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
        id: 'lijian',
        name: '离间',
        description: '出牌阶段，你可以弃置一张手牌，视为对对手使用一张【决斗】。',
        type: 'active',
        priority: 10,
      },
      {
        id: 'biyue',
        name: '闭月',
        description: '回合结束时，你摸一张牌。',
        type: 'passive',
        priority: 10,
      },
      {
        id: 'dengchang',
        name: '登场技',
        description: '登场技：若在对手回合登场，对手回合立即结束。',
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
        description: '你可以将【杀】当【闪】，将【闪】当【杀】使用或打出。',
        type: 'passive',
        priority: 10,
      },
      {
        id: 'tianwei',
        name: '天威',
        description: '当你使用【杀】指定对手为目标时，你可以弃置一张牌，令其不能使用【闪】响应此【杀】。',
        type: 'active',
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
        description: '出牌阶段，你可以弃置任意张手牌，然后摸等量的牌。每回合限一次。',
        type: 'active',
        priority: 10,
      },
      {
        id: 'jiuyuan',
        name: '救援',
        description: '【桃】可以在任意时机使用（不限于濒死状态）。',
        type: 'passive',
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
        description: '当你受到伤害时，你可以获得造成伤害的牌。',
        type: 'passive',
        priority: 10,
      },
      {
        id: 'hujia',
        name: '护驾',
        description: '当你成为【杀】的目标时，你可以弃置一张装备牌来抵消此【杀】。',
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
        description: '当你使用【杀】时，对手需打出两张【闪】才能抵消。',
        type: 'passive',
        priority: 10,
      },
      {
        id: 'xianzhen',
        name: '陷阵',
        description: '出牌阶段，你可以额外使用一张【杀】。每局限一次。',
        type: 'active',
        priority: 10,
      },
    ],
  },
};

export const ALL_GENERAL_IDS = Object.keys(GENERALS) as (keyof typeof GENERALS)[];
