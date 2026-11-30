import { describe, expect, it } from 'vitest';
import { PROBLEM_SETS, findSet } from '../src/core/problems';
import { solveProblem, planStats } from '../src/core/planner';
import { decideAdd, decideSub } from '../src/core/rules';
import { RANKS } from '../src/core/opponents';
import { readNumber, createAbacus, applyGestures } from '../src/core/abacus';
import type { Problem } from '../src/core/types';

const allProblems = (): Problem[] => PROBLEM_SETS.flatMap((s) => s.problems);

describe('加法口诀判定', () => {
  it('直加：本档够拨', () => {
    expect(decideAdd(1, 3, 0).kind).toBe('direct-add'); // 1+3 下珠够
    expect(decideAdd(0, 6, 0).kind).toBe('direct-add');
  });

  it('满五加：下珠加起来满五换顶珠', () => {
    expect(decideAdd(4, 1, 0).kind).toBe('full-five-add');
    expect(decideAdd(4, 2, 0).formula).toBe('二下五去三');
    expect(decideAdd(2, 3, 0).kind).toBe('full-five-add');
  });

  it('进十加：本档直去补数', () => {
    expect(decideAdd(1, 9, 0).kind).toBe('carry-add');
    expect(decideAdd(2, 8, 0).formula).toBe('八去二进一');
  });

  it('破五进十加：本档有顶珠、去补数需动顶珠', () => {
    expect(decideAdd(8, 6, 0).kind).toBe('break-five-carry-add');
    expect(decideAdd(8, 7, 0).formula).toBe('七上二去五进一');
    expect(decideAdd(9, 8, 0).kind).toBe('break-five-carry-add');
    expect(decideAdd(4, 7, 0).kind).toBe('carry-add'); // 无顶珠，七去三进一
  });
});

describe('减法口诀判定', () => {
  it('直减', () => {
    expect(decideSub(9, 3, 0).kind).toBe('direct-sub');
  });
  it('破五减', () => {
    expect(decideSub(5, 2, 0).kind).toBe('break-five-sub');
    expect(decideSub(6, 4, 0).formula).toBe('四上一去五');
  });
  it('退十减', () => {
    expect(decideSub(3, 9, 0).formula).toBe('九退十还一');
    expect(decideSub(0, 6, 0).kind).toBe('borrow-sub'); // 还四：下珠直加
  });
  it('退十补五减', () => {
    // 本档 v=3（有下珠）减 7：还回的 5 要顶珠且得去掉原有下珠
    expect(decideSub(3, 7, 0).kind).toBe('borrow-repay-five-sub');
    expect(decideSub(3, 7, 0).formula).toBe('七退十还五去二');
    // 本档空档减 5：还五只需拨顶珠，属退十减
    expect(decideSub(0, 5, 0).formula).toBe('五退十还五');
    expect(decideSub(0, 5, 0).kind).toBe('borrow-sub');
  });
});

describe('全题求解：读数 == 正确答案', () => {
  for (const p of allProblems()) {
    it(`${p.text} = ${p.answer}`, () => {
      const plan = solveProblem(p);
      expect(plan.finalValue).toBe(p.answer);
      // 独立重放全部手势，按计划给出的个位档再读一次
      const ab = createAbacus();
      for (const a of plan.actions) applyGestures(ab, a.gestures);
      expect(readNumber(ab, plan.unitRod)).toBe(p.answer);
    });
  }
});

describe('同一道题：破五/进十的步数严格多于直加', () => {
  it('44+11（满五）比 42+11（直加）动作多', () => {
    const fullFive = solveProblem(findSet('five-ten').problems[0]); // 44+11
    const direct = solveProblem({
      id: 'x', op: '+', a: 42, b: 11, answer: 53, text: '42 + 11',
    });
    expect(planStats(fullFive).gestures).toBeGreaterThan(planStats(direct).gestures);
  });

  it('56+27（破五进十）比 52+21（直加为主）步数多', () => {
    const carry = solveProblem(findSet('five-ten').problems[1]); // 56+27
    const direct = solveProblem({
      id: 'y', op: '+', a: 52, b: 21, answer: 73, text: '52 + 21',
    });
    expect(planStats(carry).gestures).toBeGreaterThan(planStats(direct).gestures);
  });

  it('加法四类口诀在题套中均真实出现', () => {
    const kinds = new Set<string>();
    for (const p of findSet('five-ten').problems.filter((x) => x.op === '+')) {
      for (const a of solveProblem(p).actions) kinds.add(a.kind);
    }
    for (const k of ['direct-add', 'full-five-add', 'carry-add', 'break-five-carry-add']) {
      expect(kinds.has(k)).toBe(true);
    }
  });

  it('减法四类口诀在题套中均真实出现', () => {
    const kinds = new Set<string>();
    for (const p of findSet('five-ten').problems.filter((x) => x.op === '-')) {
      for (const a of solveProblem(p).actions) kinds.add(a.kind);
    }
    for (const k of ['direct-sub', 'break-five-sub', 'borrow-sub', 'borrow-repay-five-sub']) {
      expect(kinds.has(k)).toBe(true);
    }
  });
});

describe('留头乘与商除逐档正确', () => {
  it('留头乘 37×48：清档与乘积档位安排正确', () => {
    const p = findSet('mul-div').problems[0];
    const plan = solveProblem(p);
    expect(plan.finalValue).toBe(1776);
    expect(plan.actions.some((a) => a.kind === 'clear-digit')).toBe(true);
    const mulPhases = plan.actions.filter((a) => a.phase.kind === 'mul');
    // 每位被乘数：先次位后末位…头位最后（同一 aIndex 内 bIndex 顺序）
    const order = mulPhases.map((a) =>
      a.phase.kind === 'mul' ? `${a.phase.aIndex}:${a.phase.bIndex}` : '',
    ).filter((s) => s.includes(':'));
    expect(order[0]).toBe('0:0'); // 被乘数个位 7 先处理，先乘次位（末位）
    expect(order[order.length - 1]).toBe('1:1'); // 头位乘法排在最后
  });

  it('商除 864÷36、1728÷48 均整除且含置商动作', () => {
    for (const id of ['d1', 'd2', 'd3']) {
      const p = findSet('mul-div').problems.find((x) => x.id === id)!;
      const plan = solveProblem(p);
      expect(plan.finalValue).toBe(p.answer);
      expect(plan.actions.some((a) => a.kind === 'set-quotient')).toBe(true);
    }
  });
});

describe('连锁进位/借位', () => {
  it('99+2 连锁进位读数 101，动作数多于 89+2', () => {
    const chain = solveProblem({ id: 'c1', op: '+', a: 99, b: 2, answer: 101, text: '99 + 2' });
    const plain = solveProblem({ id: 'c2', op: '+', a: 89, b: 2, answer: 91, text: '89 + 2' });
    expect(chain.finalValue).toBe(101);
    expect(planStats(chain).gestures).toBeGreaterThan(planStats(plain).gestures);
  });
  it('100-7 连锁借位读数 93', () => {
    const plan = solveProblem(findSet('five-ten').problems[6]);
    expect(plan.finalValue).toBe(93);
  });
});

describe('上二下五结构约束', () => {
  it('所有计划的拨珠均不越界（下珠 0..5、上珠 0..2）', () => {
    const ab = createAbacus();
    for (const p of allProblems()) {
      const plan = solveProblem(p);
      for (const a of plan.actions) applyGestures(ab, a.gestures);
      expect(ab.lower.every((v) => v >= 0 && v <= 5)).toBe(true);
      expect(ab.upper.every((v) => v >= 0 && v <= 2)).toBe(true);
      for (let i = 0; i < ab.rodCount; i++) {
        ab.lower[i] = 0;
        ab.upper[i] = 0;
      }
    }
  });
});

describe('题套与段位配置完整', () => {
  it('四个题套、五个段位', () => {
    expect(PROBLEM_SETS).toHaveLength(4);
    expect(RANKS).toHaveLength(5);
  });
  it('除法题全部整除', () => {
    for (const p of allProblems().filter((x) => x.op === '÷')) {
      expect(Number.isInteger(p.a / p.b)).toBe(true);
    }
  });
});
