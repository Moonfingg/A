import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Volume2, VolumeX } from 'lucide-react';
import { soundFx } from './soundFx';
import {
  AldarCanvas,
  type CharacterPoseTarget,
} from './AldarCanvas';
import { BackpackGame } from './BackpackGame';
import { ChestSlide } from './ChestSlide';
import { ClassChallengeGame } from './ClassChallengeGame';
import { DarkRoomGame } from './DarkRoomGame';
import { MyDayGame } from './MyDayGame';
import { ProverbGame } from './ProverbGame';
import {
  DARK_ROOM_DISTRACTORS,
  DARK_ROOM_TARGETS,
  NATIONAL_GROUP_GAMES,
  STORY_PASSAGE_LINES,
} from './gamesData';
import type { BackpackStage } from './backpackChoreo';
import {
  buildDarkRoomBoard,
  segmentStoryLine,
  type DarkRoomWord,
} from './gameLogic';

interface SlideMeta {
  pos: 'T' | 'R' | 'L' | 'W';
  anim: 'zoom' | 'flip' | 'drop' | 'book' | 'curtain' | 'spin' | 'left' | 'rise' | 'right';
  bg: number;
  say: string;
  pose: CharacterPoseTarget;
}

const DEFAULT_POSE: CharacterPoseTarget = {
  x: 0.5,
  s: 1,
  z: 1,
  ty: 0,
  yaw: 0,
  wv: 0,
  pt: 0,
  smile: 0.35,
  tilt: 0,
  nod: 0,
  side: 1,
  scan: 0,
  gl: 0,
  big: 0,
};

const SLIDES: SlideMeta[] = [
  {
    pos: 'T',
    anim: 'zoom',
    bg: 0,
    say: 'Сәлем! Менің атым Алдар. Мені саусағыңмен айналдырып көр!',
    pose: { ...DEFAULT_POSE, x: 0.5, s: 0.72, smile: 1, tilt: 0.05 },
  },
  {
    pos: 'R',
    anim: 'flip',
    bg: 1,
    say: 'Сабақтан кейін бос уақытты қалай өткізуге болады?',
    pose: { ...DEFAULT_POSE, x: 0.19, yaw: 0.35, pt: 1, smile: 0.8 },
  },
  {
    pos: 'L',
    anim: 'drop',
    bg: 2,
    say: 'Ой! Артымда сиқырлы қоржын пайда болды!',
    pose: {
      ...DEFAULT_POSE,
      x: 0.78,
      yaw: -0.3,
      side: -1,
      z: 1.32,
      ty: 0.18,
      tilt: 0.08,
      smile: 0.7,
    },
  },
  {
    pos: 'R',
    anim: 'book',
    bg: 3,
    say: 'Менің демалыс күнімді мұқият оқып шығыңдар!',
    pose: { ...DEFAULT_POSE, x: 0.19, yaw: 0.25, z: 1.85, ty: 0.58, nod: 0.1, scan: 1, smile: 0.35 },
  },
  {
    pos: 'L',
    anim: 'curtain',
    bg: 4,
    say: 'Ой, жарық өшіп қалды! Шаммен 8 сөзді тап!',
    pose: { ...DEFAULT_POSE, x: 0.8, yaw: -0.5, z: 0.92, gl: 1, tilt: -0.08, smile: 0 },
  },
  {
    pos: 'R',
    anim: 'spin',
    bg: 5,
    say: 'Үлкен топпен бірге ойнайтын қандай ойындар бар?',
    pose: { ...DEFAULT_POSE, x: 0.19, yaw: 0.2, z: 1.15, ty: 0.12, smile: 1 },
  },
  {
    pos: 'L',
    anim: 'left',
    bg: 6,
    say: 'Бүкіл сынып болып топтарға бөлініп сайысайық!',
    pose: { ...DEFAULT_POSE, x: 0.8, yaw: -0.5, side: -1, pt: 1, tilt: -0.08, smile: 0.6 },
  },
  {
    pos: 'R',
    anim: 'rise',
    bg: 7,
    say: 'Мақалдың сөздері шашылып қалды. Ретімен құрастыр!',
    pose: { ...DEFAULT_POSE, x: 0.19, yaw: 0.18, z: 2.0, ty: 0.65, tilt: 0.18, nod: -0.05, smile: 0.2 },
  },
  {
    pos: 'W',
    anim: 'right',
    bg: 8,
    say: 'Бүгінгі күнімізді пайдалы әрі қызықты етіп жоспарлайық!',
    pose: { ...DEFAULT_POSE, x: 0.12, s: 0.62, yaw: 0.2, wv: 1, smile: 1 },
  },
  {
    pos: 'R',
    anim: 'zoom',
    bg: 9,
    say: 'Саяхат аяқталды! Сиқырлы сандықты ашып көр!',
    pose: { ...DEFAULT_POSE, x: 0.19, yaw: 0.1, z: 1.1, ty: 0.1, wv: 1, smile: 1 },
  },
];

const FREE_TIME_TILES = [
  { emoji: '📚', title: 'Кітап оқу' },
  { emoji: '⚽', title: 'Спортпен шұғылдану' },
  { emoji: '🎨', title: 'Сурет салу' },
  { emoji: '🪕', title: 'Домбыра тарту' },
  { emoji: '🚗', title: 'Әкеме көмек' },
  { emoji: '🍳', title: 'Анама көмек' },
  { emoji: '♟️', title: 'Шахмат ойнау' },
  { emoji: '🌳', title: 'Таза ауада серуен' },
];

export default function App() {
  const autostart = useMemo(() => {
    const params = new URLSearchParams(window.location.search);
    return params.get('autostart') === '1';
  }, []);

  const initialSlide = useMemo(() => {
    const params = new URLSearchParams(window.location.search);
    const s = Number(params.get('slide'));
    if (Number.isInteger(s) && s >= 0 && s < SLIDES.length) return s;
    return 0;
  }, []);

  const [ready, setReady] = useState(autostart);
  const [introPhase, setIntroPhase] = useState(autostart ? 3 : 0);
  const [introFade, setIntroFade] = useState(autostart);
  const [cur, setCur] = useState(initialSlide);
  const [hintHidden, setHintHidden] = useState(false);
  const [muted, setMuted] = useState(false);
  const [speech, setSpeech] = useState(
    autostart ? SLIDES[initialSlide].say : ''
  );
  const [speechKey, setSpeechKey] = useState(0);
  const [happyUntil, setHappyUntil] = useState(0);
  const [sadUntil, setSadUntil] = useState(0);
  const [talkUntil, setTalkUntil] = useState(0);
  const [outroActive, setOutroActive] = useState(false);
  const [outroBow, setOutroBow] = useState(false);
  const [bagStage, setBagStage] = useState<BackpackStage>('hidden');
  const [bagPullTrigger, setBagPullTrigger] = useState(0);
  const [presentationRunId, setPresentationRunId] = useState(0);
  const [darkRoomWords, setDarkRoomWords] = useState<DarkRoomWord[]>(() =>
    buildDarkRoomBoard(DARK_ROOM_TARGETS, DARK_ROOM_DISTRACTORS, 8, 8)
  );
  const [darkRoomFoundWords, setDarkRoomFoundWords] = useState<string[]>([]);
  const [darkRoomShowAllLight, setDarkRoomShowAllLight] = useState(false);
  const [webglDisabled, setWebglDisabled] = useState(false);
  const [isPortrait, setIsPortrait] = useState(() =>
    typeof window !== 'undefined'
      ? window.innerHeight > window.innerWidth * 0.95 || window.innerWidth < 768
      : false
  );

  useEffect(() => {
    const onResize = () => {
      setIsPortrait(
        window.innerHeight > window.innerWidth * 0.95 || window.innerWidth < 768
      );
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  // Unlock gentle Web Audio context on first user interaction
  useEffect(() => {
    const unlockAudio = () => {
      soundFx.unlock();
    };
    window.addEventListener('pointerdown', unlockAudio, { once: true });
    window.addEventListener('keydown', unlockAudio, { once: true });
    return () => {
      window.removeEventListener('pointerdown', unlockAudio);
      window.removeEventListener('keydown', unlockAudio);
    };
  }, []);

  // Background crossfade state
  const [bgPair, setBgPair] = useState<{ front: number; back: number; activeFront: boolean }>({
    front: SLIDES[initialSlide].bg,
    back: SLIDES[initialSlide].bg,
    activeFront: true,
  });

  const pointerStartRef = useRef<{ x: number; y: number; ok: boolean } | null>(null);
  const cardRef = useRef<HTMLElement | null>(null);

  const say = useCallback((text: string) => {
    setSpeech(text);
    setSpeechKey((k) => k + 1);
    setTalkUntil(performance.now() + Math.min(2500, 750 + text.length * 36));
  }, []);

  const cheer = useCallback(
    (msg = 'Жарайсың! 🎉') => {
      setHappyUntil(performance.now() + 1800);
      soundFx.playCorrect();
      say(msg);
    },
    [say]
  );

  const oops = useCallback(
    (msg = 'Тағы бір ойланып көр!') => {
      setSadUntil(performance.now() + 900);
      soundFx.playWrong();
      say(msg);
    },
    [say]
  );

  const completeGame = useCallback(
    (msg = 'Керемет! Барлық тапсырма сәтті аяқталды! 🎉') => {
      setHappyUntil(performance.now() + 2000);
      soundFx.playVictory();
      say(msg);
    },
    [say]
  );

  const startOutro = useCallback(() => {
    setOutroActive(true);
    setOutroBow(true);
    setHappyUntil(performance.now() + 3400);
    soundFx.playOutro();
    say('Сабаққа қатысқандарыңызға рақмет! Бос уақытты тиімді өткізейік! 🌟');
    window.setTimeout(() => {
      setOutroBow(false);
    }, 1500);
  }, [say]);

  useEffect(() => {
    document.body.dataset.state = !ready
      ? 'intro'
      : outroActive
      ? 'outro'
      : cur === SLIDES.length - 1
      ? 'victory'
      : 'playing';
  }, [ready, cur, outroActive]);

  // Smooth cinematic intro: subtle dark stage -> fluid walk from right -> warm wave -> golden curtain reveal
  useEffect(() => {
    if (autostart) return;
    const t1 = window.setTimeout(() => setIntroPhase(1), 50);
    const fallback = window.setTimeout(() => {
      setReady(true);
      setIntroFade(true);
      setIntroPhase(3);
      say(SLIDES[initialSlide].say);
    }, 8000);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(fallback);
    };
  }, [autostart, initialSlide, say]);

  const handleIntroArrive = useCallback(() => {
    if (ready) return;
    setIntroPhase(2);
    soundFx.playWaveHello();
    say('Сәлем! Мен Алдармын 👋');
    window.setTimeout(() => setIntroFade(true), 1350);
    window.setTimeout(() => {
      setReady(true);
      setIntroPhase(3);
      say(SLIDES[initialSlide].say);
    }, 2200);
  }, [ready, initialSlide, say]);

  const skipIntro = useCallback(() => {
    soundFx.unlock();
    setIntroPhase(3);
    setIntroFade(true);
    setReady(true);
    say(SLIDES[cur].say);
  }, [cur, say]);

  const activeStoryTargets = useMemo(
    () => darkRoomWords.filter((w) => w.isTarget).map((w) => w.word),
    [darkRoomWords]
  );

  const reshuffleDarkRoom = useCallback(() => {
    setDarkRoomWords(buildDarkRoomBoard(DARK_ROOM_TARGETS, DARK_ROOM_DISTRACTORS, 8, 8));
    setDarkRoomFoundWords([]);
    setDarkRoomShowAllLight(false);
  }, []);

  const goToSlide = useCallback(
    (nextIndex: number) => {
      if (nextIndex < 0 || nextIndex >= SLIDES.length) return;
      if (!ready) {
        skipIntro();
        return;
      }
      setOutroActive(false);
      setOutroBow(false);
      soundFx.playSlideChange();
      setHintHidden(true);
      setCur(nextIndex);
      say(SLIDES[nextIndex].say);
      setBgPair((prev) =>
        prev.activeFront
          ? { front: prev.front, back: SLIDES[nextIndex].bg, activeFront: false }
          : { front: SLIDES[nextIndex].bg, back: prev.back, activeFront: true }
      );
      if (cardRef.current) {
        cardRef.current.scrollTop = 0;
      }
    },
    [ready, skipIntro, say]
  );

  const restartPresentation = useCallback(() => {
    reshuffleDarkRoom();
    setPresentationRunId((k) => k + 1);
    goToSlide(0);
  }, [reshuffleDarkRoom, goToSlide]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (['ArrowRight', 'ArrowDown', 'PageDown'].includes(e.key)) {
        e.preventDefault();
        goToSlide(cur + 1);
      } else if (['ArrowLeft', 'ArrowUp', 'PageUp'].includes(e.key)) {
        e.preventDefault();
        goToSlide(cur - 1);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [cur, goToSlide]);

  useEffect(() => {
    const onDown = (e: PointerEvent) => {
      const target = e.target as HTMLElement | null;
      const blocked = Boolean(
        target?.closest('[data-testid="dark-room-board"], canvas, button')
      );
      pointerStartRef.current = { x: e.clientX, y: e.clientY, ok: !blocked };
    };
    const onUp = (e: PointerEvent) => {
      const start = pointerStartRef.current;
      pointerStartRef.current = null;
      if (!start?.ok) return;
      const dx = e.clientX - start.x;
      const dy = e.clientY - start.y;
      if (Math.abs(dx) > 48 && Math.abs(dx) > 1.3 * Math.abs(dy)) {
        goToSlide(cur + (dx < 0 ? 1 : -1));
      }
    };
    window.addEventListener('pointerdown', onDown);
    window.addEventListener('pointerup', onUp);
    return () => {
      window.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointerup', onUp);
    };
  }, [cur, goToSlide]);

  const handleBackpackStageChange = useCallback(
    (stage: BackpackStage) => {
      setBagStage(stage);
      if (cur !== 2) return;
      if (stage === 'appear') {
        say('Ой! Артымда 3D сиқырлы қоржын пайда болды!');
      } else if (stage === 'grab') {
        say('Қане, қоржынды қолыма алып көрейін...');
      } else if (stage === 'open') {
        soundFx.playBagOpen();
        say('Қоржын ашылып жатыр! Іші жарқырап тұр ✨');
      } else if (stage === 'ready') {
        say('Қоржын ашылды! Қай іске керек екенін тап!');
      }
    },
    [cur, say]
  );

  const toggleMute = () => {
    soundFx.unlock();
    const next = !muted;
    soundFx.setMuted(next);
    setMuted(next);
  };

  const currentSlide = SLIDES[cur];

  const poseTarget: CharacterPoseTarget = useMemo(() => {
    if (!ready) {
      if (introPhase === 0) {
        return { ...DEFAULT_POSE, x: 1.06, big: 1, smile: 0.55 };
      }
      return { ...DEFAULT_POSE, x: 0.5, big: 1, wv: 1, smile: 1, tilt: 0.08 };
    }
    if (outroActive) {
      return {
        ...DEFAULT_POSE,
        x: isPortrait ? 0.5 : 0.24,
        s: isPortrait ? 0.94 : 0.94,
        big: isPortrait ? 0 : 1,
        yaw: isPortrait ? 0.04 : 0.24,
        wv: outroBow ? 0 : 1,
        smile: 1,
        tilt: outroBow ? 0 : 0.06,
      };
    }
    if (cur === 0 && !isPortrait) {
      return { ...currentSlide.pose, s: 0.64 };
    }
    return currentSlide.pose;
  }, [ready, introPhase, outroActive, outroBow, currentSlide, cur, isPortrait]);

  const bubbleCenterPct = isPortrait ? 50 : poseTarget.x * 100;

  return (
    <div className="relative w-full h-full overflow-hidden">
      {/* Crossfading Backgrounds */}
      <div
        className={`bg-layer t${bgPair.front} ${bgPair.activeFront ? 'on' : ''}`}
        style={{ zIndex: bgPair.activeFront ? 2 : 1 }}
      />
      <div
        className={`bg-layer t${bgPair.back} ${!bgPair.activeFront ? 'on' : ''}`}
        style={{ zIndex: !bgPair.activeFront ? 2 : 1 }}
      />

      {/* Cinematic Theater Intro Backdrop + Warm Floating Motes */}
      {!ready && (
        <div
          onClick={skipIntro}
          className={`fixed inset-0 z-25 overflow-hidden transition-all duration-1000 ease-out ${
            introFade ? 'opacity-0 scale-105 pointer-events-none' : 'opacity-100 scale-100'
          }`}
          style={{
            background:
              'radial-gradient(circle at 50% 62%, #222947 0%, #0b0f1f 52%, #020308 100%)',
          }}
        >
          {[14, 28, 42, 58, 74, 86].map((leftPct, i) => (
            <span
              key={leftPct}
              aria-hidden="true"
              className="stage-mote absolute rounded-full bg-[#ffd43b]/45 blur-[1px] pointer-events-none"
              style={{
                width: `${4 + (i % 3) * 2}px`,
                height: `${4 + (i % 3) * 2}px`,
                left: `${leftPct}%`,
                bottom: `${18 + (i % 4) * 14}%`,
                animationDelay: `${i * 0.65}s`,
              }}
            />
          ))}
        </div>
      )}

      {/* Cinematic Curtain-Call Outro Backdrop */}
      {outroActive && (
        <div
          className="fixed inset-0 z-25 overflow-hidden transition-opacity duration-700"
          style={{
            background:
              'radial-gradient(circle at 30% 62%, #2f254f 0%, #141936 52%, #070a18 100%)',
          }}
        >
          {[10, 22, 36, 52, 68, 82, 92].map((leftPct, i) => (
            <span
              key={leftPct}
              aria-hidden="true"
              className="stage-mote absolute rounded-full bg-[#ffe066]/55 blur-[1px] pointer-events-none"
              style={{
                width: `${5 + (i % 3) * 2}px`,
                height: `${5 + (i % 3) * 2}px`,
                left: `${leftPct}%`,
                bottom: `${14 + (i % 4) * 16}%`,
                animationDelay: `${i * 0.55}s`,
              }}
            />
          ))}
        </div>
      )}

      {/* Top HUD (No 5-star badge; clean slide dots + gentle audio toggle) */}
      <header
        className={`fixed top-2 left-2.5 right-2.5 sm:left-3 sm:right-3 flex items-center justify-between gap-2 z-45 transition-opacity duration-500 ${
          ready ? 'opacity-100' : 'opacity-0 pointer-events-none'
        }`}
      >
        <div className="hidden sm:block bg-white rounded-full px-3.5 py-1.5 text-xs sm:text-sm font-extrabold shadow-sm text-[#1d2b53] whitespace-nowrap">
          Қазақ әдебиеті · Бос уақыт
        </div>
        <div className="sm:hidden bg-white rounded-full px-2.5 py-1 text-xs font-extrabold shadow-sm text-[#1d2b53] whitespace-nowrap">
          Бос уақыт
        </div>

        <nav aria-label="Слайдтар" className="flex items-center gap-1 sm:gap-1.5">
          {SLIDES.map((s, idx) => (
            <button
              key={s.say}
              type="button"
              onClick={() => goToSlide(idx)}
              aria-label={`Слайд ${idx + 1}`}
              aria-current={idx === cur ? 'step' : undefined}
              className={`h-2 sm:h-2.5 rounded-full border-0 cursor-pointer transition-all ${
                idx === cur
                  ? 'w-5 sm:w-7 bg-white'
                  : idx < cur
                  ? 'w-2 sm:w-2.5 bg-[#ffd43b]'
                  : 'w-2 sm:w-2.5 bg-white/60 hover:bg-white/90'
              }`}
            />
          ))}
        </nav>

        <button
          type="button"
          onClick={toggleMute}
          aria-label={muted ? 'Дыбысты қосу' : 'Дыбысты өшіру'}
          className="bg-white rounded-full p-2 text-[#1d2b53] shadow-sm border-0 cursor-pointer hover:bg-[#f1f5f9] transition-colors flex items-center justify-center"
          data-testid="sound-toggle"
        >
          {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
        </button>
      </header>

      {/* Speech Bubble */}
      {speech && (
        <div
          className="fixed z-40 pointer-events-none"
          style={{
            top: isPortrait ? '48px' : '56px',
            left: isPortrait
              ? '50%'
              : `clamp(180px, ${bubbleCenterPct}%, calc(100vw - 180px))`,
            transform: 'translateX(-50%)',
          }}
        >
          <div
            key={`speech-${speechKey}`}
            className="say-pop bg-white rounded-2xl px-3.5 py-2 text-xs sm:text-base font-extrabold shadow-md text-[#1d2b53] text-center max-w-[min(340px,calc(100vw-24px))] w-max"
          >
            {speech}
          </div>
        </div>
      )}

      {/* 3D WebGL Raymarched Aldar + 3D Animated Backpack */}
      {!webglDisabled && (
        <AldarCanvas
          poseTarget={poseTarget}
          happyUntil={happyUntil}
          sadUntil={sadUntil}
          talkUntil={talkUntil}
          bowAmount={outroBow ? 0.95 : 0}
          introPhase={introPhase}
          introDarkBg={(!ready && !introFade) || outroActive}
          onIntroArrive={handleIntroArrive}
          backpackActive={ready && !outroActive && cur === 2}
          backpackPullTrigger={bagPullTrigger}
          onBackpackStageChange={handleBackpackStageChange}
          onCanvasClick={() => {
            if (cur === 2 && bagStage === 'ready' && !outroActive) {
              setBagPullTrigger((v) => v + 1);
            }
          }}
          onWebGLUnavailable={() => setWebglDisabled(true)}
        />
      )}

      {/* Main Slide Card */}
      {ready && !outroActive && (
        <section
          ref={cardRef}
          key={`slide-${cur}`}
          className={`slide-card pos-${currentSlide.pos} in-${currentSlide.anim}`}
          data-testid={`slide-${cur}`}
        >
          {cur === 0 && (
            <div className="flex flex-col items-center gap-4 py-2">
              <h1 className="text-4xl sm:text-6xl font-black text-[#d9480f] drop-shadow-[0_4px_0_#fff]">
                {'Менің бос уақытым'.split('').map((ch, idx) => (
                  <span
                    key={`${idx}-${ch}`}
                    className="title-letter"
                    style={{ animationDelay: `${0.15 + idx * 0.04}s` }}
                  >
                    {ch === ' ' ? '\u00A0' : ch}
                  </span>
                ))}
              </h1>
              <p className="bg-white/90 rounded-2xl px-5 py-3 text-base sm:text-xl font-bold text-[#1d2b53] max-w-xl">
                Алдармен бірге көңілді саяхат жасайық!
                <br />
                Қызықты тапсырмаларды орындап, сиқырлы сандықты аш!
              </p>
              <button
                type="button"
                data-start="true"
                onClick={() => goToSlide(1)}
                className="game-btn text-lg sm:text-xl px-7 py-3"
              >
                Бастау 🚀
              </button>
            </div>
          )}

          {cur === 1 && (
            <div className="w-full flex flex-col items-center gap-3 my-auto">
              <h2 className="text-2xl sm:text-3xl font-extrabold text-[#d9480f]">
                Бос уақыт деген не?
              </h2>
              <p className="text-sm sm:text-base font-bold text-[#1d2b53] max-w-xl">
                Бос уақыт — сабақ пен міндетті істерден кейінгі уақыт. Оны пайдалы,
                көңілді және достармен бірге өткізуге болады!
              </p>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 w-full max-w-2xl">
                {FREE_TIME_TILES.map((tile, idx) => (
                  <div
                    key={tile.title}
                    style={{ ['--stagger' as string]: idx }}
                    className="stagger-in bg-[#e7f5ff] rounded-2xl p-3 font-extrabold text-sm flex flex-col items-center gap-1 transition-transform duration-200 hover:-translate-y-1 shadow-xs"
                  >
                    <span className="text-4xl">{tile.emoji}</span>
                    <span>{tile.title}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {cur === 2 && (
            <div className="w-full my-auto">
              <BackpackGame
                key={`bag-${presentationRunId}`}
                bagStage={webglDisabled ? 'ready' : bagStage}
                onPullFromBag={() => setBagPullTrigger((v) => v + 1)}
                onCheer={cheer}
                onOops={oops}
                onComplete={() => completeGame('Жарайсың! Барлық заттар табылды! 🎉')}
                onSkipIntro={() => setBagStage('ready')}
              />
            </div>
          )}

          {cur === 3 && (
            <div className="w-full flex flex-col items-center gap-3 my-auto max-w-2xl">
              <h2 className="text-2xl sm:text-3xl font-extrabold text-[#d9480f]">
                📖 Алдардың демалысы
              </h2>
              <div className="bg-[#fff9db] border-2 border-[#ffe066] rounded-2xl p-4 text-left space-y-1.5 text-sm sm:text-base font-bold text-[#1d2b53]">
                {STORY_PASSAGE_LINES.map((line, idx) => (
                  <p
                    key={line}
                    style={{ ['--stagger' as string]: idx }}
                    className="stagger-in"
                  >
                    {segmentStoryLine(line, activeStoryTargets).map((seg, segIdx) =>
                      seg.isTarget ? (
                        <mark
                          key={`${idx}-${segIdx}`}
                          data-testid="story-highlight"
                          className="underline decoration-2 decoration-[#d9480f] underline-offset-4 bg-[#ffe066]/70 text-[#9c3608] font-black px-1 rounded"
                        >
                          {seg.text}
                        </mark>
                      ) : (
                        <span key={`${idx}-${segIdx}`}>{seg.text}</span>
                      )
                    )}
                  </p>
                ))}
              </div>
              <p className="text-sm font-extrabold text-[#0c8599] stagger-in" style={{ ['--stagger' as string]: 7 }}>
                Келесі бетте осы мәтіндегі 8 сөзді қараңғы бөлмеден іздейміз. Есте сақта!
              </p>
            </div>
          )}

          {cur === 4 && (
            <div className="w-full my-auto">
              <DarkRoomGame
                words={darkRoomWords}
                foundWords={darkRoomFoundWords}
                showAllLight={darkRoomShowAllLight}
                onFoundWordsChange={setDarkRoomFoundWords}
                onShowAllLightChange={setDarkRoomShowAllLight}
                onReshuffle={reshuffleDarkRoom}
                onCheer={cheer}
                onOops={oops}
                onComplete={() => completeGame('Керемет! Барлық сөздер табылды! 🔦')}
              />
            </div>
          )}

          {cur === 5 && (
            <div className="w-full flex flex-col items-center gap-3 my-auto">
              <h2 className="text-2xl sm:text-3xl font-extrabold text-[#d9480f]">
                🏇 Ұлттық және топтық ойындар
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 w-full max-w-2xl">
                {NATIONAL_GROUP_GAMES.map((g, idx) => (
                  <div
                    key={g.title}
                    style={{ ['--stagger' as string]: idx }}
                    className="stagger-in bg-[#e7f5ff] rounded-2xl p-3.5 flex flex-col items-center gap-1 transition-transform duration-200 hover:-translate-y-1 shadow-xs"
                  >
                    <span className="text-4xl">{g.emoji}</span>
                    <span className="text-lg font-extrabold text-[#1d2b53]">
                      {g.title}
                    </span>
                    <p className="text-xs sm:text-sm font-bold text-[#495057]">
                      {g.desc}
                    </p>
                  </div>
                ))}
              </div>
              <p className="text-sm sm:text-base font-extrabold text-[#2b8a3e] stagger-in" style={{ ['--stagger' as string]: 4 }}>
                Бірінші байлық — денсаулық! Топпен ойнау — достықты нығайтады!
              </p>
            </div>
          )}

          {cur === 6 && (
            <div className="w-full my-auto">
              <ClassChallengeGame
                key={`challenge-${presentationRunId}`}
                onCheer={cheer}
                onOops={oops}
                onComplete={() => completeGame('Тамаша ойын! Топтар нағыз тапқыр екен! 🎉')}
              />
            </div>
          )}

          {cur === 7 && (
            <div className="w-full my-auto">
              <ProverbGame
                key={`proverb-${presentationRunId}`}
                onCheer={cheer}
                onOops={oops}
                onComplete={() => completeGame('Керемет! 5 мақал толық құралды! 📜')}
              />
            </div>
          )}

          {cur === 8 && (
            <div className="w-full my-auto">
              <MyDayGame
                key={`myday-${presentationRunId}`}
                onCheer={cheer}
                onOops={oops}
                onComplete={() => completeGame('Өте жақсы! Пайдалы күн тәртібі дайын! ⏰')}
              />
            </div>
          )}

          {cur === 9 && (
            <div className="w-full my-auto">
              <ChestSlide
                key={`chest-${presentationRunId}`}
                onCheer={cheer}
                onStartOutro={startOutro}
                onRestartJourney={restartPresentation}
              />
            </div>
          )}
        </section>
      )}

      {/* Theatrical Cinematic Outro Finale */}
      {ready && outroActive && (
        <section
          data-testid="cinematic-outro"
          className={`outro-reveal fixed z-35 flex flex-col items-center text-center shadow-2xl border border-[#ffd43b]/35 ${
            isPortrait
              ? 'left-3 right-3 top-[45%] bottom-4 overflow-y-auto rounded-2xl px-4 py-4 gap-2.5'
              : 'left-[43%] right-[6%] top-1/2 -translate-y-1/2 rounded-3xl px-8 py-8 gap-4'
          }`}
          style={{
            background:
              'linear-gradient(160deg, rgba(24, 30, 62, 0.94) 0%, rgba(15, 20, 44, 0.96) 100%)',
          }}
        >
          <div
            className={`gentle-float leading-none ${isPortrait ? 'text-4xl' : 'text-5xl sm:text-6xl'}`}
            aria-hidden="true"
          >
            👑
          </div>
          <h2 className="text-xl sm:text-4xl font-black text-[#ffe066] tracking-tight">
            Саяхат сәтті аяқталды!
          </h2>
          <p className="text-xs sm:text-lg font-bold text-[#e2e8f0] max-w-lg leading-relaxed">
            Бос уақытыңды әрқашан пайдалы, қызықты әрі жақындарыңмен көңілді өткіз!
          </p>

          <div className="w-full max-w-sm h-px bg-gradient-to-r from-transparent via-[#ffd43b]/60 to-transparent my-0.5 sm:my-1" />

          <div
            className="stagger-in flex flex-col items-center gap-0.5 sm:gap-1"
            style={{ ['--stagger' as string]: 2 }}
          >
            <span className="text-xs sm:text-sm font-bold text-[#94a3b8]">
              Презентация авторы
            </span>
            <span
              data-testid="outro-author"
              className="text-lg sm:text-2xl font-black text-white tracking-wide"
            >
              Жанерке Нұрлыбекқызы
            </span>
          </div>

          <div
            className="stagger-in flex flex-wrap items-center justify-center gap-2.5 sm:gap-3 mt-1 sm:mt-2"
            style={{ ['--stagger' as string]: 4 }}
          >
            <button
              type="button"
              className="game-btn text-sm sm:text-base px-5 py-2 sm:px-6 sm:py-2.5"
              onClick={restartPresentation}
            >
              Басынан қайта саяхаттау 🔄
            </button>
            <button
              type="button"
              onClick={() => {
                setOutroActive(false);
                setOutroBow(false);
              }}
              className="rounded-2xl px-4 py-2 sm:py-2.5 text-xs sm:text-sm font-extrabold text-[#e2e8f0] bg-white/10 hover:bg-white/20 border border-white/20 cursor-pointer transition-colors"
            >
              Слайдқа оралу
            </button>
          </div>
        </section>
      )}

      {/* Subtle Keyboard & Swipe Hint */}
      {ready && !hintHidden && !outroActive && (
        <div
          className="fixed bottom-2.5 left-1/2 -translate-x-1/2 z-45 bg-white/95 rounded-full px-4 py-1.5 text-xs font-extrabold shadow-sm text-[#475569] pointer-events-none whitespace-nowrap"
          data-testid="nav-hint"
        >
          ◀ пернетақта (← →) немесе сипап өт ▶
        </div>
      )}
    </div>
  );
}
