import type {
  GraphsDirection,
  GraphsGeneratorConfig,
  GraphsKind,
  GraphsLine,
  GraphsProblem,
} from '../types';
import { mulberry32, pick, randomInt, type Rng } from './rng';

/** Tak på omdragningsförsök innan generatorn ger upp och accepterar kandidaten den har. */
const MAX_ATTEMPTS = 500;

export const GRAPHS_KINDS: readonly GraphsKind[] = ['single', 'compare', 'pause'];
export const GRAPHS_DIRECTIONS: readonly GraphsDirection[] = ['forward', 'inverse', 'rate'];

/**
 * Ett scenario för en 'single'- eller 'pause'-uppgift: en rät linje
 * y = startY + slope·x, där BÅDE startY och slope alltid är heltalsmultiplar
 * av `yStep` — det garanterar att y alltid landar exakt på en av rutnätets
 * hjälplinjer för varje heltal x, se buildSingleLine.
 */
interface SingleScenario {
  xLabel: string;
  yLabel: string;
  yStep: number;
  xMaxOptions: readonly number[];
  /** Tillåtna lutningar (i enheter av yStep) för ett givet xMax — begränsat
   * så att y-axeln aldrig får fler än ca 10 hjälplinjer, se buildSingleLine. */
  slopeUnitsFor: (xMax: number) => number[];
  /** Tillåtet starttal (i enheter av yStep) — 0 för scenarier som alltid
   * börjar i origo (pris, sträcka), större för scenarier med ett naturligt
   * startvärde (redan vatten i bassängen, redan sparade pengar). */
  startYUnitsOptions: readonly number[];
  subject: (rng: Rng) => string;
  forwardQuestion: (subject: string, x: number) => string;
  inverseQuestion: (subject: string, y: number) => string;
  rateQuestion: (subject: string) => string;
  formatX: (x: number) => string;
  formatY: (y: number) => string;
  formatRate: (value: number) => string;
  /** Bara satt för scenarier som också används som 'pause'-uppgift (en paus
   * i resan/fyllningen/sparandet ger ett naturligt platt mittparti) — t.ex.
   * inte prisscenariot, där en "paus" i vikten inte är meningsfull. */
  pauseQuestion?: (subject: string) => string;
  formatDuration?: (n: number) => string;
}

const FRUIT_ITEMS: readonly string[] = [
  'äpplen',
  'bananer',
  'päron',
  'apelsiner',
  'jordgubbar',
  'godis',
];
const CYCLIST_NAMES: readonly string[] = ['Lisa', 'Erik', 'Maja', 'Oskar', 'Nour', 'Elin'];
const SAVER_NAMES: readonly string[] = ['Alex', 'Kian', 'Sara', 'Leo', 'Ines', 'Noa'];

/** Begränsar lutningen så att y-axeln får mellan ca 4 och 10 hjälplinjer
 * (startYUnits + slopeUnits·xMax) oavsett vilket xMax som slumpats — annars
 * blir rutnätet antingen för glest (svårt att läsa av exakt) eller så tätt
 * att siffrorna inte får plats. */
function slopeUnitsForMax(xMax: number, maxUnits: number): number[] {
  const limit = Math.max(1, Math.floor(8 / xMax));
  const options: number[] = [];
  for (let units = 1; units <= Math.min(maxUnits, limit); units++) {
    options.push(units);
  }
  return options.length > 0 ? options : [1];
}

const PRICE_SCENARIO: SingleScenario = {
  xLabel: 'Vikt (kg)',
  yLabel: 'Pris (kr)',
  yStep: 5,
  xMaxOptions: [4, 5, 6, 8],
  slopeUnitsFor: (xMax) => slopeUnitsForMax(xMax, 2),
  startYUnitsOptions: [0],
  subject: (rng) => pick(rng, FRUIT_ITEMS),
  forwardQuestion: (subject, x) => `Vad kostar ${x} kg ${subject}?`,
  inverseQuestion: (subject, y) => `Hur många kg ${subject} kan man köpa för ${y} kr?`,
  rateQuestion: (subject) => `Vad kostar ${subject} per kilo?`,
  formatX: (x) => `${x} kg`,
  formatY: (y) => `${y} kr`,
  formatRate: (value) => `${value} kr/kg`,
};

const DISTANCE_SCENARIO: SingleScenario = {
  xLabel: 'Tid (timmar)',
  yLabel: 'Sträcka (km)',
  yStep: 5,
  xMaxOptions: [4, 5, 6],
  slopeUnitsFor: (xMax) => slopeUnitsForMax(xMax, 2),
  startYUnitsOptions: [0],
  subject: (rng) => pick(rng, CYCLIST_NAMES),
  forwardQuestion: (subject, x) => `Hur långt har ${subject} cyklat efter ${x} timmar?`,
  inverseQuestion: (subject, y) => `Efter hur många timmar har ${subject} cyklat ${y} km?`,
  rateQuestion: (subject) => `Hur fort cyklar ${subject} (km per timme)?`,
  formatX: (x) => `${x} timmar`,
  formatY: (y) => `${y} km`,
  formatRate: (value) => `${value} km/h`,
  pauseQuestion: (subject) => `Hur länge stod ${subject}s cykel still?`,
  formatDuration: (n) => `${n} timmar`,
};

const FILL_SCENARIO: SingleScenario = {
  xLabel: 'Tid (min)',
  yLabel: 'Volym (liter)',
  yStep: 10,
  xMaxOptions: [4, 5, 6, 8],
  slopeUnitsFor: (xMax) => slopeUnitsForMax(xMax, 2),
  startYUnitsOptions: [0, 1, 2],
  subject: () => 'bassängen',
  forwardQuestion: (subject, x) => `Hur många liter vatten finns i ${subject} efter ${x} minuter?`,
  inverseQuestion: (subject, y) => `Efter hur många minuter innehåller ${subject} ${y} liter?`,
  rateQuestion: (subject) => `Hur många liter per minut fylls ${subject}?`,
  formatX: (x) => `${x} min`,
  formatY: (y) => `${y} liter`,
  formatRate: (value) => `${value} liter/min`,
  pauseQuestion: (subject) => `Hur länge fylldes inte ${subject} (stod stilla)?`,
  formatDuration: (n) => `${n} min`,
};

const SAVINGS_SCENARIO: SingleScenario = {
  xLabel: 'Vecka',
  yLabel: 'Pengar (kr)',
  yStep: 50,
  xMaxOptions: [4, 5, 6, 8],
  slopeUnitsFor: (xMax) => slopeUnitsForMax(xMax, 2),
  startYUnitsOptions: [0, 1, 2],
  subject: (rng) => pick(rng, SAVER_NAMES),
  forwardQuestion: (subject, x) => `Hur mycket har ${subject} sparat efter ${x} veckor?`,
  inverseQuestion: (subject, y) => `Efter hur många veckor har ${subject} sparat ${y} kr?`,
  rateQuestion: (subject) => `Hur mycket sparar ${subject} per vecka?`,
  formatX: (x) => `${x} veckor`,
  formatY: (y) => `${y} kr`,
  formatRate: (value) => `${value} kr/vecka`,
  pauseQuestion: (subject) => `Hur många veckor sparade ${subject} ingenting?`,
  formatDuration: (n) => `${n} veckor`,
};

const SINGLE_SCENARIOS: readonly SingleScenario[] = [
  PRICE_SCENARIO,
  DISTANCE_SCENARIO,
  FILL_SCENARIO,
  SAVINGS_SCENARIO,
];

/** Prisscenariot (vikt) har ingen meningsfull "paus" — bara de tre
 * resor/fyllning/sparande-liknande scenarierna används för kind 'pause'. */
const PAUSE_SCENARIOS: readonly SingleScenario[] = SINGLE_SCENARIOS.filter(
  (s) => s.pauseQuestion !== undefined,
);

interface CompareScenario {
  xLabel: string;
  yLabel: string;
  yStep: number;
  xMaxOptions: readonly number[];
  slopeUnitsFor: (xMax: number) => number[];
  startYUnitsOptions: readonly number[];
  subjects: (rng: Rng) => [string, string];
  /** true om ett STÖRRE y-värde "vinner" (t.ex. cyklat längst), false om ett
   * MINDRE värde vinner (t.ex. billigast taxi). */
  higherIsBetter: boolean;
  question: (x: number) => string;
}

function twoDistinct(rng: Rng, names: readonly string[]): [string, string] {
  const a = pick(rng, names);
  let b = pick(rng, names);
  let attempt = 0;
  while (b === a && attempt < MAX_ATTEMPTS) {
    b = pick(rng, names);
    attempt++;
  }
  return [a, b];
}

const CYCLIST_COMPARE_SCENARIO: CompareScenario = {
  xLabel: 'Tid (timmar)',
  yLabel: 'Sträcka (km)',
  yStep: 5,
  xMaxOptions: [4, 5, 6],
  slopeUnitsFor: (xMax) => slopeUnitsForMax(xMax, 3),
  startYUnitsOptions: [0],
  subjects: (rng) => twoDistinct(rng, CYCLIST_NAMES),
  higherIsBetter: true,
  question: (x) => `Vem har cyklat längst efter ${x} timmar?`,
};

const TAXI_COMPARE_SCENARIO: CompareScenario = {
  xLabel: 'Sträcka (km)',
  yLabel: 'Pris (kr)',
  yStep: 10,
  xMaxOptions: [4, 5, 6, 8],
  slopeUnitsFor: (xMax) => slopeUnitsForMax(xMax, 2),
  startYUnitsOptions: [0, 1, 2],
  subjects: () => ['Taxibolag A', 'Taxibolag B'],
  higherIsBetter: false,
  question: (x) => `Vilket taxibolag är billigast efter ${x} km?`,
};

const COMPARE_SCENARIOS: readonly CompareScenario[] = [
  CYCLIST_COMPARE_SCENARIO,
  TAXI_COMPARE_SCENARIO,
];

export function generateGraphsProblems(config: GraphsGeneratorConfig): GraphsProblem[] {
  const kinds: GraphsKind[] = config.kinds.length > 0 ? config.kinds : ['single'];
  const directions: GraphsDirection[] =
    config.directions.length > 0 ? config.directions : ['forward'];
  if (config.count <= 0) {
    return [];
  }

  const rng = mulberry32(config.seed);
  const seen = config.avoidDuplicates ? new Set<string>() : undefined;

  const problems: GraphsProblem[] = [];
  for (let i = 0; i < config.count; i++) {
    let problem = createProblem(pick(rng, kinds), directions, rng);

    if (seen) {
      let attempt = 0;
      while (seen.has(problemKey(problem)) && attempt < MAX_ATTEMPTS) {
        problem = createProblem(pick(rng, kinds), directions, rng);
        attempt++;
      }
      seen.add(problemKey(problem));
    }

    problems.push(problem);
  }

  return problems;
}

function createProblem(kind: GraphsKind, directions: GraphsDirection[], rng: Rng): GraphsProblem {
  if (kind === 'compare') return buildCompareProblem(rng);
  if (kind === 'pause') return buildPauseProblem(rng);
  return buildSingleProblem(pick(rng, directions), rng);
}

function problemKey(problem: GraphsProblem): string {
  return `${problem.kind}:${problem.questionText}:${problem.answer}`;
}

/** Bygger startY/lutning som heltalsmultiplar av scenariots yStep — se
 * SingleScenario-kommentaren. Delad av buildSingleProblem och
 * buildPauseProblem. */
function buildSingleLine(
  scenario: SingleScenario,
  rng: Rng,
): { xMax: number; startY: number; slope: number; yMax: number } {
  const xMax = pick(rng, scenario.xMaxOptions);
  const slopeUnits = pick(rng, scenario.slopeUnitsFor(xMax));
  const startYUnits = pick(rng, scenario.startYUnitsOptions);
  const startY = startYUnits * scenario.yStep;
  const slope = slopeUnits * scenario.yStep;
  const yMax = startY + slope * xMax;
  return { xMax, startY, slope, yMax };
}

function buildSingleProblem(direction: GraphsDirection, rng: Rng): GraphsProblem {
  const scenario = pick(rng, SINGLE_SCENARIOS);
  const { xMax, startY, slope, yMax } = buildSingleLine(scenario, rng);
  const subject = scenario.subject(rng);
  const yAt = (x: number): number => startY + slope * x;

  const line: GraphsLine = {
    points: [
      { x: 0, y: startY },
      { x: xMax, y: yMax },
    ],
  };

  if (direction === 'inverse') {
    const x = randomInt(rng, 1, xMax);
    const y = yAt(x);
    return {
      kind: 'single',
      xLabel: scenario.xLabel,
      yLabel: scenario.yLabel,
      xMax,
      yMax,
      yStep: scenario.yStep,
      lines: [line],
      questionText: scenario.inverseQuestion(subject, y),
      answer: scenario.formatX(x),
      highlightPoints: [{ lineIndex: 0, x, y }],
    };
  }

  if (direction === 'rate') {
    const x = randomInt(rng, 1, xMax);
    const y = yAt(x);
    return {
      kind: 'single',
      xLabel: scenario.xLabel,
      yLabel: scenario.yLabel,
      xMax,
      yMax,
      yStep: scenario.yStep,
      lines: [line],
      questionText: scenario.rateQuestion(subject),
      answer: scenario.formatRate(slope),
      highlightPoints: [
        { lineIndex: 0, x: 0, y: startY },
        { lineIndex: 0, x, y },
      ],
    };
  }

  // direction === 'forward'
  const x = randomInt(rng, 1, xMax);
  const y = yAt(x);
  return {
    kind: 'single',
    xLabel: scenario.xLabel,
    yLabel: scenario.yLabel,
    xMax,
    yMax,
    yStep: scenario.yStep,
    lines: [line],
    questionText: scenario.forwardQuestion(subject, x),
    answer: scenario.formatY(y),
    highlightPoints: [{ lineIndex: 0, x, y }],
  };
}

/**
 * En enda linje med ett plant mittparti: upp till (t1, y1), platt till
 * (t2, y1), sedan upp igen till (xMax, yFinal) — samma lutning före och
 * efter pausen. Frågan är hur länge (t2 − t1) det platta partiet varar.
 */
function buildPauseProblem(rng: Rng): GraphsProblem {
  const scenario = pick(rng, PAUSE_SCENARIOS);
  // xMaxOptions innehåller bara värden ≥4 för de scenarier som används här,
  // vilket garanterar plats för minst 1 enhet uppåt, 1 enhet paus och 1
  // enhet uppåt igen (t1 ≥ 1, t2 ≤ xMax − 1).
  const xMax = pick(rng, scenario.xMaxOptions);
  const slopeUnits = pick(rng, scenario.slopeUnitsFor(xMax));
  const startYUnits = pick(rng, scenario.startYUnitsOptions);
  const startY = startYUnits * scenario.yStep;
  const slope = slopeUnits * scenario.yStep;
  const subject = scenario.subject(rng);

  const t1 = randomInt(rng, 1, xMax - 2);
  const t2 = randomInt(rng, t1 + 1, xMax - 1);

  const y1 = startY + slope * t1;
  const yFinal = y1 + slope * (xMax - t2);
  const yMax = Math.max(y1, yFinal);

  const line: GraphsLine = {
    points: [
      { x: 0, y: startY },
      { x: t1, y: y1 },
      { x: t2, y: y1 },
      { x: xMax, y: yFinal },
    ],
  };

  return {
    kind: 'pause',
    xLabel: scenario.xLabel,
    yLabel: scenario.yLabel,
    xMax,
    yMax,
    yStep: scenario.yStep,
    lines: [line],
    questionText: scenario.pauseQuestion!(subject),
    answer: scenario.formatDuration!(t2 - t1),
    highlightPoints: [
      { lineIndex: 0, x: t1, y: y1 },
      { lineIndex: 0, x: t2, y: y1 },
    ],
  };
}

function buildCompareProblem(rng: Rng): GraphsProblem {
  const scenario = pick(rng, COMPARE_SCENARIOS);
  const xMax = pick(rng, scenario.xMaxOptions);
  const subjects = scenario.subjects(rng);

  function buildLineValues(): { startY: number; slope: number } {
    const slopeUnits = pick(rng, scenario.slopeUnitsFor(xMax));
    const startYUnits = pick(rng, scenario.startYUnitsOptions);
    return { startY: startYUnits * scenario.yStep, slope: slopeUnits * scenario.yStep };
  }

  const lineA = buildLineValues();
  let lineB = buildLineValues();
  let attempt = 0;
  // De två linjerna ska gå att skilja åt — om de råkar bli identiska slumpas
  // den andra om.
  while (lineA.slope === lineB.slope && lineA.startY === lineB.startY && attempt < MAX_ATTEMPTS) {
    lineB = buildLineValues();
    attempt++;
  }

  const yAtA = (x: number): number => lineA.startY + lineA.slope * x;
  const yAtB = (x: number): number => lineB.startY + lineB.slope * x;

  let x = randomInt(rng, 1, xMax);
  attempt = 0;
  // Frågan kräver ett entydigt svar — om linjerna råkar korsa varandra exakt
  // vid det slumpade x-värdet dras ett nytt.
  while (yAtA(x) === yAtB(x) && attempt < MAX_ATTEMPTS) {
    x = randomInt(rng, 1, xMax);
    attempt++;
  }

  const yA = yAtA(x);
  const yB = yAtB(x);
  const yMax = Math.max(yAtA(xMax), yAtB(xMax));
  const winnerIsA = scenario.higherIsBetter ? yA > yB : yA < yB;

  return {
    kind: 'compare',
    xLabel: scenario.xLabel,
    yLabel: scenario.yLabel,
    xMax,
    yMax,
    yStep: scenario.yStep,
    lines: [
      {
        label: subjects[0],
        points: [
          { x: 0, y: lineA.startY },
          { x: xMax, y: yAtA(xMax) },
        ],
      },
      {
        label: subjects[1],
        points: [
          { x: 0, y: lineB.startY },
          { x: xMax, y: yAtB(xMax) },
        ],
      },
    ],
    questionText: scenario.question(x),
    answer: winnerIsA ? subjects[0] : subjects[1],
    highlightPoints: [
      { lineIndex: 0, x, y: yA },
      { lineIndex: 1, x, y: yB },
    ],
  };
}

/**
 * Grov uppskattning av hur många unika uppgifter inställningarna rymmer, för
 * varningen i validateGraphsConfig — samma roll som coordinatePoolSize.
 * Scenarierna slumpas i princip fritt inom sina intervall, så poolen räknas
 * konservativt utifrån hur många (scenario × xMax × lutning × x-värde)
 * -kombinationer som finns för den minsta inblandade gruppen.
 */
export function graphsPoolSize(config: GraphsGeneratorConfig): number {
  const kinds = config.kinds.length > 0 ? config.kinds : ['single'];
  let total = 0;
  if (kinds.includes('single')) {
    total += SINGLE_SCENARIOS.length * 4 * 2 * 8;
  }
  if (kinds.includes('pause')) {
    total += PAUSE_SCENARIOS.length * 4 * 2 * 8;
  }
  if (kinds.includes('compare')) {
    total += COMPARE_SCENARIOS.length * 4 * 2 * 8;
  }
  return Math.max(1, total);
}
