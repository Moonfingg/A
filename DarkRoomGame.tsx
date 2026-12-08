import { type Dispatch, type SetStateAction, useRef, useState } from 'react';
import { type DarkRoomWord } from './gameLogic';

interface DarkRoomGameProps {
  words: DarkRoomWord[];
  foundWords: string[];
  showAllLight: boolean;
  onFoundWordsChange: Dispatch<SetStateAction<string[]>>;
  onShowAllLightChange: (next: boolean) => void;
  onReshuffle: () => void;
  onCheer: (msg?: string) => void;
  onOops: (msg?: string) => void;
  onComplete: () => void;
}

const TARGET_COUNT = 8;

export function DarkRoomGame({
  words,
  foundWords,
  showAllLight,
  onFoundWordsChange,
  onShowAllLightChange,
  onReshuffle,
  onCheer,
  onOops,
  onComplete,
}: DarkRoomGameProps) {
  const [wrongWord, setWrongWord] = useState<string | null>(null);
  const [lightPos, setLightPos] = useState({ x: 50, y: 50 });
  const boxRef = useRef<HTMLDivElement | null>(null);

  const isComplete = foundWords.length >= TARGET_COUNT;

  const updateLight = (clientX: number, clientY: number) => {
    const el = boxRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const xPct = Math.max(0, Math.min(100, ((clientX - rect.left) / rect.width) * 100));
    const yPct = Math.max(0, Math.min(100, ((clientY - rect.top) / rect.height) * 100));
    setLightPos({ x: xPct, y: yPct });
  };

  const handleWordClick = (entry: DarkRoomWord) => {
    if (foundWords.includes(entry.word) || isComplete) return;
    if (entry.isTarget) {
      let reachedGoal = false;
      onFoundWordsChange((prev) => {
        if (prev.includes(entry.word) || prev.length >= TARGET_COUNT) return prev;
        const next = [...prev, entry.word];
        reachedGoal = next.length >= TARGET_COUNT;
        return next;
      });
      onCheer(`Таптың! «${entry.word}» мәтінде бар! 🔦`);
      if (reachedGoal || foundWords.length + 1 >= TARGET_COUNT) {
        onComplete();
      }
    } else {
      setWrongWord(entry.word);
      onOops(`«${entry.word}» Алдардың демалысында болған жоқ!`);
      setTimeout(() => setWrongWord(null), 450);
    }
  };

  const handleReshuffle = () => {
    setWrongWord(null);
    onReshuffle();
  };

  return (
    <div className="w-full flex flex-col items-center gap-2.5">
      <h2 className="text-2xl sm:text-3xl font-extrabold text-[#d9480f]">
        🔦 Қараңғы бөлме
      </h2>
      <p className="text-sm sm:text-base font-bold text-[#1d2b53]">
        Шаммен жарық түсіріп, мәтінде болған {TARGET_COUNT} сөзді ғана тап!{' '}
        <span className="text-[#2b8a3e] tabular-nums" data-testid="dark-progress">
          {foundWords.length} / {TARGET_COUNT}
        </span>
      </p>

      <div
        ref={boxRef}
        data-testid="dark-room-board"
        onPointerMove={(e) => updateLight(e.clientX, e.clientY)}
        onPointerDown={(e) => updateLight(e.clientX, e.clientY)}
        className="relative w-full max-w-2xl h-64 sm:h-72 rounded-2xl overflow-hidden bg-[#3c2f5c] select-none touch-none cursor-crosshair"
      >
        {words.map((entry) => {
          const isFound = foundWords.includes(entry.word);
          const isWrong = wrongWord === entry.word;
          return (
            <button
              key={entry.word}
              type="button"
              onClick={() => handleWordClick(entry)}
              style={{
                left: `${entry.leftPct}%`,
                top: `${entry.topPct}%`,
              }}
              className={`absolute px-2.5 py-1 rounded-xl font-extrabold text-sm sm:text-base transition-transform cursor-pointer border-0 ${
                isFound
                  ? 'bg-[#2f9e44] text-white z-20 scale-105'
                  : isWrong
                  ? 'bg-[#e03131] text-white z-20 animate-pulse'
                  : 'bg-white/10 text-white hover:bg-white/25 z-10'
              }`}
            >
              {entry.word}
            </button>
          );
        })}

        {!isComplete && !showAllLight && (
          <div
            aria-hidden="true"
            className="absolute inset-0 pointer-events-none z-15"
            style={{
              background: `radial-gradient(circle at ${lightPos.x}% ${lightPos.y}%, rgba(0,0,0,0) 64px, rgba(6,4,18,0.95) 115px)`,
            }}
          />
        )}
      </div>

      <div className="flex flex-wrap items-center justify-center gap-2">
        <button
          type="button"
          className="game-btn text-sm py-2 px-4"
          onClick={() => onShowAllLightChange(!showAllLight)}
        >
          {showAllLight ? 'Қараңғыны қосу 🌑' : 'Жарық жағу (Көмек) 💡'}
        </button>
        <button
          type="button"
          className="game-btn text-sm py-2 px-4"
          onClick={handleReshuffle}
        >
          Жаңа сөздер 🔀
        </button>
      </div>
    </div>
  );
}
