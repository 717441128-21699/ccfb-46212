import type { Abacus, Phase, Problem, RuleAction, SolvePlan } from './types';
import { UNIT_ROD, createAbacus, readNumber, rodValue } from './abacus';
import { addDigit, clearDigit, setDigit, subDigit } from './rules';

const digitsOf = (n: number): number[] => String(n).split('').map(Number);

/** 把一个多位数按位加到算盘上：个位落在 unitsRod，逐位走加法口诀（含连锁进位） */
function addValueAtUnits(
  ab: Abacus,
  value: number,
  unitsRod: number,
  phase: Phase,
  actions: RuleAction[],
): void {
  const ds = digitsOf(value);
  for (let k = ds.length - 1; k >= 0; k--) {
    const digit = ds[k];
    if (digit === 0) continue;
    addDigit(ab, unitsRod - (ds.length - 1 - k), digit, phase, actions);
  }
}

/** 把一个多位数按减法口诀从算盘上拨去 */
function subValueAtUnits(
  ab: Abacus,
  value: number,
  unitsRod: number,
  phase: Phase,
  actions: RuleAction[],
): void {
  const ds = digitsOf(value);
  for (let k = 0; k < ds.length; k++) {
    const digit = ds[k];
    if (digit === 0) continue;
    subDigit(ab, unitsRod - (ds.length - 1 - k), digit, phase, actions);
  }
}

/** 布数：把整数从最高位到个位逐档拨上，个位落在 unitRod */
function placeNumber(
  ab: Abacus,
  value: number,
  unitRod: number,
  phase: Phase,
  actions: RuleAction[],
): void {
  const ds = digitsOf(value);
  const startRod = unitRod - (ds.length - 1);
  ds.forEach((digit, i) => {
    if (digit !== 0) setDigit(ab, startRod + i, digit, phase, actions);
  });
}

function solveAddSub(ab: Abacus, p: Problem): RuleAction[] {
  const actions: RuleAction[] = [];
  const setup: Phase = { kind: 'setup' };
  placeNumber(ab, p.a, UNIT_ROD, setup, actions);

  const bDigits = digitsOf(p.b);
  bDigits.forEach((digit, leftToRightIdx) => {
    if (digit === 0) return;
    const placeFromUnit = bDigits.length - 1 - leftToRightIdx;
    const rod = UNIT_ROD - placeFromUnit;
    const phase: Phase = {
      kind: 'add-sub',
      operandIndex: 0,
      digitIndex: leftToRightIdx,
      value: digit * 10 ** placeFromUnit,
    };
    if (p.op === '+') addDigit(ab, rod, digit, phase, actions);
    else subDigit(ab, rod, digit, phase, actions);
  });
  return actions;
}

/**
 * 留头乘（上二下五，被乘数居左、积区在右，物理分离互不侵入）：
 * 被乘数 n 位、乘数 m 位。被乘数个位布在档 R=UNIT_ROD-m，其第 p 位（个位 p=0）
 * 在档 R-p；最终积的个位落在 UNIT_ROD，位权 w 的数字落在档 UNIT_ROD-w。
 * 处理顺序：被乘数末位→首位；每位先乘乘数“次位→…→末位”（真实位权 jw=0..m-2），
 * 头位（位权 m-1）留到最后，乘头位前先在本档内直减/破五清去被乘数（无借位）。
 */
function solveMul(ab: Abacus, p: Problem): RuleAction[] {
  const actions: RuleAction[] = [];
  const setup: Phase = { kind: 'setup' };
  const aDigits = digitsOf(p.a);
  const bDigits = digitsOf(p.b);
  const n = aDigits.length;
  const m = bDigits.length;
  const R = UNIT_ROD - m; // 被乘数个位档
  placeNumber(ab, p.a, R, setup, actions);
  const rodOfWeight = (w: number) => UNIT_ROD - w;

  for (let i = n - 1; i >= 0; i--) {
    const ai = aDigits[i];
    if (ai === 0) continue;
    const pw = n - 1 - i; // 该被乘数位的真实位权
    const r = R - pw;

    // 留头：先乘真实位权 jw=0（末位）…m-2（次位）
    for (let jw = 0; jw <= m - 2; jw++) {
      const bj = bDigits[m - 1 - jw];
      if (bj === 0) continue;
      const prod = ai * bj;
      const phase: Phase = { kind: 'mul', aIndex: pw, bIndex: jw, partial: prod };
      addValueAtUnits(ab, prod, rodOfWeight(pw + jw), phase, actions);
    }

    // 头位：先清本档被乘数，再乘加（头位真实位权 m-1）
    const head = bDigits[0];
    const headPhase: Phase = { kind: 'mul', aIndex: pw, bIndex: m - 1, partial: ai * head };
    clearDigit(ab, r, ai, headPhase, actions);
    if (head !== 0) {
      addValueAtUnits(ab, ai * head, rodOfWeight(pw + m - 1), headPhase, actions);
    }
  }
  return actions;
}

/**
 * 商除（整除题）：
 * 被除数个位布在 UNIT_ROD；估商（够除隔位商、不够除挨位商），置商后
 * 按位减积；估商用整数试算保证整除与余数条件，减积逐档走减法口诀。
 * 商的个位档 = UNIT_ROD - 除数位数（864÷36 的商 24 个位落在 UNIT_ROD-2）。
 */
function solveDiv(ab: Abacus, p: Problem): { actions: RuleAction[]; quotientUnitRod: number } {
  const actions: RuleAction[] = [];
  const setup: Phase = { kind: 'setup' };
  placeNumber(ab, p.a, UNIT_ROD, setup, actions);

  const d = p.b;
  const m = digitsOf(d).length;
  let R = p.a;
  let step = 0;

  while (R > 0) {
    step++;
    const digitsR = digitsOf(R).length;
    const headRod = UNIT_ROD - (digitsR - 1);
    const enough = R >= d * 10 ** (digitsR - m); // 够除
    const qRod = headRod - (enough ? m + 1 : m);

    // 估商：从 9 往下试，满足 S*10^e ≤ R 且余数小于 d*10^e
    let q = 0;
    let S = 0;
    let e = 0;
    for (let trial = 9; trial >= 1; trial--) {
      const product = trial * d;
      const exp = digitsR - digitsOf(product).length;
      if (exp < 0) continue;
      const sub = product * 10 ** exp;
      const rem = R - sub;
      if (rem >= 0 && rem < d * 10 ** exp) {
        q = trial;
        S = product;
        e = exp;
        break;
      }
    }
    if (q === 0) throw new Error(`商除估商失败：${p.text}，余数 ${R}`);

    const phase: Phase = { kind: 'div', step, quotientDigit: q };
    setDigit(ab, qRod, q, phase, actions, 'set-quotient', `商${q}（${enough ? '隔位商' : '挨位商'}）`);

    // 减积：S 的个位落在 UNIT_ROD - e
    subValueAtUnits(ab, S, UNIT_ROD - e, phase, actions);
    R -= S * 10 ** e;
  }
  // 商的个位档即最后一次（最靠右）置商所在档
  const quotientRods = actions.filter((a) => a.kind === 'set-quotient').map((a) => a.rod);
  const quotientUnitRod = Math.max(...quotientRods);
  return { actions, quotientUnitRod };
}

export function solveProblem(problem: Problem): SolvePlan {
  const ab = createAbacus();
  let actions: RuleAction[];
  let unitRod = UNIT_ROD;
  switch (problem.op) {
    case '+':
    case '-':
      actions = solveAddSub(ab, problem);
      break;
    case '×':
      actions = solveMul(ab, problem);
      break;
    case '÷': {
      const r = solveDiv(ab, problem);
      actions = r.actions;
      unitRod = r.quotientUnitRod;
      break;
    }
  }
  const finalValue = readNumber(ab, unitRod);
  return { problem, actions, unitRod, finalValue };
}

/** 计划的拨珠统计：原子动作数与跨档距离（供电脑对手计时） */
export function planStats(plan: SolvePlan): { gestures: number; travel: number } {
  let gestures = 0;
  let travel = 0;
  let lastRod = -1;
  for (const action of plan.actions) {
    for (const g of action.gestures) {
      gestures++;
      if (lastRod >= 0) travel += Math.abs(g.rod - lastRod);
      lastRod = g.rod;
    }
  }
  return { gestures, travel };
}

/** 每一步口诀动作之后算盘应当呈现的读数（合规校验的检查点） */
export function planCheckpoints(plan: SolvePlan): number[] {
  const ab = createAbacus();
  const points: number[] = [];
  for (const action of plan.actions) {
    for (const g of action.gestures) {
      ab.lower[g.rod] += g.lower;
      ab.upper[g.rod] += g.upper;
    }
    points.push(readNumber(ab, plan.unitRod));
  }
  return points;
}

export { rodValue };
