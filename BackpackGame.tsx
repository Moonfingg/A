import { useEffect, useState } from 'react';
import { soundFx } from './soundFx';
import { BACKPACK_ITEMS } from './gamesData';
import { buildBackpackRounds, type BackpackRound } from './gameLogic';
import type { BackpackStage } from './backpackChoreo';

interface BackpackGameProps {
  bagStage: BackpackStage;
  onPullFromBag: () => void;
  onCheer: (msg?: string) => void;
  onOops: (msg?: string) => void;
  onComplete: () => void;
  onSkipIntro?: () => void;
}

const ROUND_SIZE = 8;

export function BackpackGame({
  bagStage,
  onPullFromBag,
  onCheer,
  onOops,
  onComplete,
  onSkipIntro,
}: BackpackGameProps) {
  const [rounds, setRounds] = useState<BackpackRound[]>(() =>
    buildBackpackRounds(BACKPACK_ITEMS, ROUND_SIZE, 4)
  );
  const [index, setIndex] = useState(0);
  const [selectedChoice, setSelectedChoice] = useState<string | null>(null);
  const [wrongChoice, setWrongChoice] = useState<string | null>(null);
  const [finished, setFinished] = useState(false);
  const [introBypassed, setIntroBypassed] = useState(false);

  const isBagReady = bagStage === 'ready' || introBypassed;
  const currentRound = rounds[index];

  // Auto-pop first item as soon as the 3D backpack opens!
  useEffect(() => {
    if (isBagReady && !finished) {
      onPullFromBag();
      soundFx.playPop();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isBagReady]);

  const handleSelectChoice = (choice: string) => {
    if (!currentRound || selectedChoice !== null || finished) return;
    if (choice === currentRound.item.title) {
      setSelectedChoice(choice);
      onCheer('Жарайсың! Дұрыс таптың! 🎉');
      setTimeout(() => {
        const next = index + 1;
        if (next >= rounds.length) {
          setFinished(true);
          onComplete();
        } else {
          setIndex(next);
          setSelectedChoice(null);
          setWrongChoice(null);
          onPullFromBag();
          soundFx.playPop();
        }
      }, 650);
    } else {
      setWrongChoice(choice);
      onOops('Бұл басқа іс сияқты! Тағы ойлан.');
      setTimeout(() => setWrongChoice(null), 420);
    }
  };

  const handleRestart = () => {
    setRounds(buildBackpackRounds(BACKPACK_ITEMS, ROUND_SIZE, 4));
    setIndex(0);
    setSelectedChoice(null);
    setWrongChoice(null);
    setFinished(false);
    onPullFromBag();
    soundFx.playPop();
  };

  const stageLabel =
    bagStage === 'appear'
      ? 'Алдардың артында 3D қоржын пайда болды...'
      : bagStage === 'grab'
      ? 'Алдар қоржынды қолына алып жатыр...'
      : bagStage === 'open'
      ? 'Қоржын ашылып жатыр! Іші жарқырап тұр...'
      : 'Қоржын ашық!';

  return (
    <div className="w-full flex flex-col items-center gap-3">
      <h2 className="text-2xl sm:text-3xl font-extrabold text-[#d9480f]">
        🎒 Сиқырлы қоржын
      </h2>

      {!isBagReady ? (
        <div className="w-full max-w-md rounded-2xl bg-[#fff3bf] border-2 border-[#fcc419] p-4 flex flex-col items-center gap-3">
          <div className="text-4xl animate-bounce" aria-hidden="true">
            ✨🎒✨
          </div>
          <p className="font-bold text-[#1d2b53] text-base sm:text-lg" data-testid="bag-stage-text">
            {stageLabel}
          </p>
          <p className="text-sm text-[#495057]">
            Алдар 3D қоржынды ашып болған соң заттар бірден шыға бастайды!
          </p>
          <button
            type="button"
            onClick={() => {
              setIntroBypassed(true);
              onSkipIntro?.();
            }}
            className="text-xs font-bold text-[#0c8599] underline cursor-pointer bg-transparent border-0"
          >
            Бірден бастау
          </button>
        </div>
      ) : finished ? (
        <div className="w-full max-w-md rounded-2xl bg-[#ebfbee] border-2 border-[#69db7c] p-5 flex flex-col items-center gap-3">
          <div className="text-5xl">🎉🎒🎉</div>
          <p className="text-lg font-extrabold text-[#2b8a3e]">
            Тамаша! Барлық {rounds.length} затты таптыңдар!
          </p>
          <p className="text-sm text-[#1d2b53]">
            Қоржында тағы да {BACKPACK_ITEMS.length - rounds.length} түрлі сиқырлы зат бар.
          </p>
          <button type="button" className="game-btn" onClick={handleRestart}>
            Жаңа 8 затпен қайта ойнау 🔀
          </button>
        </div>
      ) : (
        <>
          <div className="flex items-center justify-center gap-3 text-sm font-bold text-[#495057]">
            <span className="tabular-nums" data-testid="bag-progress">
              Зат: {index + 1} / {rounds.length}
            </span>
            <span aria-hidden="true">·</span>
            <span>Қорда: {BACKPACK_ITEMS.length} зат</span>
          </div>

          <div className="w-full flex flex-col items-center gap-3">
            <div
              key={currentRound.item.id}
              className="pop-item bg-[#fff9db] border-2 border-[#ffe066] rounded-2xl px-6 py-3 flex flex-col items-center gap-1.5 shadow-sm"
              aria-label={currentRound.item.title}
              data-testid="bag-current-item"
            >
              <span className="text-6xl sm:text-7xl leading-none tracking-wider">
                {currentRound.item.emoji}
              </span>
              <span className="text-sm sm:text-base font-extrabold text-[#d9480f]">
                {currentRound.item.itemName}
              </span>
            </div>
            <p className="font-extrabold text-lg text-[#1d2b53]">
              Бұл зат қандай бос уақыт ісіне керек?
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 w-full max-w-lg">
              {currentRound.choices.map((choice, idx) => {
                const isOk = selectedChoice === choice;
                const isNo = wrongChoice === choice;
                return (
                  <button
                    key={`${currentRound.item.id}-${choice}`}
                    type="button"
                    disabled={selectedChoice !== null}
                    onClick={() => handleSelectChoice(choice)}
                    style={{ ['--stagger' as string]: idx }}
                    className={`stagger-in game-btn text-base py-2.5 px-3 ${
                      isOk ? 'ok' : isNo ? 'no' : ''
                    }`}
                  >
                    {choice}
                  </button>
                );
              })}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
