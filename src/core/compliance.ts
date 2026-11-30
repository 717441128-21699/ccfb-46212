import type { Abacus, Gesture, RuleAction, SolvePlan } from './types';
import { applyGesture, cloneAbacus, createAbacus, readNumber } from './abacus';
import { planCheckpoints } from './planner';
import { gestureText } from './abacus-util';
import { kindLabel } from './rules';

export interface PlayerStep {
  gesture: Gesture;
  /** 该次拨珠后算盘读数 */
  afterValue: number;
  /** 是否符合口诀检查点（动作边界判定；动作内的过渡态继承动作结果） */
  compliant: boolean;
  /** 命中的口诀步骤序号（compliant 时有效，-1 表示未命中） */
  actionIndex: number;
  detail: string;
}

export interface ProblemScore {
  problemId: string;
  correct: boolean;
  expected: number;
  got: number;
  /** 玩家原子拨珠次数 */
  playerGestures: number;
  /** 标准口诀原子拨珠次数 */
  canonicalGestures: number;
  /** 不合规拨珠次数（多拨/漏拨/走错口诀） */
  violations: number;
  /** 单题得分 0..100 */
  score: number;
  steps: PlayerStep[];
  /** 完成用时 ms */
  timeMs: number;
}

function sameGesture(a: Gesture, b: Gesture): boolean {
  return a.rod === b.rod && a.lower === b.lower && a.upper === b.upper;
}

/** 把可能一次拨多颗珠的手势，展开成“每次只动一颗珠”的单位手势序列（与真人点击一致） */
export function expandToUnitGestures(gestures: Gesture[]): Gesture[] {
  const out: Gesture[] = [];
  for (const g of gestures) {
    for (let i = 0; i < Math.abs(g.lower); i++) {
      out.push({ rod: g.rod, lower: Math.sign(g.lower), upper: 0 });
    }
    for (let i = 0; i < Math.abs(g.upper); i++) {
      out.push({ rod: g.rod, lower: 0, upper: Math.sign(g.upper) });
    }
  }
  return out;
}

/**
 * 合规校验（以口诀动作为边界、单珠粒度匹配）：
 * 标准计划与玩家手势都先展开为单珠动作。逐步比对：
 *  - 属于当前口诀动作的单珠拨法记为合规（动作内过渡态不罚）；
 *  - 一个动作所需单珠拨齐后，读数必须命中该动作检查点，否则记错口诀；
 *  - 任何不属于当前动作的多拨/回拨/越界，每次记一次违规（结果对也扣分）；
 *  - 结束时漏掉的标准动作，每个记一次违规（直接摆结果、跳过口诀）。
 */
export function evaluatePlayer(
  plan: SolvePlan,
  playerGestures: Gesture[],
  timeMs: number,
): ProblemScore {
  const checkpoints = planCheckpoints(plan);
  const ab = createAbacus();
  // 每个标准动作对应的单珠序列
  const expectedByAction = plan.actions.map((a) => expandToUnitGestures(a.gestures));
  const playerUnits = expandToUnitGestures(playerGestures);

  let actionIdx = 0;
  let pending = [...(expectedByAction[0] ?? [])];
  let violations = 0;
  const steps: PlayerStep[] = [];
  let lastMatched = -1;

  const applySafe = (g: Gesture): boolean => {
    try {
      applyGesture(ab, g);
      return true;
    } catch {
      return false; // 越界手势不改变算盘（applyGesture 写入前抛错），仅记违规
    }
  };

  for (const gesture of playerUnits) {
    const ok = applySafe(gesture);
    const value = readNumber(ab, plan.unitRod);
    let compliant = false;
    let hitAction = -1;

    if (ok && actionIdx < plan.actions.length) {
      const pos = pending.findIndex((g) => sameGesture(g, gesture));
      if (pos >= 0) {
        pending.splice(pos, 1);
        if (pending.length === 0) {
          // 当前动作单珠拨齐：用检查点确认读数
          if (checkpoints[actionIdx] === value) {
            compliant = true;
            hitAction = actionIdx;
            lastMatched = actionIdx;
            actionIdx++;
            pending = actionIdx < plan.actions.length ? [...expectedByAction[actionIdx]] : [];
          } else {
            violations++; // 手势凑齐但读数不符，记错口诀
          }
        } else {
          hitAction = actionIdx; // 动作内过渡态
          compliant = true;
        }
      } else {
        violations++; // 不属于当前动作的多拨/回拨
      }
    } else {
      violations++;
    }

    steps.push({
      gesture,
      afterValue: value,
      compliant,
      actionIndex: hitAction,
      detail: `${gestureText(gesture)} → 读数 ${value}${
        hitAction >= 0 && plan.actions[hitAction]
          ? `（口诀：${plan.actions[hitAction].formula}）`
          : '（未按当前口诀）'
      }`,
    });
  }

  const got = readNumber(ab, plan.unitRod);
  const correct = got === plan.problem.answer;
  const canonicalGestures = expectedByAction.reduce((n, list) => n + list.length, 0);

  const missedActions = plan.actions.length - 1 - lastMatched;
  if (correct) violations += Math.max(0, missedActions);

  const score = correct ? Math.max(0, 100 - violations * 10) : 0;

  return {
    problemId: plan.problem.id,
    correct,
    expected: plan.problem.answer,
    got,
    playerGestures: playerUnits.length,
    canonicalGestures,
    violations,
    score,
    steps,
    timeMs,
  };
}

/** 复盘页用：某条标准口诀动作的完整说明 */
export function actionDescription(a: RuleAction): string {
  return `${kindLabel(a.kind)}「${a.formula}」：` + a.gestures.map(gestureText).join('；');
}

/** 给定当前算盘，返回下一步标准动作（提示按钮用） */
export function nextCanonicalAction(plan: SolvePlan, ab: Abacus): RuleAction | null {
  const value = readNumber(ab, plan.unitRod);
  const checkpoints = planCheckpoints(plan);
  let matched = -1;
  for (let i = 0; i < checkpoints.length; i++) {
    if (checkpoints[i] === value) {
      matched = i;
      break;
    }
  }
  return matched + 1 < plan.actions.length ? plan.actions[matched + 1] : null;
}

export function clonePlayerAbacus(ab: Abacus): Abacus {
  return cloneAbacus(ab);
}
