import type {
  Abacus,
  Gesture,
  OpponentResult,
  Problem,
  ProblemRecord,
  SolvePlan,
} from './types';
import type { Rank } from './opponents';
import { createAbacus, readNumber, applyGesture } from './abacus';
import { solveProblem } from './planner';
import { simulateOpponent } from './opponents';
import { evaluatePlayer, type ProblemScore } from './compliance';

export interface BattleState {
  problems: Problem[];
  rank: Rank;
  plans: SolvePlan[];
  index: number;
  abacus: Abacus;
  gestures: Gesture[];
  startedAt: number;
  problemStartedAt: number;
  records: ProblemRecord[];
  finished: boolean;
  seedBase: number;
}

export function createBattle(problems: Problem[], rank: Rank, seedBase = 1): BattleState {
  const plans = problems.map(solveProblem);
  const state: BattleState = {
    problems,
    rank,
    plans,
    index: 0,
    abacus: createAbacus(),
    gestures: [],
    startedAt: Date.now(),
    problemStartedAt: Date.now(),
    records: [],
    finished: false,
    seedBase,
  };
  return state;
}

export function currentPlan(state: BattleState): SolvePlan {
  return state.plans[state.index];
}

/** 玩家拨一颗珠；越界返回 false 且不改变算盘 */
export function playerApply(state: BattleState, g: Gesture): boolean {
  try {
    applyGesture(state.abacus, g);
    state.gestures.push(g);
    return true;
  } catch {
    return false;
  }
}

export function currentReading(state: BattleState): number {
  return readNumber(state.abacus, currentPlan(state).unitRod);
}

/** 玩家提交本题（读数等于答案即可提交，合规性另行计分） */
export function submitProblem(state: BattleState, now: number): ProblemRecord | null {
  const plan = currentPlan(state);
  const timeMs = now - state.problemStartedAt;
  const score: ProblemScore = evaluatePlayer(plan, state.gestures, timeMs);
  const opponent: OpponentResult = simulateOpponent(plan, state.rank, state.seedBase + state.index);
  const playerWins = score.correct && timeMs < opponent.timeMs;
  const record: ProblemRecord = {
    problem: plan.problem,
    plan,
    score,
    opponent,
    playerWins,
  };
  state.records.push(record);
  return record;
}

export function advanceProblem(state: BattleState, now: number): boolean {
  if (state.index + 1 >= state.plans.length) {
    state.finished = true;
    return false;
  }
  state.index++;
  state.abacus = createAbacus();
  state.gestures = [];
  state.problemStartedAt = now;
  return true;
}

export function totalScore(records: ProblemRecord[]): number {
  if (!records.length) return 0;
  return Math.round(records.reduce((s, r) => s + r.score.score, 0) / records.length);
}

export function playerWinsCount(records: ProblemRecord[]): number {
  return records.filter((r) => r.playerWins).length;
}
