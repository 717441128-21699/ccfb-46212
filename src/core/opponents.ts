import type { OpponentResult, OpponentTimelineItem, RuleAction, SolvePlan } from './types';
import { planStats } from './planner';

export interface Rank {
  id: string;
  name: string;
  title: string;
  /** 每个原子拨珠的基础耗时 ms */
  baseMs: number;
  /** 每跨一档的附加耗时 ms */
  travelMs: number;
  /** 每步口诀拨错的概率（拨错需回头改） */
  mistakeRate: number;
  /** 一次拨错的固定回头修正耗时 ms */
  correctionMs: number;
  color: string;
}

export const RANKS: Rank[] = [
  { id: 'pupil', name: '学童', title: '刚背熟口诀', baseMs: 280, travelMs: 110, mistakeRate: 0.12, correctionMs: 1400, color: '#8a94a6' },
  { id: 'skilled', name: '熟手', title: '街面账房', baseMs: 190, travelMs: 75, mistakeRate: 0.055, correctionMs: 1100, color: '#3f8f5b' },
  { id: 'expert', name: '能手', title: '银号先生', baseMs: 135, travelMs: 50, mistakeRate: 0.02, correctionMs: 850, color: '#2f6fb0' },
  { id: 'master', name: '高手', title: '珠算教头', baseMs: 98, travelMs: 34, mistakeRate: 0.008, correctionMs: 650, color: '#9a5fc0' },
  { id: 'grandmaster', name: '国手', title: '指尖无影', baseMs: 72, travelMs: 22, mistakeRate: 0.002, correctionMs: 500, color: '#c07a2f' },
];

export function findRank(id: string): Rank {
  const r = RANKS.find((x) => x.id === id);
  if (!r) throw new Error(`未知段位：${id}`);
  return r;
}

/** 可复现的确定性随机数（mulberry32） */
function rng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s |= 0;
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * 电脑对手模拟：
 * 用时 = 原子拨珠数 × 基础手速 + 跨档总距离 × 每档耗时 + 拨错修正。
 * 因此拨珠步数越多、手指跨档越远，用时必然越长；段位越高手速越快、拨错越少。
 */
export function simulateOpponent(plan: SolvePlan, rank: Rank, seed = 1): OpponentResult {
  const { gestures, travel } = planStats(plan);
  const random = rng(seed + hashString(plan.problem.id + rank.id));

  let time = 0;
  let lastRod = -1;
  let mistakes = 0;
  const timeline: OpponentTimelineItem[] = [];

  plan.actions.forEach((action: RuleAction, actionIndex) => {
    for (const g of action.gestures) {
      time += rank.baseMs;
      if (lastRod >= 0) time += Math.abs(g.rod - lastRod) * rank.travelMs;
      lastRod = g.rod;
    }
    let mistake = false;
    if (random() < rank.mistakeRate) {
      mistake = true;
      mistakes++;
      // 回头改：固定修正耗时 + 从当前档回到本动作档再拨一遍
      time += rank.correctionMs + rank.baseMs * action.gestures.length;
      for (const g of action.gestures) {
        time += Math.abs(g.rod - lastRod) * rank.travelMs;
        lastRod = g.rod;
      }
    }
    timeline.push({ actionIndex, atMs: Math.round(time), mistake, formula: action.formula, rod: action.rod });
  });

  return {
    rankId: rank.id,
    rankName: rank.name,
    timeMs: Math.round(time),
    gestureCount: gestures,
    travel,
    mistakes,
    timeline,
  };
}

function hashString(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}
