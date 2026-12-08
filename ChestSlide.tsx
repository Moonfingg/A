import { useEffect, useState } from 'react';
import { soundFx } from './soundFx';

interface ChestSlideProps {
  onCheer: (msg?: string) => void;
  onStartOutro: () => void;
  onRestartJourney: () => void;
}

export function ChestSlide({
  onCheer,
  onStartOutro,
  onRestartJourney,
}: ChestSlideProps) {
  const [opened, setOpened] = useState(false);

  useEffect(() => {
    return () => {
      document.querySelectorAll('.conf').forEach((el) => el.remove());
    };
  }, []);

  const handleOpenChest = () => {
    if (opened) {
      onStartOutro();
      return;
    }
    setOpened(true);
    soundFx.playVictory();
    onCheer('Алақай! Сен «Уақытты тиімді пайдаланушы» атандың! 👑');

    for (let i = 0; i < 85; i++) {
      const conf = document.createElement('div');
      conf.className = 'conf';
      conf.style.left = `${Math.random() * 100}vw`;
      conf.style.background = `hsl(${Math.random() * 360} 90% 58%)`;
      conf.style.animationDelay = `${Math.random() * 0.9}s`;
      document.body.appendChild(conf);
      setTimeout(() => conf.remove(), 3600);
    }

    // Smoothly transition into the theatrical Outro finale
    window.setTimeout(() => {
      onStartOutro();
    }, 1250);
  };

  return (
    <div className="w-full flex flex-col items-center gap-4 py-2">
      <h2 className="text-2xl sm:text-4xl font-extrabold text-[#d9480f]">
        🏆 Сиқырлы сандық
      </h2>

      <button
        type="button"
        data-testid="open-chest-btn"
        onClick={handleOpenChest}
        aria-label="Сиқырлы сандықты ашу"
        className="text-8xl leading-none bg-transparent border-0 cursor-pointer transition-transform hover:scale-110 active:scale-95"
      >
        <span className={`inline-block ${opened ? 'pop-item' : 'gentle-float'}`}>
          {opened ? '👑' : '🎁'}
        </span>
      </button>

      {opened ? (
        <div className="stagger-in flex flex-col items-center gap-3">
          <p className="text-lg sm:text-xl font-extrabold text-[#2b8a3e]">
            Сен «Уақытты тиімді пайдаланушы» атандың!
          </p>
          <p className="text-sm sm:text-base text-[#1d2b53]">
            Бос уақытыңды әрқашан пайдалы, қызықты әрі достарыңмен көңілді өткіз!
          </p>
          <p className="text-sm font-extrabold text-[#b45309]">
            Авторы: Жанерке Нұрлыбекқызы
          </p>
          <div className="flex flex-wrap items-center justify-center gap-2.5">
            <button
              type="button"
              className="game-btn"
              onClick={onStartOutro}
            >
              Қорытынды көрініс ✨
            </button>
            <button
              type="button"
              className="game-btn"
              onClick={onRestartJourney}
            >
              Басынан қайта саяхаттау 🔄
            </button>
          </div>
        </div>
      ) : (
        <p className="text-base sm:text-lg font-bold text-[#1d2b53]">
          Саяхат аяқталды! Сиқырлы сандықты басып аш!
        </p>
      )}
    </div>
  );
}
