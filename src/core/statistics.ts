import type {
  Range,
  StatisticsDirection,
  StatisticsGeneratorConfig,
  StatisticsListProblem,
  StatisticsProblem,
  StatisticsTableProblem,
  StatisticsTableQuestion,
} from '../types';
import { formatDecimal1 } from './numberFormat';
import { mulberry32, pick, randomInt, type Rng } from './rng';

/** Tak på omdragningsförsök innan generatorn ger upp och accepterar kandidaten den har. */
const MAX_ATTEMPTS = 500;

export const STATISTICS_DIRECTIONS: readonly StatisticsDirection[] = [
  'mean',
  'median',
  'mode',
  'table',
  'diagram',
];

const TABLE_QUESTIONS: readonly StatisticsTableQuestion[] = [
  'total',
  'difference',
  'most',
  'least',
  'mean',
];

/** Hur många tal/kategorier en uppgift har — gäller både lägesmåttslistan
 * och tabellens/diagrammets kategorier. */
const COUNT_RANGE: Range = { min: 4, max: 6 };

/** Diagramuppgifter snäpper alla antal till en multipel av detta — annars
 * hamnar stapeltopparna inte på en hjälplinje och går inte att läsa av exakt,
 * se drawStatisticsFigure i pdf/statisticsFigure.ts. */
export const DIAGRAM_STEP = 2;

interface ListContext {
  /** Inledningstext, avslutas med ":" — listan med tal skrivs ut direkt efter. */
  context: string;
}

const LIST_CONTEXTS: readonly ListContext[] = [
  { context: 'Fem elever sprang 60 meter. Deras tider i sekunder var:' },
  { context: 'Klassen mätte temperaturen (°C) klockan tolv under en vecka:' },
  { context: 'Lisa kastade pil. Hennes poäng i de senaste omgångarna var:' },
  { context: 'Antal mål i fotbollslagets senaste matcher var:' },
  { context: 'Priserna (kr) på några olika böcker i bokhandeln var:' },
  { context: 'Antal böcker som några elever läste i somras var:' },
  { context: 'En simmare tog tiden (sekunder) på 50 meter frisim i sina senaste lopp:' },
];

interface TableTheme {
  subject: string;
  unit: string;
  items: readonly string[];
}

const TABLE_THEMES: readonly TableTheme[] = [
  {
    subject: 'Antal elever som valde respektive frukt som favorit',
    unit: 'elever',
    items: ['Äpple', 'Banan', 'Apelsin', 'Päron', 'Druvor', 'Jordgubbe'],
  },
  {
    subject: 'Antal elever i klassen som har respektive husdjur',
    unit: 'elever',
    items: ['Hund', 'Katt', 'Kanin', 'Fisk', 'Hamster', 'Fågel'],
  },
  {
    subject: 'Antal sålda glassar en vecka',
    unit: 'glassar',
    items: ['Vanilj', 'Choklad', 'Jordgubb', 'Pistage', 'Mint'],
  },
  {
    subject: 'Antal elever som åker respektive färdmedel till skolan',
    unit: 'elever',
    items: ['Buss', 'Cykel', 'Bil', 'Går', 'Sparkcykel'],
  },
  {
    subject: 'Antal böcker utlånade på biblioteket under en vecka',
    unit: 'böcker',
    items: ['Måndag', 'Tisdag', 'Onsdag', 'Torsdag', 'Fredag'],
  },
  {
    subject: 'Antal elever som tränar respektive idrott på fritiden',
    unit: 'elever',
    items: ['Fotboll', 'Simning', 'Löpning', 'Innebandy', 'Tennis', 'Ridning'],
  },
];

export function generateStatisticsProblems(config: StatisticsGeneratorConfig): StatisticsProblem[] {
  const directions: StatisticsDirection[] =
    config.directions.length > 0 ? config.directions : ['mean'];
  if (config.count <= 0) {
    return [];
  }

  const rng = mulberry32(config.seed);
  const seen = config.avoidDuplicates ? new Set<string>() : undefined;

  const problems: StatisticsProblem[] = [];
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

export function isStatisticsTableProblem(
  problem: StatisticsProblem,
): problem is StatisticsTableProblem {
  return problem.direction === 'table' || problem.direction === 'diagram';
}

function problemKey(problem: StatisticsProblem): string {
  if (isStatisticsTableProblem(problem)) {
    return `${problem.direction}:${problem.subject}:${problem.counts.join(',')}:${problem.question}`;
  }
  return `${problem.direction}:${problem.context}:${problem.values.join(',')}`;
}

function createProblem(
  direction: StatisticsDirection,
  valueRange: Range,
  rng: Rng,
): StatisticsProblem {
  if (direction === 'mean' || direction === 'median' || direction === 'mode') {
    return createListProblem(direction, valueRange, rng);
  }
  return createTableProblem(direction, valueRange, rng);
}

function createListProblem(
  direction: 'mean' | 'median' | 'mode',
  valueRange: Range,
  rng: Rng,
): StatisticsListProblem {
  const n = randomInt(rng, COUNT_RANGE.min, COUNT_RANGE.max);
  const { context } = pick(rng, LIST_CONTEXTS);

  let values: number[];
  if (direction === 'mode') {
    // Typvärdet ska vara entydigt: dra talen ur en liten pool (mindre än n)
    // så att minst ett tal garanterat upprepas, och gör om dragningen tills
    // precis ETT tal är vanligast (ingen delad förstaplats).
    let attempt = 0;
    do {
      const poolSize = Math.max(2, n - 2);
      const pool = Array.from({ length: poolSize }, () =>
        randomInt(rng, valueRange.min, valueRange.max),
      );
      values = Array.from({ length: n }, () => pick(rng, pool));
      attempt++;
    } while (!hasUniqueMode(values) && attempt < MAX_ATTEMPTS);
  } else {
    values = Array.from({ length: n }, () => randomInt(rng, valueRange.min, valueRange.max));
  }

  const answer =
    direction === 'mean'
      ? formatMean(values)
      : direction === 'median'
        ? formatMedian(values)
        : String(computeMode(values));

  const questionText =
    direction === 'mean'
      ? 'Vad är medelvärdet?'
      : direction === 'median'
        ? 'Vad är medianen?'
        : 'Vilket tal är typvärdet (förekommer oftast)?';

  return { direction, context, values, questionText, answer };
}

function hasUniqueMode(values: number[]): boolean {
  const counts = new Map<number, number>();
  for (const value of values) {
    counts.set(value, (counts.get(value) ?? 0) + 1);
  }
  const max = Math.max(...counts.values());
  const modes = [...counts.entries()].filter(([, count]) => count === max);
  return max > 1 && modes.length === 1;
}

function computeMode(values: number[]): number {
  const counts = new Map<number, number>();
  for (const value of values) {
    counts.set(value, (counts.get(value) ?? 0) + 1);
  }
  let best = values[0];
  let bestCount = 0;
  for (const [value, count] of counts) {
    if (count > bestCount) {
      best = value;
      bestCount = count;
    }
  }
  return best;
}

function formatMean(values: number[]): string {
  const sum = values.reduce((a, b) => a + b, 0);
  return formatDecimal1(sum / values.length);
}

function formatMedian(values: number[]): string {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  const median = sorted.length % 2 === 0 ? (sorted[mid - 1] + sorted[mid]) / 2 : sorted[mid];
  return formatDecimal1(median);
}

function createTableProblem(
  direction: 'table' | 'diagram',
  valueRange: Range,
  rng: Rng,
): StatisticsTableProblem {
  const theme = pick(rng, TABLE_THEMES);
  const n = Math.min(theme.items.length, randomInt(rng, COUNT_RANGE.min, COUNT_RANGE.max));
  const categories = shuffledSample(theme.items, n, rng);

  const counts =
    direction === 'diagram'
      ? categories.map(() => diagramCount(valueRange, rng))
      : categories.map(() => randomInt(rng, Math.max(1, valueRange.min), valueRange.max));

  const question = chooseQuestion(counts, rng);
  const { questionText, answer } = buildTableQuestion(question, theme, categories, counts, rng);

  return {
    direction,
    subject: theme.subject,
    categories,
    counts,
    question,
    questionText,
    answer,
  };
}

/** Snäpper ett slumpat antal till närmaste multipel av DIAGRAM_STEP (minst
 * ett steg), så att stapeltoppen alltid hamnar på en hjälplinje i diagrammet. */
function diagramCount(valueRange: Range, rng: Rng): number {
  const raw = randomInt(rng, Math.max(1, valueRange.min), valueRange.max);
  return Math.max(DIAGRAM_STEP, Math.round(raw / DIAGRAM_STEP) * DIAGRAM_STEP);
}

function shuffledSample<T>(items: readonly T[], n: number, rng: Rng): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = randomInt(rng, 0, i);
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy.slice(0, n);
}

/** Väljer en fråga som har ett entydigt svar för just denna tabell — 'most'/
 * 'least' kräver att max/min inte är delad, annars dras en annan fråga. */
function chooseQuestion(counts: number[], rng: Rng): StatisticsTableQuestion {
  let attempt = 0;
  let question = pick(rng, TABLE_QUESTIONS);
  while (
    (question === 'most' || question === 'least') &&
    !hasUniqueExtreme(counts) &&
    attempt < MAX_ATTEMPTS
  ) {
    question = pick(rng, TABLE_QUESTIONS);
    attempt++;
  }
  return question;
}

function hasUniqueExtreme(counts: number[]): boolean {
  const max = Math.max(...counts);
  const min = Math.min(...counts);
  return (
    counts.filter((c) => c === max).length === 1 && counts.filter((c) => c === min).length === 1
  );
}

function buildTableQuestion(
  question: StatisticsTableQuestion,
  theme: TableTheme,
  categories: string[],
  counts: number[],
  rng: Rng,
): { questionText: string; answer: string } {
  switch (question) {
    case 'total': {
      const total = counts.reduce((a, b) => a + b, 0);
      return { questionText: `Hur många ${theme.unit} är det totalt?`, answer: String(total) };
    }
    case 'mean': {
      return { questionText: 'Vad är medelvärdet av antalen?', answer: formatMean(counts) };
    }
    case 'most': {
      const index = counts.indexOf(Math.max(...counts));
      return {
        questionText: 'Vilken kategori har flest?',
        answer: categories[index],
      };
    }
    case 'least': {
      const index = counts.indexOf(Math.min(...counts));
      return {
        questionText: 'Vilken kategori har färst?',
        answer: categories[index],
      };
    }
    case 'difference': {
      const [ai, bi] = distinctIndices(categories.length, rng);
      const diff = Math.abs(counts[ai] - counts[bi]);
      return {
        questionText: `Hur mycket fler ${theme.unit} är det för "${categories[ai]}" än för "${categories[bi]}"?`,
        answer: String(diff),
      };
    }
  }
}

function distinctIndices(length: number, rng: Rng): [number, number] {
  const a = randomInt(rng, 0, length - 1);
  let b = randomInt(rng, 0, length - 1);
  while (b === a && length > 1) {
    b = randomInt(rng, 0, length - 1);
  }
  return [a, b];
}

/**
 * Grov uppskattning av hur många unika uppgifter inställningarna rymmer, för
 * varningen i validateStatisticsConfig — samma roll som coordinatePoolSize.
 * Lägesmåtts-listorna slumpas i princip fritt, så poolen räknas konservativt
 * utifrån tabell-/diagramtemana (den mindre poolen av de två).
 */
export function statisticsPoolSize(config: StatisticsGeneratorConfig): number {
  const span = Math.max(1, config.valueRange.max - config.valueRange.min + 1);
  return TABLE_THEMES.length * TABLE_QUESTIONS.length * span;
}
