import type { Abacus, Gesture } from './types';

/** 标准档位数（13 档，个位固定在第 10 档，见 planner） */
export const ROD_COUNT = 13;
export const UNIT_ROD = 9; // 0 基，最右第 4 档为个位，左侧留 9 档供乘除置商/积

export function createAbacus(rodCount = ROD_COUNT): Abacus {
  return {
    rodCount,
    lower: new Array(rodCount).fill(0),
    upper: new Array(rodCount).fill(0),
  };
}

export function cloneAbacus(a: Abacus): Abacus {
  return { rodCount: a.rodCount, lower: [...a.lower], upper: [...a.upper] };
}

/** 某一档当前表示的数（下 1 颗 = 1，上 1 颗 = 5，第二颗上珠 = 10） */
export function rodValue(a: Abacus, rod: number): number {
  return a.lower[rod] + a.upper[rod] * 5;
}

/** 一次原子拨珠作用到算盘上；非法拨珠抛错（引擎保证不会产生非法序列）。
 *  珠算约定：下珠至多 4 颗靠梁（满 5 用顶珠），上珠 2 颗（第二颗仅进位/大数时用）。 */
export function applyGesture(a: Abacus, g: Gesture): void {
  const nl = a.lower[g.rod] + g.lower;
  const nu = a.upper[g.rod] + g.upper;
  if (nl < 0 || nl > 4 || nu < 0 || nu > 2) {
    throw new Error(
      `非法拨珠：档 ${g.rod} 下珠 ${a.lower[g.rod]}→${nl}，上珠 ${a.upper[g.rod]}→${nu}`,
    );
  }
  a.lower[g.rod] = nl;
  a.upper[g.rod] = nu;
}

export function applyGestures(a: Abacus, gs: Gesture[]): void {
  for (const g of gs) applyGesture(a, g);
}

/**
 * 从算盘读数：以 unitRod 为个位，向左依次为十/百…，向右为小数（本游戏无小数）。
 * 高位的零档自然不贡献数值。
 */
export function readNumber(a: Abacus, unitRod: number): number {
  let value = 0;
  for (let rod = 0; rod < a.rodCount; rod++) {
    const place = unitRod - rod; // 该档是 10 的几次方
    if (place < 0) continue;
    value += rodValue(a, rod) * 10 ** place;
  }
  return value;
}

/** 手势的等价判断（合规校验用） */
export function sameGesture(x: Gesture, y: Gesture): boolean {
  return x.rod === y.rod && x.lower === y.lower && x.upper === y.upper;
}

export function gestureText(g: Gesture): string {
  const parts: string[] = [];
  if (g.lower > 0) parts.push(`拨上下珠×${g.lower}`);
  if (g.lower < 0) parts.push(`拨去下珠×${-g.lower}`);
  if (g.upper > 0) parts.push(`拨上上珠×${g.upper}`);
  if (g.upper < 0) parts.push(`拨去上珠×${-g.upper}`);
  return `第${g.rod + 1}档 ` + parts.join('，');
}
