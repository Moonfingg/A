import { useState } from 'react';
import {
  DAY_ACTIVITIES,
  DAY_SLOTS,
  type DayActivity,
} from './gamesData';
import { buildDayActivityDeck, evaluateDayPick } from './gameLogic';

interface MyDayGameProps {
  onCheer: (msg?: string) => void;
  onOops: (msg?: string) => void;
  onComplete: () => void;
}

const DECK_SIZE = 10;

export function MyDayGame({
  onCheer,
  onOops,
  onComplete,
}: MyDayGameProps) {
  const [deck, setDeck] = useState<DayActivity[]>(() =>
    buildDayActivityDeck(DAY_ACTIVITIES, DECK_SIZE)
  );
  const [filledSlots, setFilledSlots] = useState<(DayActivity | null)[]>(() =>
    Array(DAY_SLOTS.length).fill(null)
  );
  const [activeSlotIdx, setActiveSlotIdx] = useState<number>(0);
  const [wrongId, setWrongId] = useState<string | null>(null);
  const [lastReaction, setLastReaction] = useState<string>(
    'Күннің әр бөлігіне лайықты, пайдалы істі таңдаңдар.'
  );
  const [wonSent, setWonSent] = useState<boolean>(false);

  const usedIds = new Set(
    filledSlots.filter((s): s is DayActivity => s !== null).map((s) => s.id)
  );
  const filledCount = usedIds.size;
  const isComplete = filledCount === DAY_SLOTS.length;

  const handleSelectActivity = (activity: DayActivity) => {
    if (isComplete || usedIds.has(activity.id)) return;
    const result = evaluateDayPick(activity);

    if (!result.accepted) {
      setWrongId(activity.id);
      setLastReaction(result.message);
      onOops(result.message);
      setTimeout(() => setWrongId(null), 500);
      return;
    }

    const updated = [...filledSlots];
    updated[activeSlotIdx] = activity;
    setFilledSlots(updated);
    setLastReaction(result.message);
    onCheer(result.message);

    const nextEmpty = updated.findIndex((item) => item === null);
    if (nextEmpty !== -1) {
      setActiveSlotIdx(nextEmpty);
    } else if (!wonSent) {
      setWonSent(true);
      onComplete();
    } else {
      onComplete();
    }
  };

  const handleShuffleRemaining = () => {
    const remainingPool = DAY_ACTIVITIES.filter((a) => !usedIds.has(a.id));
    setDeck(buildDayActivityDeck(remainingPool, DECK_SIZE));
  };

  const handleResetAll = () => {
    setDeck(buildDayActivityDeck(DAY_ACTIVITIES, DECK_SIZE));
    setFilledSlots(Array(DAY_SLOTS.length).fill(null));
    setActiveSlotIdx(0);
    setWrongId(null);
    setLastReaction('Күннің әр бөлігіне лайықты, пайдалы істі таңдаңдар.');
  };

  return (
    <div className="w-full flex flex-col items-center gap-3.5 max-w-3xl mx-auto">
      <div className="flex flex-col items-center gap-1">
        <h2 className="text-2xl sm:text-3xl font-extrabold text-[#d9480f]">
          ⏰ Менің күнім
        </h2>
        <p className="text-sm font-bold text-[#475569]">
          Шынайы күн тәртібін құрастыр ·{' '}
          <span className="text-[#16a34a] tabular-nums" data-testid="day-progress">
            {filledCount} / {DAY_SLOTS.length}
          </span>
        </p>
      </div>

      {/* 6 Calm, Spacious Time Slots */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 w-full" data-testid="day-slots">
        {DAY_SLOTS.map((slot, idx) => {
          const placed = filledSlots[idx];
          const isActive = !isComplete && idx === activeSlotIdx;
          return (
            <button
              key={slot.id}
              type="button"
              onClick={() => !placed && setActiveSlotIdx(idx)}
              className={`rounded-2xl px-3.5 py-2.5 text-left border transition-all cursor-pointer min-h-20 flex flex-col justify-between ${
                placed
                  ? 'bg-[#f0fdf4] border-[#86efac] text-[#1e293b]'
                  : isActive
                  ? 'bg-[#eff6ff] border-[#3b82f6] ring-2 ring-[#bfdbfe] text-[#1e293b]'
                  : 'bg-[#f8fafc] border-[#cbd5e1] text-[#64748b] hover:border-[#94a3b8]'
              }`}
            >
              <span className="text-xs font-extrabold text-[#0f172a]">
                {slot.title}
              </span>
              {placed ? (
                <span className="text-sm font-bold text-[#15803d] leading-snug mt-1">
                  {placed.emoji} {placed.label}
                </span>
              ) : (
                <span className="text-xs text-[#64748b] mt-1">{slot.hint}</span>
              )}
            </button>
          );
        })}
      </div>

      {/* Gentle Feedback Strip */}
      <div className="w-full rounded-2xl bg-[#f8fafc] border border-[#e2e8f0] px-4 py-2.5 text-sm font-bold text-[#334155]">
        {lastReaction}
      </div>

      {/* Eye-Friendly 2-Column Options Window */}
      {isComplete ? (
        <div className="w-full rounded-2xl bg-[#f0fdf4] border border-[#86efac] p-5 flex flex-col items-center gap-3">
          <p className="text-lg font-extrabold text-[#15803d]">
            Керемет! Пайдалы әрі дұрыс күн тәртібі дайын болды!
          </p>
          <p className="text-sm font-semibold text-[#334155]">
            Енді өз бос уақытың мен үйге қалай көмектесетініңді айтып бер.
          </p>
          <button type="button" className="game-btn text-sm" onClick={handleResetAll}>
            Жаңа күн тәртібін құрастыру 🔀
          </button>
        </div>
      ) : (
        <div className="w-full rounded-2xl bg-[#f8fafc] border border-[#e2e8f0] p-3 sm:p-4 flex flex-col gap-3">
          <div className="flex items-center justify-between text-xs sm:text-sm font-bold text-[#475569]">
            <span>
              Таңдаулы уақыт: <b className="text-[#1d4ed8]">{DAY_SLOTS[activeSlotIdx]?.title}</b>
            </span>
            <button
              type="button"
              onClick={handleShuffleRemaining}
              className="text-xs font-extrabold text-[#0284c7] hover:underline bg-transparent border-0 cursor-pointer"
            >
              Басқа нұсқаларды көрсету 🔀
            </button>
          </div>

          <div
            className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 w-full"
            data-testid="day-activity-deck"
          >
            {deck.map((activity, idx) => {
              const isUsed = usedIds.has(activity.id);
              const isWrong = wrongId === activity.id;
              if (isUsed) return null;
              return (
                <button
                  key={activity.id}
                  type="button"
                  onClick={() => handleSelectActivity(activity)}
                  style={{ ['--stagger' as string]: idx }}
                  className={`stagger-in rounded-xl px-4 py-3 text-left text-sm sm:text-[15px] font-bold border transition-all duration-200 cursor-pointer flex items-center gap-3 ${
                    isWrong
                      ? 'bg-[#fef2f2] border-[#f87171] text-[#b91c1c] animate-pulse'
                      : 'bg-white border-[#cbd5e1] text-[#1e293b] hover:-translate-y-0.5 hover:bg-[#f1f5f9] hover:border-[#60a5fa] shadow-[0_1px_2px_rgba(15,23,42,0.04)]'
                  }`}
                >
                  <span className="text-xl leading-none shrink-0">{activity.emoji}</span>
                  <span className="leading-snug">{activity.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
