import { useEffect, useMemo, useRef, useState } from 'react';
import type { BattleState } from '../core/game';
import { currentPlan, currentReading, playerApply, submitProblem, advanceProblem } from '../core/game';
import { planStats } from '../core/planner';
import { nextCanonicalAction } from '../core/compliance';
import { kindLabel } from '../core/rules';
import { AbacusView } from './AbacusView';
import type { ProblemRecord } from '../core/types';

interface Props {
  state: BattleState;
  onFinish: () => void;
  onQuit: () => void;
}

export function BattleScreen({ state, onFinish, onQuit }: Props) {
  const plan = currentPlan(state);
  const [, force] = useState(0);
  const [now, setNow] = useState(Date.now());
  const [showHint, setShowHint] = useState(true);
  const [lastRecord, setLastRecord] = useState<ProblemRecord | null>(null);
  const timer = useRef<number | undefined>(undefined);

  const opponent = useMemo(
    () => state.records[state.index]?.opponent ?? null,
    [state.records, state.index],
  );
  const stats = useMemo(() => planStats(plan), [plan]);
  const hint = useMemo(() => nextCanonicalAction(plan, state.abacus), [plan, state.abacus, now]);

  useEffect(() => {
    timer.current = window.setInterval(() => setNow(Date.now()), 100);
    return () => window.clearInterval(timer.current);
  }, [state.index]);

  const elapsed = now - state.problemStartedAt;
  const oppTotal = opponent?.timeMs ?? simulatePlaceholder(plan, state);
  const progress = Math.min(100, (elapsed / oppTotal) * 100);
  const reading = currentReading(state);
  const isAnswer = reading === plan.problem.answer;

  const handleGesture = (g: Parameters<typeof playerApply>[1]) => {
    if (playerApply(state, g)) force((n) => n + 1);
  };

  const handleSubmit = () => {
    const rec = submitProblem(state, Date.now());
    if (!rec) return;
    setLastRecord(rec);
  };

  const handleNext = () => {
    setLastRecord(null);
    const hasMore = advanceProblem(state, Date.now());
    force((n) => n + 1);
    if (!hasMore) onFinish();
  };

  return (
    <div className="screen battle-screen">
      <header className="battle-top">
        <button className="ghost-btn" onClick={onQuit}>← 退赛</button>
        <div className="problem-pill">
          第 {state.index + 1}/{state.plans.length} 题 ·{' '}
          <strong>{plan.problem.text}</strong> = ?
        </div>
        <div className="timer">{(elapsed / 1000).toFixed(1)}s</div>
      </header>

      <div className="versus">
        <div className="racer player">
          <span className="racer-name">你</span>
          <div className="bar"><div className="bar-fill player-fill" style={{ width: `${progress}%` }} /></div>
        </div>
        <div className="racer cpu" style={{ '--rank-color': state.rank.color } as React.CSSProperties}>
          <span className="racer-name">电脑·{state.rank.name}</span>
          <div className="bar"><div className="bar-fill cpu-fill" style={{ width: `${progress}%` }} /></div>
        </div>
      </div>

      <AbacusView
        abacus={state.abacus}
        unitRod={plan.unitRod}
        hintRod={showHint ? hint?.rod ?? -1 : -1}
        onGesture={handleGesture}
        locked={!!lastRecord}
      />

      <div className="battle-panel">
        <div className="reading-box">
          <span className="reading-label">当前读数</span>
          <span className={`reading-value ${isAnswer ? 'is-answer' : ''}`}>{reading}</span>
          {isAnswer && <span className="answer-tag">与答案一致，可提交</span>}
        </div>

        <div className="hint-box">
          <label className="toggle">
            <input type="checkbox" checked={showHint} onChange={(e) => setShowHint(e.target.checked)} />
            显示口诀提示
          </label>
          {showHint && hint && (
            <div className="hint-content">
              <span className={`kind-badge kind-${hint.kind}`}>{kindLabel(hint.kind)}</span>
              <span className="formula">{hint.formula}</span>
              <span className="hint-note">{hint.note}</span>
            </div>
          )}
          <div className="plan-meta">
            本题标准拨珠 <b>{stats.gestures}</b> 次 · 跨档总距 <b>{stats.travel}</b> 档 ·
            你已拨 <b>{state.gestures.length}</b> 次
          </div>
        </div>

        <div className="actions">
          <button className="ghost-btn" onClick={() => { state.abacus = structuredClone(state.abacus); force((n)=>n+1); }}>
            刷新
          </button>
          {!lastRecord ? (
            <button className="primary-btn" disabled={!isAnswer} onClick={handleSubmit}>
              提交本题
            </button>
          ) : (
            <button className="primary-btn" onClick={handleNext}>
              {state.index + 1 >= state.plans.length ? '查看复盘 →' : '下一题 →'}
            </button>
          )}
        </div>
      </div>

      {lastRecord && (
        <div className={`result-toast ${lastRecord.playerWins ? 'win' : 'lose'}`}>
          {lastRecord.playerWins ? '✅ 你赢了这题！' : '⏱ 电脑更快或答案有误'}
          ｜ 得分 {lastRecord.score.score} ｜ 违规 {lastRecord.score.violations} 次 ｜
          电脑用时 {(lastRecord.opponent.timeMs / 1000).toFixed(2)}s
          （拨错 {lastRecord.opponent.mistakes} 次）
        </div>
      )}
    </div>
  );
}

function simulatePlaceholder(plan: ReturnType<typeof currentPlan>, state: BattleState): number {
  // 首次渲染还没生成对手记录时，用同段位参数预估总时长做进度条
  const { gestures, travel } = planStats(plan);
  return gestures * state.rank.baseMs + travel * state.rank.travelMs;
}
