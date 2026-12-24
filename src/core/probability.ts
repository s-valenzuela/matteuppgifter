import type {
  ProbabilityDirection,
  ProbabilityGeneratorConfig,
  ProbabilityProblem,
  ProbabilitySpinnerProblem,
  ProbabilityTextProblem,
  Range,
} from '../types';
import { mulberry32, pick, randomInt, type Rng } from './rng';

/** Tak på omdragningsförsök innan generatorn ger upp och accepterar kandidaten den har. */
const MAX_ATTEMPTS = 500;

export const PROBABILITY_DIRECTIONS: readonly ProbabilityDirection[] = [
  'dice',
  'bag',
  'spinner',
  'combinatorics',
];

const DICE_SIDES = 6;
const DICE_NUMBER_WORDS: readonly string[] = [
  '',
  'en etta',
  'en tvåa',
  'en trea',
  'en fyra',
  'en femma',
  'en sexa',
];

/** Färgnamn i de böjningar som behövs: `common` ("en röd kula"), `neuter`
 * ("ett rött fält") och `plural` ("3 röda kulor"). */
interface ColorWord {
  common: string;
  neuter: string;
  plural: string;
}

const COLORS: readonly ColorWord[] = [
  { common: 'röd', neuter: 'rött', plural: 'röda' },
  { common: 'blå', neuter: 'blått', plural: 'blå' },
  { common: 'grön', neuter: 'grönt', plural: 'gröna' },
  { common: 'gul', neuter: 'gult', plural: 'gula' },
  { common: 'vit', neuter: 'vitt', plural: 'vita' },
  { common: 'svart', neuter: 'svart', plural: 'svarta' },
];

interface BagTheme {
  container: string;
  itemPlural: string;
  itemSingular: string;
}

const BAG_THEMES: readonly BagTheme[] = [
  { container: 'en påse', itemPlural: 'kulor', itemSingular: 'kula' },
  { container: 'en burk', itemPlural: 'godisbitar', itemSingular: 'godisbit' },
  { container: 'en låda', itemPlural: 'klossar', itemSingular: 'kloss' },
];

/** Lyckohjulets fältvikter hålls medvetet små och oberoende av valueRange —
 * annars blir vissa fält orimligt smala för att läsas/färgläggas tydligt i
 * figuren, se pdf/probabilityFigure.ts. */
const SPINNER_WEIGHT_RANGE: Range = { min: 1, max: 4 };

interface ComboTheme {
  build: (countA: number, countB: number) => { context: string; question: string };
}

const COMBINATORICS_THEMES: readonly ComboTheme[] = [
  {
    build: (a, b) => ({
      context: `Du ska välja en tröja och ett par byxor. Det finns ${a} olika tröjor och ${b} olika byxor.`,
      question: 'Hur många olika kombinationer av tröja och byxor kan du göra?',
    }),
  },
  {
    build: (a, b) => ({
      context: `På kiosken kan du välja glass med ${a} olika smaker och ${b} olika sorters strössel.`,
      question: 'Hur många olika kombinationer av smak och strössel finns det?',
    }),
  },
  {
    build: (a, b) => ({
      context: `Till frukost kan du välja mellan ${a} olika sorters bröd och ${b} olika sorters pålägg.`,
      question: 'Hur många olika kombinationer av bröd och pålägg kan du göra?',
    }),
  },
  {
    build: (a, b) => ({
      context: `På utflykten kan du välja mellan ${a} olika sätt att resa dit och ${b} olika saker att ha i matsäcken.`,
      question: 'Hur många olika kombinationer av resesätt och matsäck finns det?',
    }),
  },
  {
    build: (a, b) => ({
      context: `I spelet kan du välja mellan ${a} olika figurer och ${b} olika banor.`,
      question: 'Hur många olika kombinationer av figur och bana kan du välja?',
    }),
  },
];

export function generateProbabilityProblems(
  config: ProbabilityGeneratorConfig,
): ProbabilityProblem[] {
  const directions: ProbabilityDirection[] =
    config.directions.length > 0 ? config.directions : ['dice'];
  if (config.count <= 0) {
    return [];
  }

  const rng = mulberry32(config.seed);
  const seen = config.avoidDuplicates ? new Set<string>() : undefined;

  const problems: ProbabilityProblem[] = [];
  for (let i = 0; i < config.count; i++) {
    let problem = createProblem(pick(rng, directions), config.valueRange, rng);

    if (seen) {
      let attempt = 0;
      while (seen.has(problemKey(problem)) && attempt < MAX_ATTEMPTS) {
        problem = createProblem(pick(rng, directions), config.valueRange, rng);
        attempt++;
      }
      seen.add(problemKey(problem));
    }

    problems.push(problem);
  }

  return problems;
}

export function isProbabilitySpinnerProblem(
  problem: ProbabilityProblem,
): problem is ProbabilitySpinnerProblem {
  return problem.direction === 'spinner';
}

/** Hela frågetexten (för spinner: + vilket fält som är målet) räcker som
 * dubblettnyckel — den fångar redan all slumpad variation (tal, färger,
 * tema), samma princip som t.ex. koordinatuppgifternas problemKey. */
function problemKey(problem: ProbabilityProblem): string {
  const suffix = isProbabilitySpinnerProblem(problem) ? `:${problem.targetIndex}` : '';
  return `${problem.direction}:${problem.questionText}${suffix}:${problem.answer}`;
}

function createProblem(
  direction: ProbabilityDirection,
  valueRange: Range,
  rng: Rng,
): ProbabilityProblem {
  switch (direction) {
    case 'dice':
      return createDiceProblem(rng);
    case 'bag':
      return createBagProblem(valueRange, rng);
    case 'spinner':
      return createSpinnerProblem(rng);
    case 'combinatorics':
      return createCombinatoricsProblem(valueRange, rng);
  }
}

function createDiceProblem(rng: Rng): ProbabilityTextProblem {
  const kind = pick(rng, ['number', 'even', 'odd', 'greaterThan'] as const);

  let favorable: number;
  let eventText: string;
  if (kind === 'number') {
    const value = randomInt(rng, 1, DICE_SIDES);
    favorable = 1;
    eventText = `få ${DICE_NUMBER_WORDS[value]}`;
  } else if (kind === 'even') {
    favorable = 3;
    eventText = 'få ett jämnt tal';
  } else if (kind === 'odd') {
    favorable = 3;
    eventText = 'få ett udda tal';
  } else {
    const value = randomInt(rng, 1, DICE_SIDES - 1);
    favorable = DICE_SIDES - value;
    eventText = `få ett tal som är större än ${value}`;
  }

  return {
    direction: 'dice',
    questionText: `Du kastar en vanlig tärning (1–6). Vad är sannolikheten att ${eventText}?`,
    answer: reducedFraction(favorable, DICE_SIDES),
  };
}

function createBagProblem(valueRange: Range, rng: Rng): ProbabilityTextProblem {
  const theme = pick(rng, BAG_THEMES);
  const groupCount = randomInt(rng, 2, 3);
  const colors = shuffledSample(COLORS, groupCount, rng);
  const counts = colors.map(() =>
    randomInt(rng, Math.max(1, valueRange.min), Math.max(2, valueRange.max)),
  );
  const total = counts.reduce((a, b) => a + b, 0);
  const targetIndex = randomInt(rng, 0, groupCount - 1);
  // "INTE"-frågan behöver minst två grupper för att vara meningsfull — annars
  // är svaret alltid 0.
  const complement = groupCount > 1 && rng() < 0.35;
  const favorable = complement ? total - counts[targetIndex] : counts[targetIndex];

  const parts = colors.map((color, i) => `${counts[i]} ${color.plural}`);
  const context = `I ${theme.container} finns ${joinSwedishList(parts)} ${theme.itemPlural}.`;
  const target = colors[targetIndex];
  const questionText = complement
    ? `${context} Vad är sannolikheten att INTE dra en ${target.common} ${theme.itemSingular}?`
    : `${context} Vad är sannolikheten att dra en ${target.common} ${theme.itemSingular}?`;

  return {
    direction: 'bag',
    questionText,
    answer: reducedFraction(favorable, total),
  };
}

function createSpinnerProblem(rng: Rng): ProbabilitySpinnerProblem {
  const sectorCount = randomInt(rng, 2, 4);
  const colors = shuffledSample(COLORS, sectorCount, rng);
  const weights = colors.map(() =>
    randomInt(rng, SPINNER_WEIGHT_RANGE.min, SPINNER_WEIGHT_RANGE.max),
  );
  const sectors = colors.map((color, i) => ({ name: color.plural, count: weights[i] }));
  const total = weights.reduce((a, b) => a + b, 0);
  const targetIndex = randomInt(rng, 0, sectorCount - 1);
  const favorable = weights[targetIndex];

  return {
    direction: 'spinner',
    sectors,
    targetIndex,
    questionText: `Pilen snurrar och stannar slumpmässigt på ett fält. Vad är sannolikheten att den stannar på ett ${colors[targetIndex].neuter} fält?`,
    answer: reducedFraction(favorable, total),
  };
}

function createCombinatoricsProblem(valueRange: Range, rng: Rng): ProbabilityTextProblem {
  const theme = pick(rng, COMBINATORICS_THEMES);
  const min = Math.max(2, valueRange.min);
  const max = Math.max(min, valueRange.max);
  const countA = randomInt(rng, min, max);
  const countB = randomInt(rng, min, max);
  const { context, question } = theme.build(countA, countB);

  return {
    direction: 'combinatorics',
    questionText: `${context} ${question}`,
    answer: String(countA * countB),
  };
}

function joinSwedishList(parts: readonly string[]): string {
  if (parts.length <= 1) {
    return parts.join('');
  }
  return `${parts.slice(0, -1).join(', ')} och ${parts[parts.length - 1]}`;
}

function shuffledSample<T>(items: readonly T[], n: number, rng: Rng): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = randomInt(rng, 0, i);
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy.slice(0, n);
}

function gcd(a: number, b: number): number {
  return b === 0 ? a : gcd(b, a % b);
}

function reducedFraction(numerator: number, denominator: number): string {
  const divisor = gcd(numerator, denominator) || 1;
  return `${numerator / divisor}/${denominator / divisor}`;
}

/**
 * Grov uppskattning av hur många unika uppgifter inställningarna rymmer, för
 * varningen i validateProbabilityConfig — samma roll som statisticsPoolSize.
 * Tärningens pool är liten och fast (hanteras separat); bag/combinatorics
 * väger tyngst eftersom de faktiskt använder valueRange.
 */
export function probabilityPoolSize(config: ProbabilityGeneratorConfig): number {
  const span = Math.max(1, config.valueRange.max - config.valueRange.min + 1);
  const dicePool = 4 + DICE_SIDES;
  const bagPool = BAG_THEMES.length * COLORS.length * span;
  const spinnerPool = COLORS.length * (SPINNER_WEIGHT_RANGE.max - SPINNER_WEIGHT_RANGE.min + 1);
  const combinatoricsPool = COMBINATORICS_THEMES.length * span * span;
  return dicePool + bagPool + spinnerPool + combinatoricsPool;
}
