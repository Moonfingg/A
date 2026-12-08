import type {
  BackpackItem,
  ClassChallenge,
  DayActivity,
} from './gamesData';

export interface BackpackRound {
  item: BackpackItem;
  choices: string[];
}

export interface DarkRoomWord {
  word: string;
  isTarget: boolean;
  leftPct: number;
  topPct: number;
}

export const MAX_PROVERB_ROUNDS = 5;

export function shuffleArray<T>(items: readonly T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function buildBackpackRounds(
  pool: readonly BackpackItem[],
  roundCount = 8,
  choiceCount = 4
): BackpackRound[] {
  const chosen = shuffleArray(pool).slice(0, Math.min(roundCount, pool.length));
  return chosen.map((item) => {
    const distractors = shuffleArray(pool.filter((p) => p.id !== item.id))
      .slice(0, Math.max(1, choiceCount - 1))
      .map((p) => p.title);
    return {
      item,
      choices: shuffleArray([item.title, ...distractors]),
    };
  });
}

export function buildDarkRoomBoard(
  targets: readonly string[],
  distractors: readonly string[],
  targetCount = 8,
  distractorCount = 8
): DarkRoomWord[] {
  const chosenTargets = shuffleArray(targets).slice(0, Math.min(targetCount, targets.length));
  const chosenDistractors = shuffleArray(distractors).slice(
    0,
    Math.min(distractorCount, distractors.length)
  );
  const combined = shuffleArray([
    ...chosenTargets.map((word) => ({ word, isTarget: true })),
    ...chosenDistractors.map((word) => ({ word, isTarget: false })),
  ]);

  const cols = 4;
  const rows = Math.ceil(combined.length / cols);

  return combined.map((entry, idx) => {
    const col = idx % cols;
    const row = Math.floor(idx / cols);
    const cellWidth = 88 / cols;
    const cellHeight = 78 / rows;
    const leftPct = Math.round(4 + col * cellWidth + Math.random() * Math.max(2, cellWidth - 16));
    const topPct = Math.round(6 + row * cellHeight + Math.random() * Math.max(2, cellHeight - 14));
    return {
      ...entry,
      leftPct: Math.min(76, leftPct),
      topPct: Math.min(82, topPct),
    };
  });
}

export function buildClassChallengeBoard(
  pool: readonly ClassChallenge[],
  tileCount = 12
): ClassChallenge[] {
  return shuffleArray(pool).slice(0, Math.min(tileCount, pool.length));
}

export function sampleProverbs(
  pool: readonly string[][],
  requestedCount = MAX_PROVERB_ROUNDS
): string[][] {
  const clamped = Math.max(1, Math.min(MAX_PROVERB_ROUNDS, Math.floor(requestedCount)));
  return shuffleArray(pool).slice(0, Math.min(clamped, pool.length));
}

export function buildDayActivityDeck(
  pool: readonly DayActivity[],
  deckSize = 10
): DayActivity[] {
  const helpful = shuffleArray(pool.filter((a) => a.kind === 'helpful'));
  const hobby = shuffleArray(pool.filter((a) => a.kind === 'hobby'));
  const traps = shuffleArray(pool.filter((a) => a.kind === 'trap'));

  const guaranteed = [
    ...helpful.slice(0, 4),
    ...hobby.slice(0, 4),
    ...traps.slice(0, 2),
  ];

  if (guaranteed.length >= deckSize) {
    return shuffleArray(guaranteed.slice(0, deckSize));
  }

  const usedIds = new Set(guaranteed.map((a) => a.id));
  const rest = shuffleArray(pool.filter((a) => !usedIds.has(a.id)));
  return shuffleArray([...guaranteed, ...rest].slice(0, Math.min(deckSize, pool.length)));
}

export function evaluateDayPick(activity: DayActivity): {
  accepted: boolean;
  message: string;
} {
  if (activity.kind === 'trap') {
    return {
      accepted: false,
      message: activity.reaction,
    };
  }
  return {
    accepted: true,
    message: activity.reaction,
  };
}

export interface StorySegment {
  text: string;
  isTarget: boolean;
}

const TARGET_STORY_ALIASES: Record<string, string[]> = {
  бауырсақ: ['бауырсағын', 'бауырсақ'],
  бақша: ['бақшаға', 'бақша'],
};

const KAZAKH_WORD_SPLIT_RE = /([A-Za-zА-Яа-яЁёӘәҒғҚқҢңӨөҰұҮүҺһІі-]+)/;

export function segmentStoryLine(
  line: string,
  activeTargets: readonly string[]
): StorySegment[] {
  const matchSet = new Set<string>();
  for (const raw of activeTargets) {
    const key = raw.toLowerCase();
    matchSet.add(key);
    const aliases = TARGET_STORY_ALIASES[key];
    if (aliases) {
      for (const alias of aliases) {
        matchSet.add(alias.toLowerCase());
      }
    }
  }

  return line
    .split(KAZAKH_WORD_SPLIT_RE)
    .filter((part) => part.length > 0)
    .map((part) => ({
      text: part,
      isTarget: matchSet.has(part.toLowerCase()),
    }));
}
