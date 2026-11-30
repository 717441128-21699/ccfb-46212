import { describe, expect, it } from 'vitest';
import { findSet } from '../src/core/problems';
import { solveProblem, planStats } from '../src/core/planner';
import { simulateOpponent, RANKS } from '../src/core/opponents';
import { evaluatePlayer } from '../src/core/compliance';
import type { Gesture } from '../src/core/types';

describe('电脑对手计时模型', () => {
  const easy = findSet('rookie').problems[0];
  const hard = findSet('grand').problems[3]; // 乘法，步数更多
  const rank = RANKS[1];

  it('用时随拨珠步数与跨档距离增加而增加', () => {
    const r1 = simulateOpponent(solveProblem(easy), rank, 7);
    const r2 = simulateOpponent(solveProblem(hard), rank, 7);
    expect(r2.gestureCount).toBeGreaterThan(r1.gestureCount);
    expect(r2.travel).toBeGreaterThanOrEqual(r1.travel);
    expect(r2.timeMs).toBeGreaterThan(r1.timeMs);
  });

  it('同段位同种子可复现', () => {
    const plan = solveProblem(easy);
    const a = simulateOpponent(plan, rank, 42);
    const b = simulateOpponent(plan, rank, 42);
    expect(a.timeMs).toBe(b.timeMs);
    expect(a.mistakes).toBe(b.mistakes);
  });

  it('段位越高手速越快、拨错期望越少（大样本）', () => {
    const plan = solveProblem(findSet('five-ten').problems[1]);
    const low = RANKS[0];
    const high = RANKS[4];
    let lowMistakes = 0;
    let highMistakes = 0;
    let lowTime = 0;
    let highTime = 0;
    for (let seed = 1; seed <= 60; seed++) {
      lowMistakes += simulateOpponent(plan, low, seed).mistakes;
      highMistakes += simulateOpponent(plan, high, seed).mistakes;
      lowTime += simulateOpponent(plan, low, seed).timeMs;
      highTime += simulateOpponent(plan, high, seed).timeMs;
    }
    expect(lowMistakes).toBeGreaterThan(highMistakes);
    expect(lowTime).toBeGreaterThan(highTime);
  });

  it('基础用时严格等于 步数×手速 + 跨档×单价（无拨错时）', () => {
    const plan = solveProblem(easy);
    const perfect = { ...rank, mistakeRate: 0 };
    const r = simulateOpponent(plan, perfect, 1);
    const { gestures, travel } = planStats(plan);
    expect(r.timeMs).toBe(gestures * rank.baseMs + travel * rank.travelMs);
    expect(r.mistakes).toBe(0);
  });

  it('复盘时间线逐步递增且长度等于口诀动作数', () => {
    const plan = solveProblem(easy);
    const r = simulateOpponent(plan, rank, 3);
    expect(r.timeline).toHaveLength(plan.actions.length);
    for (let i = 1; i < r.timeline.length; i++) {
      expect(r.timeline[i].atMs).toBeGreaterThanOrEqual(r.timeline[i - 1].atMs);
    }
  });
});

describe('玩家合规评分', () => {
  const problem = findSet('five-ten').problems[0]; // 44+11 满五加
  const plan = solveProblem(problem);

  it('严格按标准手势拨：满分且零违规', () => {
    const gestures: Gesture[] = [];
    for (const a of plan.actions) gestures.push(...a.gestures);
    const score = evaluatePlayer(plan, gestures, 5000);
    expect(score.correct).toBe(true);
    expect(score.violations).toBe(0);
    expect(score.score).toBe(100);
  });

  it('绕过口诀直接摆出结果：结果对也扣分', () => {
    const plan2 = solveProblem(problem);
    // 从空档直接摆出最终结果 55：十位、个位各只拨一颗顶珠（值 5），跳过全部运算口诀
    const unit = plan2.unitRod;
    const shortcut: Gesture[] = [unit - 1, unit].map((rod) => ({ rod, upper: 1, lower: 0 }));
    const score = evaluatePlayer(plan2, shortcut, 2000);
    expect(score.correct).toBe(true);
    expect(score.violations).toBeGreaterThan(0);
    expect(score.score).toBeLessThan(100);
  });

  it('结果算错：零分', () => {
    const score = evaluatePlayer(plan, [{ rod: 9, upper: 1, lower: 0 }], 3000);
    expect(score.correct).toBe(false);
    expect(score.score).toBe(0);
  });

  it('中途多拨一颗再回正：记录违规但最终可满分以下通过', () => {
    const gestures: Gesture[] = [];
    for (const a of plan.actions) gestures.push(...a.gestures);
    // 在最前面塞一次多拨与回拨
    gestures.unshift({ rod: 9, lower: 1, upper: 0 });
    gestures.splice(1, 0, { rod: 9, lower: -1, upper: 0 });
    const score = evaluatePlayer(plan, gestures, 4000);
    expect(score.correct).toBe(true);
    expect(score.violations).toBeGreaterThan(0);
    expect(score.score).toBeLessThan(100);
  });
});
