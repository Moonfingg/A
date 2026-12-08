import { useState } from 'react';
import { CLASS_CHALLENGE_POOL, type ClassChallenge } from './gamesData';
import { buildClassChallengeBoard } from './gameLogic';

interface ClassChallengeGameProps {
  onCheer: (msg?: string) => void;
  onOops: (msg?: string) => void;
  onComplete: () => void;
}

const TEAM_COLORS = [
  { name: '1-топ (Сұңқар)', badge: 'bg-[#e7f5ff] text-[#1864ab] border-[#74c0fc]' },
  { name: '2-топ (Тұлпар)', badge: 'bg-[#fff3bf] text-[#d9480f] border-[#ffd43b]' },
  { name: '3-топ (Қыран)', badge: 'bg-[#ebfbee] text-[#2b8a3e] border-[#8ce99a]' },
  { name: '4-топ (Барыс)', badge: 'bg-[#f3f0ff] text-[#5f3dc4] border-[#b197fc]' },
];

const WIN_SOLVED_TARGET = 6;

export function ClassChallengeGame({
  onCheer,
  onOops,
  onComplete,
}: ClassChallengeGameProps) {
  const [board, setBoard] = useState<ClassChallenge[]>(() =>
    buildClassChallengeBoard(CLASS_CHALLENGE_POOL, 12)
  );
  const [teamCount, setTeamCount] = useState<number>(2);
  const [scores, setScores] = useState<number[]>([0, 0, 0, 0]);
  const [activeTeam, setActiveTeam] = useState<number>(0);
  const [solvedIds, setSolvedIds] = useState<string[]>([]);
  const [activeChallenge, setActiveChallenge] = useState<ClassChallenge | null>(null);
  const [answeredRight, setAnsweredRight] = useState<boolean>(false);
  const [wrongOption, setWrongOption] = useState<string | null>(null);
  const [wonShown, setWonShown] = useState<boolean>(false);

  const handleChangeTeamCount = (count: number) => {
    setTeamCount(count);
    setActiveTeam(0);
  };

  const handleOpenTile = (challenge: ClassChallenge) => {
    if (solvedIds.includes(challenge.id)) return;
    setActiveChallenge(challenge);
    setAnsweredRight(false);
    setWrongOption(null);
  };

  const handleAnswer = (option: string) => {
    if (!activeChallenge || answeredRight) return;
    if (option === activeChallenge.answer) {
      setAnsweredRight(true);
      const nextSolved = [...solvedIds, activeChallenge.id];
      setSolvedIds(nextSolved);

      setScores((prev) => {
        const copy = [...prev];
        copy[activeTeam] += 10;
        return copy;
      });

      onCheer(`${TEAM_COLORS[activeTeam].name}: ${activeChallenge.reaction}`);

      if (nextSolved.length >= WIN_SOLVED_TARGET && !wonShown) {
        setWonShown(true);
        onComplete();
      }

      setTimeout(() => {
        setActiveChallenge(null);
        setAnsweredRight(false);
        setActiveTeam((prev) => (prev + 1) % teamCount);
      }, 1150);
    } else {
      setWrongOption(option);
      onOops('Тағы ойланып көріңдер! Басқа жауапты таңдап көр.');
      setTimeout(() => setWrongOption(null), 450);
    }
  };

  const handleNewBoard = () => {
    setBoard(buildClassChallengeBoard(CLASS_CHALLENGE_POOL, 12));
    setSolvedIds([]);
    setActiveChallenge(null);
    setAnsweredRight(false);
    setWrongOption(null);
    setScores([0, 0, 0, 0]);
    setActiveTeam(0);
  };

  return (
    <div className="w-full flex flex-col items-center gap-2.5">
      <h2 className="text-2xl sm:text-3xl font-extrabold text-[#d9480f]">
        🎪 Тапқырлар бәйгесі (Үлкен топтық ойын)
      </h2>

      {/* Team Count Switcher + Live Scoreboard */}
      <div className="w-full flex flex-wrap items-center justify-center gap-2">
        <span className="text-xs sm:text-sm font-bold text-[#495057]">Топ саны:</span>
        {[1, 2, 3, 4].map((cnt) => (
          <button
            key={cnt}
            type="button"
            onClick={() => handleChangeTeamCount(cnt)}
            className={`px-3 py-1 rounded-lg text-xs sm:text-sm font-extrabold border cursor-pointer transition-colors ${
              teamCount === cnt
                ? 'bg-[#1d2b53] text-white border-[#1d2b53]'
                : 'bg-white text-[#1d2b53] border-[#dee2e6] hover:bg-[#f1f3f5]'
            }`}
          >
            {cnt === 1 ? 'Жалпы сынып' : `${cnt} топ`}
          </button>
        ))}
        <span className="text-xs sm:text-sm font-bold text-[#2b8a3e] tabular-nums ml-1">
          Ашылды: {solvedIds.length} / {board.length}
        </span>
      </div>

      {/* Team Score Cards */}
      <div className="flex flex-wrap justify-center gap-2 w-full">
        {Array.from({ length: teamCount }).map((_, idx) => {
          const isTurn = idx === activeTeam;
          return (
            <button
              key={TEAM_COLORS[idx].name}
              type="button"
              onClick={() => setActiveTeam(idx)}
              className={`px-3 py-1.5 rounded-xl border-2 text-xs sm:text-sm font-extrabold transition-transform cursor-pointer ${
                TEAM_COLORS[idx].badge
              } ${isTurn ? 'ring-2 ring-[#d9480f] scale-105' : 'opacity-80'}`}
            >
              {teamCount === 1 ? 'Сынып ұпайы' : TEAM_COLORS[idx].name}:{' '}
              <span className="tabular-nums">{scores[idx]}</span>
              {isTurn && teamCount > 1 ? ' ◀' : ''}
            </button>
          );
        })}
      </div>

      {/* Active Question View OR 12-Tile Mystery Grid */}
      {activeChallenge ? (
        <div className="w-full max-w-xl rounded-2xl bg-[#f8f9fa] border-2 border-[#74c0fc] p-4 flex flex-col items-center gap-3">
          <div className="text-xs font-extrabold text-[#0c8599]">
            {activeChallenge.category} · Кезек: {teamCount === 1 ? 'Барлық сынып' : TEAM_COLORS[activeTeam].name}
          </div>
          <p className="text-base sm:text-lg font-extrabold text-[#1d2b53]">
            {activeChallenge.question}
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 w-full">
            {activeChallenge.options.map((opt) => {
              const isOk = answeredRight && opt === activeChallenge.answer;
              const isNo = wrongOption === opt;
              return (
                <button
                  key={opt}
                  type="button"
                  disabled={answeredRight}
                  onClick={() => handleAnswer(opt)}
                  className={`game-btn text-sm sm:text-base py-2.5 px-3 ${
                    isOk ? 'ok' : isNo ? 'no' : ''
                  }`}
                >
                  {opt}
                </button>
              );
            })}
          </div>
          {!answeredRight && (
            <button
              type="button"
              onClick={() => setActiveChallenge(null)}
              className="text-xs font-bold text-[#495057] underline bg-transparent border-0 cursor-pointer"
            >
              Ұяшықтарға оралу
            </button>
          )}
        </div>
      ) : (
        <div
          className="grid grid-cols-3 sm:grid-cols-4 gap-2.5 w-full max-w-xl"
          data-testid="class-challenge-grid"
        >
          {board.map((tile, idx) => {
            const isDone = solvedIds.includes(tile.id);
            return (
              <button
                key={tile.id}
                type="button"
                disabled={isDone}
                onClick={() => handleOpenTile(tile)}
                style={{ ['--stagger' as string]: idx }}
                className={`stagger-in rounded-2xl p-2.5 min-h-18 flex flex-col items-center justify-center gap-1 font-extrabold border-2 transition-transform duration-200 cursor-pointer ${
                  isDone
                    ? 'bg-[#ebfbee] border-[#8ce99a] text-[#2b8a3e] opacity-80 cursor-default'
                    : 'bg-[#e7f5ff] border-[#74c0fc] text-[#1d2b53] hover:-translate-y-1 hover:scale-103 shadow-sm'
                }`}
              >
                <span className="text-lg sm:text-xl tabular-nums">
                  {isDone ? '✅' : `№${idx + 1}`}
                </span>
                <span className="text-[11px] sm:text-xs leading-tight">
                  {tile.category}
                </span>
              </button>
            );
          })}
        </div>
      )}

      <button
        type="button"
        className="game-btn text-xs sm:text-sm py-2 px-4"
        onClick={handleNewBoard}
      >
        Жаңа 12 сұрақпен тақтаны жаңарту 🔀
      </button>
    </div>
  );
}
