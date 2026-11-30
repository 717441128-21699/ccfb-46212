// 珠算核心类型定义

/** 单次拨珠动作（原子动作）：在某一档拨动珠子 */
export interface Gesture {
  /** 档位序号，0 = 最左档 */
  rod: number;
  /** 拨上的下珠数量（靠梁为正），负数表示拨去 */
  lower: number;
  /** 拨上的上珠数量（靠梁为正，一档两颗上珠，常规只用一颗），负数表示拨去 */
  upper: number;
}

/** 口诀大类 */
export type RuleKind =
  | 'direct-add'
  | 'full-five-add'
  | 'carry-add'
  | 'break-five-carry-add'
  | 'direct-sub'
  | 'break-five-sub'
  | 'borrow-sub'
  | 'borrow-repay-five-sub'
  | 'set-number'
  | 'clear-digit'
  | 'set-quotient';

/** 一步口诀：可能由一到多个原子拨珠组成（如破五进十要拨多次） */
export interface RuleAction {
  formula: string;
  kind: RuleKind;
  phase: Phase;
  rod: number;
  gestures: Gesture[];
  note: string;
}

export type Phase =
  | { kind: 'setup' }
  | { kind: 'add-sub'; operandIndex: number; digitIndex: number; value: number }
  | { kind: 'mul'; aIndex: number; bIndex: number; partial: number }
  | { kind: 'div'; step: number; quotientDigit: number };

export type Operator = '+' | '-' | '×' | '÷';

export interface Problem {
  id: string;
  op: Operator;
  a: number;
  b: number;
  answer: number;
  text: string;
}

export interface ProblemSet {
  id: string;
  name: string;
  description: string;
  problems: Problem[];
}

export interface Abacus {
  rodCount: number;
  lower: number[];
  upper: number[];
}

export interface SolvePlan {
  problem: Problem;
  actions: RuleAction[];
  unitRod: number;
  finalValue: number;
}

export interface OpponentTimelineItem {
  actionIndex: number;
  atMs: number;
  mistake: boolean;
  formula: string;
  rod: number;
}

export interface OpponentResult {
  rankId: string;
  rankName: string;
  timeMs: number;
  gestureCount: number;
  travel: number;
  mistakes: number;
  timeline: OpponentTimelineItem[];
}

/** 一道题的对战记录（复盘页用） */
export interface ProblemRecord {
  problem: Problem;
  plan: SolvePlan;
  score: import('./compliance').ProblemScore;
  opponent: OpponentResult;
  /** 玩家是否赢下这一题（用时更短且答案正确） */
  playerWins: boolean;
}

export type Screen = 'select' | 'battle' | 'review';
