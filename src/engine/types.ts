export type Suit = 'spade' | 'heart' | 'diamond' | 'club';
export type CardType = 'basic' | 'trick' | 'equip';

export interface Card {
  id: string;
  name: string;
  type: CardType;
  suit: Suit;
  number: number; // 1-13
  subtype?: string; // e.g. 'kill' | 'dodge' | 'peach' | 'duel' | 'weapon' | 'armor' ...
}

export type GeneralId =
  | 'guanyu' | 'zhangfei' | 'ganning'
  | 'zhugeliang' | 'simayi' | 'diaochan'
  | 'zhaoyun' | 'sunquan'
  | 'caocao' | 'lvbu';

export type GeneralRole = 'damage' | 'control' | 'support' | 'burst';

export interface Skill {
  id: string;
  name: string;
  description: string;
  type: 'active' | 'passive' | 'entry';
  priority: number; // 10=skill, 5=equip, 0=base
}

export interface General {
  id: GeneralId;
  name: string;
  maxHp: number;
  role: GeneralRole;
  skills: Skill[];
}

export type Identity = 'lord' | 'spy';

export interface PlayerState {
  identity: Identity;
  generals: GeneralId[];
  selectedGenerals: GeneralId[];
  currentGeneralIndex: number;
  currentHp: number;
  maxHp: number;
  hand: Card[];
  weapon: Card | null;
  armor: Card | null;
  judgeArea: Card[];
  killCount: number;
  extraKillUsed: boolean;
  zhihengUsed: boolean;
}

export interface ResponseEntry {
  card: Card;
  playedBy: 'player' | 'opponent';
}

export type PendingEffectType =
  | 'kill' | 'duel' | 'nanman' | 'wanjian' | 'shuiyan'
  | 'shunqian' | 'guohe' | 'bingliang' | 'leyou';

export interface PendingEffect {
  type: PendingEffectType;
  source: 'player' | 'opponent';
  target: 'player' | 'opponent';
  card: Card;
  damage?: number;
  qingangActive?: boolean;   // 青釭剑: specifically blocks dodge cards (not 八卦阵)
  dodgesRequired?: number;   // 吕布无双: need 2 dodges
  killsRequired?: number;    // 吕布无双决斗: need 2 kills
  baguaUsed?: boolean;       // 八卦阵 already flipped once this event
  awaitingPlayerChoice?: boolean;
  awaitingShuiyanChoice?: boolean;
  awaitingNullify?: boolean;
}

export interface GameContext {
  drawPile: Card[];
  discardPile: Card[];
  player: PlayerState;
  opponent: PlayerState;
  currentTurn: 'player' | 'opponent';
  turnNumber: number;
  responseStack: ResponseEntry[];
  pendingEffect: PendingEffect | null;
  selectedCard: Card | null;
  selectedCards: Card[];        // 丈八蛇矛: multi-select buffer
  lastPlayedCard: Card | null;
  lastDiscardedCard: Card | null;  // 过河拆桥: show discarded card on battlefield
  guanxingCards: Card[] | null;
  pendingJudgeCard: Card | null;  // judge card waiting for player to flip
  pendingDeath: 'player' | 'opponent' | null;  // who is dying and can use peach
  entrySkillAnnounce: string | null;  // entry skill announcement text
  forceTurnEnd: boolean;  // 貂蝉登场技：立刻结束当前回合
  pendingDamage: { who: 'player' | 'opponent'; amount: number } | null;  // 张飞据守: pending damage before apply
  guicaiActive: boolean;  // 司马懿鬼才: can replace judge card
  skipPlayPhase: boolean;   // 乐不思蜀 judge failed
  skipDrawPhase: boolean;   // 兵粮寸断 judge failed
  log: string[];
}

// Draft phase types
export type DraftStep = 'lord1' | 'spy2a' | 'spy2b' | 'lord2a' | 'lord2b' | 'spy1' | 'order';

export interface DraftState {
  step: DraftStep;
  playerPrivate: GeneralId[];    // 2 private generals for player
  opponentPrivate: GeneralId[];  // 2 private generals for AI
  publicPool: GeneralId[];       // 6 public generals (4 face-up, 2 face-down)
  faceDownIndices: number[];     // indices in publicPool that are face-down
  playerPicked: GeneralId[];     // generals player has picked so far
  opponentPicked: GeneralId[];   // generals AI has picked so far
  playerOrder: GeneralId[];      // final 3 in chosen order
  opponentOrder: GeneralId[];    // final 3 in chosen order (hidden)
}
