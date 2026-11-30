import { PROBLEM_SETS } from '../core/problems';
import { RANKS } from '../core/opponents';
import type { ProblemSet } from '../core/types';
import type { Rank } from '../core/opponents';

interface Props {
  onStart: (set: ProblemSet, rank: Rank) => void;
  selectedSet: string;
  selectedRank: string;
  onSelectSet: (id: string) => void;
  onSelectRank: (id: string) => void;
}

export function SelectScreen({
  onStart,
  selectedSet,
  selectedRank,
  onSelectSet,
  onSelectRank,
}: Props) {
  return (
    <div className="screen select-screen">
      <header className="page-head">
        <h1>珠算口诀竞速赛</h1>
        <p className="subtitle">上二下五 · 直加满五进十破五 · 留头乘商除 · 与电脑对手比手速</p>
      </header>

      <section className="card">
        <h2>第一步 · 选择比赛题套</h2>
        <div className="set-grid">
          {PROBLEM_SETS.map((s) => (
            <button
              key={s.id}
              className={`set-card ${selectedSet === s.id ? 'selected' : ''}`}
              onClick={() => onSelectSet(s.id)}
            >
              <span className="set-name">{s.name}</span>
              <span className="set-desc">{s.description}</span>
              <span className="set-meta">{s.problems.length} 题</span>
            </button>
          ))}
        </div>
      </section>

      <section className="card">
        <h2>第二步 · 选择对手段位</h2>
        <div className="rank-grid">
          {RANKS.map((r) => (
            <button
              key={r.id}
              className={`rank-card ${selectedRank === r.id ? 'selected' : ''}`}
              style={{ '--rank-color': r.color } as React.CSSProperties}
              onClick={() => onSelectRank(r.id)}
            >
              <span className="rank-name">{r.name}</span>
              <span className="rank-title">{r.title}</span>
              <span className="rank-meta">
                每拨 {r.baseMs}ms · 跨档 {r.travelMs}ms · 拨错率 {(r.mistakeRate * 100).toFixed(1)}%
              </span>
            </button>
          ))}
        </div>
      </section>

      <div className="start-bar">
        <button
          className="primary-btn"
          onClick={() =>
            onStart(
              PROBLEM_SETS.find((s) => s.id === selectedSet)!,
              RANKS.find((r) => r.id === selectedRank)!,
            )
          }
        >
          开始比赛 →
        </button>
      </div>
    </div>
  );
}
