import { useState } from 'react';
import type { ProblemRecord } from '../core/types';
import { actionDescription } from '../core/compliance';
import { kindLabel } from '../core/rules';
import { totalScore, playerWinsCount } from '../core/game';
import { gestureText } from '../core/abacus-util';

interface Props {
  records: ProblemRecord[];
  onReplay: () => void;
  onHome: () => void;
}

export function ReviewScreen({ records, onReplay, onHome }: Props) {
  const [openIdx, setOpenIdx] = useState(0);
  const record = records[openIdx];
  const wins = playerWinsCount(records);
  const avg = totalScore(records);
  const totalViolations = records.reduce((s, r) => s + r.score.violations, 0);

  return (
    <div className="screen review-screen">
      <header className="page-head">
        <h1>赛后复盘</h1>
        <p className="subtitle">逐题对照口诀步骤、拨珠明细与电脑时间线</p>
      </header>

      <section className="summary-grid">
        <div className="summary-card"><span className="num">{avg}</span><span className="lbl">平均口诀合规分</span></div>
        <div className="summary-card"><span className="num">{wins}/{records.length}</span><span className="lbl">赢下题数</span></div>
        <div className="summary-card"><span className="num">{totalViolations}</span><span className="lbl">不合规拨珠次数</span></div>
        <div className="summary-card"><span className="num">{record?.opponent.rankName ?? ''}</span><span className="lbl">对手段位</span></div>
      </section>

      <div className="review-tabs">
        {records.map((r, i) => (
          <button
            key={r.problem.id}
            className={`tab ${i === openIdx ? 'active' : ''} ${r.playerWins ? 'tab-win' : 'tab-lose'}`}
            onClick={() => setOpenIdx(i)}
          >
            {r.problem.text}
          </button>
        ))}
      </div>

      {record && (
        <section className="card review-detail">
          <div className="detail-head">
            <h2>{record.problem.text} = {record.problem.answer}</h2>
            <div className="detail-stats">
              <span>你的拨珠 <b>{record.score.playerGestures}</b></span>
              <span>标准拨珠 <b>{record.score.canonicalGestures}</b></span>
              <span>跨档距离 <b>{record.opponent.travel}</b></span>
              <span>电脑步数 <b>{record.opponent.gestureCount}</b></span>
              <span>电脑用时 <b>{(record.opponent.timeMs / 1000).toFixed(2)}s</b></span>
              <span>你的用时 <b>{(record.score.timeMs / 1000).toFixed(2)}s</b></span>
            </div>
          </div>

          <h3>标准口诀逐步分解（电脑与你都应按此走）</h3>
          <ol className="action-list">
            {record.plan.actions.map((a, i) => {
              const tl = record.opponent.timeline[i];
              return (
                <li key={i} className="action-row">
                  <span className="step-no">{i + 1}</span>
                  <span className={`kind-badge kind-${a.kind}`}>{kindLabel(a.kind)}</span>
                  <div className="action-body">
                    <div className="action-formula">{a.formula}</div>
                    <div className="action-gestures">
                      {a.gestures.map((g, j) => (
                        <code key={j}>{gestureText(g)}</code>
                      ))}
                    </div>
                    <div className="action-note">{actionDescription(a)}</div>
                  </div>
                  <span className={`opp-time ${tl?.mistake ? 'mistake' : ''}`}>
                    {tl ? `${(tl.atMs / 1000).toFixed(2)}s` : ''}
                    {tl?.mistake && <em>拨错·回头改</em>}
                  </span>
                </li>
              );
            })}
          </ol>

          <h3>你的拨珠合规明细</h3>
          <ul className="step-list">
            {record.score.steps.map((s, i) => (
              <li key={i} className={s.compliant ? 'ok' : 'bad'}>
                <span className="step-mark">{s.compliant ? '✓' : '✗'}</span>
                <span>{s.detail}</span>
              </li>
            ))}
          </ul>
          {record.score.violations === 0 && record.score.correct && (
            <p className="perfect">全部拨珠符合口诀，零违规！</p>
          )}
        </section>
      )}

      <div className="start-bar">
        <button className="ghost-btn" onClick={onHome}>返回选题</button>
        <button className="primary-btn" onClick={onReplay}>再来一场 →</button>
      </div>
    </div>
  );
}
