import type { Abacus, Gesture, Phase, RuleAction, RuleKind } from './types';
import { applyGestures, rodValue } from './abacus';

const CN = ['零', '一', '二', '三', '四', '五', '六', '七', '八', '九'];
export const cnDigit = (n: number): string => CN[n] ?? String(n);

/** 直加/直减时，数字 n 对应的标准拨珠（常规档：顶珠至多一颗靠梁）。
 *  直减时 lower 最多取 4（5 必须靠顶珠表示，不存在 5 颗下珠靠梁的状态）。 */
function directGestures(n: number, sign: 1 | -1): Gesture[] {
  const rod = 0; // rod 由调用方改写
  const gs: Gesture[] = [];
  if (n >= 5) gs.push({ rod, lower: 0, upper: sign });
  const low = n % 5;
  if (low > 0) gs.push({ rod, lower: sign * low, upper: 0 });
  return gs;
}

function atRod(gs: Gesture[], rod: number): Gesture[] {
  return gs.map((g) => ({ ...g, rod }));
}

export interface RuleDecision {
  kind: RuleKind;
  formula: string;
  gestures: Gesture[]; // 不含递归进位/借位
  /** 需要在左档 +1（进位）或 -1（借位） */
  carry?: 1 | -1;
}

/** 试算直加：标准拨法（一颗顶珠 + 至多四颗下珠）本档珠子够拨，
 *  且下珠相加不产生“满五换珠”（即下珠计数之和 < 5），也不进位。 */
function canDirectAdd(v: number, n: number): boolean {
  const upperCount = Math.floor(v / 5);
  const lowerCount = v % 5;
  const needUpper = n >= 5 ? 1 : 0;
  const needLower = n % 5;
  return (
    upperCount + needUpper <= 1 &&
    lowerCount + needLower <= 4 &&
    lowerCount + needLower < 5 &&
    v + n <= 9
  );
}

/** 试算直减：标准拨法要拨去的珠子当前是否都靠梁 */
function canDirectSub(v: number, n: number): boolean {
  if (v < n) return false;
  const upperCount = Math.floor(v / 5);
  const lowerCount = v % 5;
  const needUpper = n >= 5 ? 1 : 0;
  const needLower = n % 5;
  return upperCount >= needUpper && lowerCount >= needLower;
}

/** 加法口诀判定：在档值为 v 的档上加 n（1..9），返回本档口诀与拨珠 */
export function decideAdd(v: number, n: number, rod: number): RuleDecision {
  // 1. 直加：本档珠子够直接拨
  if (canDirectAdd(v, n)) {
    return {
      kind: 'direct-add',
      formula: `${cnDigit(n)}上${cnDigit(n)}`,
      gestures: atRod(directGestures(n, 1), rod),
    };
  }

  // 2. 满五加（n=1..4，本档无顶珠，下珠直加会满五：lower+n>=5，且不进位）
  if (n < 5 && v < 5 && v + n >= 5 && v + n < 10) {
    return {
      kind: 'full-five-add',
      formula: `${cnDigit(n)}下五去${cnDigit(5 - n)}`,
      gestures: [
        { rod, lower: 0, upper: 1 },
        { rod, lower: -(5 - n), upper: 0 },
      ],
    };
  }

  // 2b. 顶珠已靠梁、下珠相加满五且不进位（如 6+3=9、7+2=9）：
  //     顶珠不动，把下珠从 v%5 调整到 (v+n)%5，用“下五去几”的下珠手法
  if (n < 5 && v >= 5 && (v % 5) + n >= 5 && v + n <= 9) {
    const targetLower = (v + n) % 5;
    return {
      kind: 'full-five-add',
      formula: `${cnDigit(n)}下五去${cnDigit(5 - n)}`,
      gestures: [{ rod, lower: targetLower - (v % 5), upper: 0 }],
    };
  }

  // 3. 进十类：v+n>=10，本档最终为余数 (v+n-10)，左档进一
  const k = 10 - n; // 本档要去掉的补数
  // 3b. 破五进十加（n=6..9 且本档有顶珠）：去补数 k 需动顶珠，
  //     口诀“上几去五进一”。先把本档现有珠全部内清（去顶珠、去现有下珠），
  //     再按余数的标准珠形布回（余数>=5 用顶珠），左档进一。
  if (n >= 6 && v >= 5) {
    const remainder = v + n - 10; // 本档最终余数 0..9
    const gestures: Gesture[] = [
      { rod, lower: 0, upper: -1 },
      { rod, lower: -(v % 5), upper: 0 },
    ];
    if (remainder >= 5) gestures.push({ rod, lower: 0, upper: 1 });
    const remLower = remainder % 5;
    if (remLower > 0) gestures.push({ rod, lower: remLower, upper: 0 });
    return {
      kind: 'break-five-carry-add',
      formula: `${cnDigit(n)}上${cnDigit(n - 5)}去五进一`,
      gestures,
      carry: 1,
    };
  }

  // 3a. 进十加：本档直接去 k（直减法），左档进一
  return {
    kind: 'carry-add',
    formula: `${cnDigit(n)}去${cnDigit(k)}进一`,
    gestures: atRod(directGestures(k, -1), rod),
    carry: 1,
  };
}

/** 减法口诀判定：在档值为 v 的档上减 n（1..9） */
export function decideSub(v: number, n: number, rod: number): RuleDecision {
  // 1. 直减：本档珠子够直接拨去
  if (canDirectSub(v, n)) {
    return {
      kind: 'direct-sub',
      formula: `${cnDigit(n)}去${cnDigit(n)}`,
      gestures: atRod(directGestures(n, -1), rod),
    };
  }

  // 2. 破五减（n=1..4，本档有顶珠、下珠不够直减，且无需借位）
  if (n < 5 && v >= 5 && v >= n) {
    return {
      kind: 'break-five-sub',
      formula: `${cnDigit(n)}上${cnDigit(5 - n)}去五`,
      gestures: [
        { rod, lower: 5 - n, upper: 0 },
        { rod, lower: 0, upper: -1 },
      ],
    };
  }

  // 3. 退十类：v<n，需向左档借一
  const k = 10 - n; // 借十后本档还回的数（n=6..9 时 k=1..4）
  // 3b. 退十补五减（n=6..9）：还回的 k 是小个位数，但本档下珠已有占用、
  //     直加 k 会满五，必须“还五去几”（拨顶珠、拨去多余下珠）
  if (n >= 6 && v % 5 + k >= 5) {
    return {
      kind: 'borrow-repay-five-sub',
      formula: `${cnDigit(n)}退十还五去${cnDigit(5 - k)}`,
      gestures: [
        { rod, lower: 0, upper: 1 },
        { rod, lower: -(5 - k), upper: 0 },
      ],
      carry: -1,
    };
  }

  // 3a. 退十减：左档借一，本档还 k（直加）
  return {
    kind: 'borrow-sub',
    formula: `${cnDigit(n)}退十还${cnDigit(k)}`,
    gestures: atRod(directGestures(k, 1), rod),
    carry: -1,
  };
}

/** 左档能否直接 +1（一颗下珠的事），用于把进一并入当前口诀动作 */
function canDirectAddOne(v: number): boolean {
  return v < 9 && v % 5 < 4;
}
/** 左档能否直接 -1 */
function canDirectSubOne(v: number): boolean {
  return v % 5 >= 1;
}

const KIND_LABEL: Record<RuleKind, string> = {
  'direct-add': '直加',
  'full-five-add': '满五加',
  'carry-add': '进十加',
  'break-five-carry-add': '破五进十加',
  'direct-sub': '直减',
  'break-five-sub': '破五减',
  'borrow-sub': '退十减',
  'borrow-repay-five-sub': '退十补五减',
  'set-number': '布数',
  'clear-digit': '清去本档被乘数',
  'set-quotient': '置商',
};
export const kindLabel = (k: RuleKind): string => KIND_LABEL[k];

/**
 * 在指定档上加一位数 n，按口诀生成一个或多个 RuleAction并实时作用于算盘。
 * 进位在左档无法直加时，会按口诀递归生成新的动作（如 999+1 的连锁进位）。
 */
export function addDigit(
  ab: Abacus,
  rod: number,
  n: number,
  phase: Phase,
  actions: RuleAction[],
): void {
  const v = rodValue(ab, rod);
  const d = decideAdd(v, n, rod);
  const gestures = [...d.gestures];

  if (d.carry === 1) {
    const left = rod - 1;
    if (canDirectAddOne(rodValue(ab, left))) {
      gestures.push({ rod: left, lower: 1, upper: 0 });
    } else {
      // 左档 +1 自身需要口诀（满五或再进十），拆成连锁动作
      applyGestures(ab, gestures);
      actions.push(makeAction(d, phase, rod, gestures));
      addDigit(ab, left, 1, phase, actions);
      return;
    }
  }

  applyGestures(ab, gestures);
  actions.push(makeAction(d, phase, rod, gestures));
}

/** 在指定档上减一位数 n（借位递归同理） */
export function subDigit(
  ab: Abacus,
  rod: number,
  n: number,
  phase: Phase,
  actions: RuleAction[],
): void {
  const v = rodValue(ab, rod);
  const d = decideSub(v, n, rod);
  const gestures = [...d.gestures];

  if (d.carry === -1) {
    const left = rod - 1;
    if (canDirectSubOne(rodValue(ab, left))) {
      gestures.push({ rod: left, lower: -1, upper: 0 });
    } else {
      applyGestures(ab, gestures);
      actions.push(makeAction(d, phase, rod, gestures));
      subDigit(ab, left, 1, phase, actions);
      return;
    }
  }

  applyGestures(ab, gestures);
  actions.push(makeAction(d, phase, rod, gestures));
}

function makeAction(
  d: RuleDecision,
  phase: Phase,
  rod: number,
  gestures: Gesture[],
): RuleAction {
  return {
    formula: d.formula,
    kind: d.kind,
    phase,
    rod,
    gestures,
    note: `第${rod + 1}档（${KIND_LABEL[d.kind]}）：${d.formula}`,
  };
}

/** 布数：从空档把一位数字拨上去（一个动作，含上珠/下珠） */
export function setDigit(
  ab: Abacus,
  rod: number,
  digit: number,
  phase: Phase,
  actions: RuleAction[],
  kind: 'set-number' | 'set-quotient' = 'set-number',
  formulaText?: string,
): void {
  const gestures = atRod(directGestures(digit, 1), rod);
  applyGestures(ab, gestures);
  actions.push({
    formula: formulaText ?? `布${cnDigit(digit)}`,
    kind,
    phase,
    rod,
    gestures,
    note: `第${rod + 1}档${KIND_LABEL[kind]} ${digit}`,
  });
}

/**
 * 清掉某档被乘数原数（留头乘乘头位前使用）。
 * 留头乘的档位安排保证乘头位前本档只保留被乘数原数（次位积都落在本档右侧），
 * 因此这里只是本档内的直减或破五减，绝不向左借位。
 */
export function clearDigit(
  ab: Abacus,
  rod: number,
  digit: number,
  phase: Phase,
  actions: RuleAction[],
): void {
  const v = rodValue(ab, rod);
  let gestures: Gesture[];
  let formula: string;

  if (canDirectSub(v, digit)) {
    gestures = atRod(directGestures(digit, -1), rod);
    formula = `去${cnDigit(digit)}（清本档）`;
  } else {
    const d = decideSub(v, digit, rod);
    if (d.carry) throw new Error(`清档不应触发借位：档 ${rod} 值 ${v} 去 ${digit}`);
    gestures = d.gestures;
    formula = `去${cnDigit(digit)}（清本档，${d.formula}）`;
  }

  applyGestures(ab, gestures);
  actions.push({
    formula,
    kind: 'clear-digit',
    phase,
    rod,
    gestures,
    note: `第${rod + 1}档清去被乘数 ${digit}`,
  });
}
