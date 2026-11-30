import type { Problem, ProblemSet } from './types';

function make(id: string, op: Problem['op'], a: number, b: number): Problem {
  const answer = op === '+' ? a + b : op === '-' ? a - b : op === '×' ? a * b : a / b;
  return { id, op, a, b, answer, text: `${a} ${op} ${b}` };
}

export const PROBLEM_SETS: ProblemSet[] = [
  {
    id: 'rookie',
    name: '入门直拨赛',
    description: '以直加直减为主，先把口诀手感练熟。',
    problems: [
      make('r1', '+', 23, 65),
      make('r2', '-', 89, 34),
      make('r3', '+', 120, 250),
      make('r4', '-', 468, 57),
    ],
  },
  {
    id: 'five-ten',
    name: '破五进十进阶赛',
    description: '满五、破五、进十、连锁进位集中出现，步数差距全在口诀选择上。',
    problems: [
      make('f1', '+', 44, 11), // 满五加
      make('f2', '+', 56, 27), // 破五进十加
      make('f3', '+', 99, 2), // 连锁进位
      make('f4', '-', 89, 47), // 直减（下珠/顶珠够直去）
      make('f5', '-', 82, 47), // 破五减 + 退十补五减
      make('f6', '-', 53, 7), // 退十补五减
      make('f7', '-', 100, 7), // 连锁借位（退十减）
    ],
  },
  {
    id: 'mul-div',
    name: '乘除口诀大师赛',
    description: '留头乘与商除，一档一档走，全是整除题。',
    problems: [
      make('m1', '×', 37, 48),
      make('m2', '×', 58, 69),
      make('m3', '×', 125, 8),
      make('d1', '÷', 864, 36),
      make('d2', '÷', 1728, 48),
      make('d3', '÷', 625, 25),
    ],
  },
  {
    id: 'grand',
    name: '全能擂台赛',
    description: '加减乘除混合八题，与高段位对手一决高下。',
    problems: [
      make('g1', '+', 375, 468),
      make('g2', '-', 1024, 567),
      make('g3', '+', 88, 96),
      make('g4', '×', 96, 37),
      make('g5', '×', 26, 43),
      make('g6', '÷', 936, 72),
      make('g7', '÷', 312, 13),
      make('g8', '-', 500, 126),
    ],
  },
];

export function findSet(id: string): ProblemSet {
  const s = PROBLEM_SETS.find((x) => x.id === id);
  if (!s) throw new Error(`未知题套：${id}`);
  return s;
}
