import { useState } from 'react';
import { createRoot } from 'react-dom/client';
import { SelectScreen } from './ui/SelectScreen';
import { BattleScreen } from './ui/BattleScreen';
import { ReviewScreen } from './ui/ReviewScreen';
import { createBattle, type BattleState } from './core/game';
import { PROBLEM_SETS, findSet } from './core/problems';
import { RANKS, findRank } from './core/opponents';
import type { ProblemSet, Screen } from './core/types';
import type { Rank } from './core/opponents';
import './styles.css';

function App() {
  const [screen, setScreen] = useState<Screen>('select');
  const [setId, setSetId] = useState(PROBLEM_SETS[1].id);
  const [rankId, setRankId] = useState(RANKS[1].id);
  const [battle, setBattle] = useState<BattleState | null>(null);

  const start = (set: ProblemSet, rank: Rank) => {
    setBattle(createBattle(set.problems, rank));
    setScreen('battle');
  };

  if (screen === 'battle' && battle) {
    return (
      <BattleScreen
        state={battle}
        onFinish={() => setScreen('review')}
        onQuit={() => setScreen('select')}
      />
    );
  }

  if (screen === 'review' && battle) {
    return (
      <ReviewScreen
        records={battle.records}
        onReplay={() => start(findSet(setId), findRank(rankId))}
        onHome={() => setScreen('select')}
      />
    );
  }

  return (
    <SelectScreen
      selectedSet={setId}
      selectedRank={rankId}
      onSelectSet={setSetId}
      onSelectRank={setRankId}
      onStart={start}
    />
  );
}

createRoot(document.getElementById('app')!).render(<App />);
