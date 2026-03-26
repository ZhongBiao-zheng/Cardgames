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
  generals: GeneralId[];        // 4 generals in hand after draft
  selectedGenerals: GeneralId[]; // 3 chosen, in order (index 0 = first)
  currentGeneralIndex: number;   // which of selectedGenerals is active
  currentHp: number;
  maxHp: number;
  hand: Card[];
  weapon: Card | null;
  armor: Card | null;
  judgeArea: Card[];
  killCount: number;             // kills used this turn
  extraKillUsed: boolean;        // 吕布陷阵 used this game
}

export interface ResponseEntry {
  card: Card;
  playedBy: 'player' | 'opponent';
}

export type PendingEffectType =
  | 'kill' | 'duel' | 'trick' | 'nanman' | 'wanjian' | 'shuiyan';

export interface PendingEffect {
  type: PendingEffectType;
  source: 'player' | 'opponent';
  target: 'player' | 'opponent';
  card: Card;
  damage?: number;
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
  selectedCard: Card | null;     // card selected in hand (not yet played)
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
