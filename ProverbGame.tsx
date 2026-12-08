import { useMemo, useState } from 'react';
import { soundFx } from './soundFx';
import { PROVERBS_POOL } from './gamesData';
import {
  MAX_PROVERB_ROUNDS,
  sampleProverbs,
  shuffleArray,
} from './gameLogic';

interface ProverbGameProps {
  onCheer: (msg?: string) => void;
  onOops: (msg?: string) => void;
  onComplete: () => void;
}

interface WordToken {
  uid: number;
  word: string;
}

export function ProverbGame({
  onCheer,
  onOops,
  onComplete,
}: ProverbGameProps) {
  const [proverbs, setProverbs] = useState<string[][]>(() =>
    sampleProverbs(PROVERBS_POOL, MAX_PROVERB_ROUNDS)
  );
  const [roundIdx, setRoundIdx] = useState(0);
  const [placed, setPlaced] = useState<WordToken[]>([]);
  const [wrongUid, setWrongUid] = useState<number | null>(null);
  const [roundDone, setRoundDone] = useState(false);
  const [allDone, setAllDone] = useState(false);

  const targetWords = proverbs[roundIdx] ?? [];

  const shuffledTokens = useMemo<WordToken[]>(() => {
    const tokens = targetWords.map((word, uid) => ({ uid, word }));
    return shuffleArray(tokens);
  }, [targetWords]);

  const placedUids = new Set(placed.map((p) => p.uid));

  const handleRestart = () => {
    setProverbs(sampleProverbs(PROVERBS_POOL, MAX_PROVERB_ROUNDS));
    setRoundIdx(0);
    setPlaced([]);
    setWrongUid(null);
    setRoundDone(false);
    setAllDone(false);
  };

  const handleTapWord = (token: WordToken) => {
    if (roundDone || allDone || placedUids.has(token.uid)) return;
    const expectedWord = targetWords[placed.length];
    if (token.word === expectedWord) {
      const nextPlaced = [...placed, token];
      setPlaced(nextPlaced);
      soundFx.playPop();

      if (nextPlaced.length === targetWords.length) {
        setRoundDone(true);
        onCheer('Бәрекелді! Мақал дұрыс құралды! 🎉');
        setTimeout(() => {
          if (roundIdx + 1 < proverbs.length) {
            setRoundIdx((prev) => prev + 1);
            setPlaced([]);
            setRoundDone(false);
          } else {
            setAllDone(true);
            onComplete();
          }
        }, 900);
      }
    } else {
      setWrongUid(token.uid);
      onOops('Сөздердің ретін мұқият ойлап көр!');
      setTimeout(() => setWrongUid(null), 420);
    }
  };

  const handleHintNext = () => {
    if (roundDone || allDone) return;
    const expectedWord = targetWords[placed.length];
    const match = shuffledTokens.find(
      (t) => t.word === expectedWord && !placedUids.has(t.uid)
    );
    if (match) {
      handleTapWord(match);
    }
  };

  return (
    <div className="w-full flex flex-col items-center gap-3">
      <h2 className="text-2xl sm:text-3xl font-extrabold text-[#d9480f]">
        🧩 Мақал құрастыр
      </h2>

      {allDone ? (
        <div className="w-full max-w-xl rounded-2xl bg-[#ebfbee] border-2 border-[#69db7c] p-5 flex flex-col items-center gap-3">
          <div className="text-5xl">📜✨</div>
          <p className="text-lg font-extrabold text-[#2b8a3e]">
            Керемет! Барлық {proverbs.length} мақалды дұрыс құрастырдыңдар!
          </p>
          <button
            type="button"
            className="game-btn"
            onClick={handleRestart}
          >
            Жаңа 5 мақалмен қайта ойнау 🔀
          </button>
        </div>
      ) : (
        <>
          <div className="text-sm font-extrabold text-[#1d2b53] tabular-nums" data-testid="proverb-progress">
            Тапсырма: {roundIdx + 1} / {proverbs.length} · Қорда {PROVERBS_POOL.length} мақал
          </div>

          <div
            data-testid="proverb-slot"
            className={`w-full max-w-xl min-h-16 rounded-2xl border-3 border-dashed p-3 flex flex-wrap items-center justify-center gap-2 text-lg sm:text-2xl font-extrabold transition-colors ${
              roundDone
                ? 'bg-[#ebfbee] border-[#40c057] text-[#2b8a3e]'
                : 'bg-[#f8f9fa] border-[#74c0fc] text-[#1d2b53]'
            }`}
          >
            {placed.length === 0 ? (
              <span className="text-sm sm:text-base text-[#868e96] font-bold">
                Сөздерді ретімен бас...
              </span>
            ) : (
              placed.map((p) => <span key={p.uid}>{p.word}</span>)
            )}
          </div>

          <div className="flex flex-wrap justify-center gap-2.5 max-w-xl" data-testid="proverb-words">
            {shuffledTokens.map((token, idx) => {
              if (placedUids.has(token.uid)) return null;
              const isWrong = wrongUid === token.uid;
              return (
                <button
                  key={`${roundIdx}-${token.uid}`}
                  type="button"
                  onClick={() => handleTapWord(token)}
                  style={{ ['--stagger' as string]: idx }}
                  className={`stagger-in game-btn text-base sm:text-lg py-2 px-4 ${
                    isWrong ? 'no' : ''
                  }`}
                >
                  {token.word}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            className="game-btn text-xs sm:text-sm py-1.5 px-3"
            onClick={handleHintNext}
          >
            Келесі сөзді ашу 💡
          </button>
        </>
      )}
    </div>
  );
}
