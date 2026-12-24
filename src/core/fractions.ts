import type {
  FractionDirection,
  FractionGeneratorConfig,
  FractionOpLevel,
  FractionProblem,
  FractionShape,
} from '../types';
import { mulberry32, orderedSelection, pick, pickChoice, randomInt, type Rng } from './rng';

/** Tak på omdragningsförsök innan generatorn ger upp och accepterar kandidaten den har. */
const MAX_ATTEMPTS = 500;

/**
 * De nämnare eleven kan kryssa i, se ui/form.ts. Begränsad till ett
 * pedagogiskt vanligt urval (inte alla tal 2–12) — udda nämnare som 7, 9, 11
 * är svåra att både rita snyggt och räkna ut i huvudet för yngre elever.
 */
export const FRACTION_DENOMINATORS: readonly number[] = [2, 3, 4, 5, 6, 8, 10, 12];

/** Hur många unika (form, täljare, nämnare)-kombinationer de ikryssade
 * nämnarna och formerna rymmer. Uppgiftstypen påverkar inte poolstorleken
 * (den är bara en rendering av samma tal) — UTOM 'ofNumber'/'percentOfNumber'
 * och 'addSub', vars slumpade extra tal (wholeNumber respektive det andra
 * bråket) ger en betydligt större (här inte medräknad) pool; det gör
 * uppskattningen konservativ för dem i stället för felaktig. */
export function fractionPoolSize(
  denominators: readonly number[],
  shapes: readonly FractionShape[],
): number {
  const shapeCount = orderedSelection(shapes, FRACTION_SHAPES).length;
  const properFractionsPerDenominator = denominators.reduce((sum, d) => sum + (d - 1), 0);
  return shapeCount * properFractionsPerDenominator;
}

/** Hur stor multipel av nämnaren 'ofNumber'-uppgifternas tal slumpas som
 * (2–40, se buildFractionCandidate) — ett jämnt heltalssvar kräver bara att
 * talet är en multipel av nämnaren, multipeln styr hur stort talet blir. */
const OF_NUMBER_MULTIPLIER_MIN = 2;
const OF_NUMBER_MULTIPLIER_MAX = 40;

/** De procentandelar 'percentOfNumber'-uppgifter kan få — ett urval vanliga,
 * "rimliga" procenttal för åk 5–6 (inte alla 1–99: t.ex. 33 % eller 67 %
 * ger inget jämnt heltalssvar för rimligt små tal, se percentOfNumberUnit). */
export const PERCENT_OF_NUMBER_VALUES: readonly number[] = [
  5, 10, 15, 20, 25, 30, 40, 50, 60, 70, 75, 80, 90,
];

/** Hur stor multipel av percentOfNumberUnit(percent) 'percentOfNumber'-
 * uppgifternas tal slumpas som — samma princip som OF_NUMBER_MULTIPLIER_*. */
const PERCENT_OF_NUMBER_MULTIPLIER_MIN = 2;
const PERCENT_OF_NUMBER_MULTIPLIER_MAX = 20;

function gcd(a: number, b: number): number {
  return b === 0 ? a : gcd(b, a % b);
}

function lcm(a: number, b: number): number {
  return (a / gcd(a, b)) * b;
}

/** Förkortar ett bråk till lägsta termer, t.ex. 70/210 → 1/3 — 0 ges alltid
 * nämnaren 1 (0/210 är annars odefinierat för gcd). */
function reduceFraction(
  numerator: number,
  denominator: number,
): { numerator: number; denominator: number } {
  if (numerator === 0) return { numerator: 0, denominator: 1 };
  const divisor = gcd(numerator, denominator);
  return { numerator: numerator / divisor, denominator: denominator / divisor };
}

/** Minsta tal som ger ett jämnt heltalssvar för en given procentandel (talet
 * måste vara en multipel av 100/gcd(percent, 100) för att percent/100*tal
 * ska bli ett heltal). */
function percentOfNumberUnit(percent: number): number {
  return 100 / gcd(percent, 100);
}

export function generateFractionProblems(config: FractionGeneratorConfig): FractionProblem[] {
  if (config.count <= 0 || config.denominators.length === 0) {
    return [];
  }

  const rng = mulberry32(config.seed);
  const seen = config.avoidDuplicates ? new Set<string>() : undefined;

  const shapes = orderedSelection(config.shapes, FRACTION_SHAPES);
  const directions = orderedSelection(config.directions, FRACTION_DIRECTIONS);
  const problems: FractionProblem[] = [];
  for (let i = 0; i < config.count; i++) {
    let shape = pickChoice(rng, shapes);
    let denominator = pick(rng, config.denominators);
    let numerator = randomInt(rng, 1, denominator - 1);

    if (seen) {
      let attempt = 0;
      // Samma "fyll på med upprepningar i stället för att hänga"-princip som
      // core/clock.ts och core/generate.ts.
      while (seen.has(fractionKey(shape, numerator, denominator)) && attempt < MAX_ATTEMPTS) {
        shape = pickChoice(rng, shapes);
        denominator = pick(rng, config.denominators);
        numerator = randomInt(rng, 1, denominator - 1);
        attempt++;
      }
      seen.add(fractionKey(shape, numerator, denominator));
    }

    const direction = pickChoice(rng, directions);
    // 'ofNumber' slumpar dessutom ett tal att räkna bråkdelen av, och
    // 'percentOfNumber' en procentandel plus ett tal att räkna den av, och
    // 'addSub' ett helt andra bråk plus räknesätt — nya rng-konsumtioner som
    // bara sker när respektive direction faktiskt är ikryssad, så gamla
    // länkar (som aldrig innehåller dem) återskapas identiskt.
    const percent =
      direction === 'percentOfNumber' ? pick(rng, PERCENT_OF_NUMBER_VALUES) : undefined;
    const wholeNumber =
      direction === 'ofNumber'
        ? denominator * randomInt(rng, OF_NUMBER_MULTIPLIER_MIN, OF_NUMBER_MULTIPLIER_MAX)
        : direction === 'percentOfNumber'
          ? percentOfNumberUnit(percent!) *
            randomInt(rng, PERCENT_OF_NUMBER_MULTIPLIER_MIN, PERCENT_OF_NUMBER_MULTIPLIER_MAX)
          : undefined;

    // 'addSub' bygger sitt EGNA bråkpar (se buildAddSubFraction) och skriver
    // över numerator/denominator i stället för att återanvända dem obesett —
    // den generiska dragningen ovan (äkta bråk 1..denominator−1) passar inte
    // andra bråket, som (för medel/svår) kan vara oäkta, t.ex. 6/4.
    let problemNumerator = numerator;
    let problemDenominator = denominator;
    let secondNumerator: number | undefined;
    let secondDenominator: number | undefined;
    let operator: 'add' | 'sub' | undefined;
    if (direction === 'addSub') {
      const addSub = buildAddSubFraction(rng, config.denominators, config.additionLevel);
      problemNumerator = addSub.numerator;
      problemDenominator = addSub.denominator;
      secondNumerator = addSub.secondNumerator;
      secondDenominator = addSub.secondDenominator;
      operator = addSub.operator;
    }

    problems.push({
      numerator: problemNumerator,
      denominator: problemDenominator,
      shape,
      direction,
      wholeNumber,
      percent,
      secondNumerator,
      secondDenominator,
      operator,
    });
  }

  return problems;
}

function fractionKey(shape: FractionShape, numerator: number, denominator: number): string {
  return `${shape}:${numerator}/${denominator}`;
}

export const FRACTION_SHAPES: readonly FractionShape[] = ['circle', 'bar'];

/** Ordningen spelar roll: gamla länkars "Blandat" motsvarar ett fast urval i
 * just den här ordningen, se decodeFractionDirections i state/urlState.ts. */
export const FRACTION_DIRECTIONS: readonly FractionDirection[] = [
  'identify',
  'shade',
  'identifyPercent',
  'toPercent',
  'ofNumber',
  'percentOfNumber',
  'addSub',
];

/** Hur stort det andra bråket (secondNumerator/secondDenominator) högst får
 * vara relativt sin nämnare för 'medium'/'hard' — tillåter oäkta bråk som
 * 6/4 (se uppgiftsexemplet i FractionDirection), men håller det inom en
 * rimlig storlek (högst 1,5 × nämnaren). */
const ADD_SUB_SECOND_NUMERATOR_MAX_FACTOR = 1.5;

/**
 * Bygger ett bråkpar (+ räknesätt) för direction 'addSub', se
 * FractionOpLevel. 'easy' delar den generiska dragningens numerator/
 * denominator (ett äkta bråk) och lägger bara till ett andra, äkta bråk med
 * SAMMA nämnare så att summan aldrig blir större än 1. 'medium'/'hard'
 * slumpar om BÅDA bråken helt (den generiska dragningen passar inte — andra
 * bråket kan bli oäkta), med nämnare som antingen hänger ihop ('medium') eller
 * är helt fristående ('hard'). Subtraktion byter plats på de två bråken vid
 * behov (samma princip som createProblem i core/equations.ts) så att svaret
 * aldrig blir negativt.
 */
function buildAddSubFraction(
  rng: Rng,
  denominators: readonly number[],
  level: FractionOpLevel,
): {
  numerator: number;
  denominator: number;
  secondNumerator: number;
  secondDenominator: number;
  operator: 'add' | 'sub';
} {
  const denominator = pick(rng, denominators);
  const numerator = randomInt(rng, 1, denominator - 1);

  if (level === 'easy') {
    const secondNumerator = randomInt(rng, 1, denominator - numerator);
    return {
      numerator,
      denominator,
      secondNumerator,
      secondDenominator: denominator,
      operator: 'add',
    };
  }

  // 'medium': nämnare som hänger ihop (samma, eller den ena en multipel av
  // den andra) — gemensam nämnare blir då bara en multiplikation, inte en
  // riktig minsta-gemensam-nämnare-uträkning. 'hard': helt fristående.
  const candidates =
    level === 'medium'
      ? denominators.filter(
          (d) => d === denominator || d % denominator === 0 || denominator % d === 0,
        )
      : denominators;
  const secondDenominator = pick(rng, candidates);
  const secondNumerator = randomInt(
    rng,
    1,
    Math.max(1, Math.floor(secondDenominator * ADD_SUB_SECOND_NUMERATOR_MAX_FACTOR)),
  );
  const operator = pick(rng, ['add', 'sub'] as const);
  if (operator === 'add') {
    return { numerator, denominator, secondNumerator, secondDenominator, operator };
  }

  // Jämför bråken via korsmultiplikation och byt plats vid behov — svaret
  // får aldrig bli negativt.
  const firstValue = numerator * secondDenominator;
  const secondValue = secondNumerator * denominator;
  if (firstValue >= secondValue) {
    return { numerator, denominator, secondNumerator, secondDenominator, operator };
  }
  return {
    numerator: secondNumerator,
    denominator: secondDenominator,
    secondNumerator: numerator,
    secondDenominator: denominator,
    operator,
  };
}

/** Räknar fram svaret på en 'addSub'-uppgift: en ev. heltalsdel (`whole`,
 * 0 om svaret är ett äkta bråk) plus den återstående, förkortade bråkdelen
 * (`numerator`/`denominator`, 0/1 om svaret är ett rent heltal). Räknas fram
 * vid behov i stället för att sparas på FractionProblem, samma princip som
 * drawFractionOfNumberProblem räknar ut 'ofNumber's svar i pdf/render.ts. */
export function fractionAddSubAnswer(problem: FractionProblem): {
  whole: number;
  numerator: number;
  denominator: number;
} {
  const secondNumerator = problem.secondNumerator!;
  const secondDenominator = problem.secondDenominator!;
  const commonDenominator = lcm(problem.denominator, secondDenominator);
  const a = problem.numerator * (commonDenominator / problem.denominator);
  const b = secondNumerator * (commonDenominator / secondDenominator);
  const total = problem.operator === 'sub' ? a - b : a + b;

  const whole = Math.floor(total / commonDenominator);
  const remainder = total - whole * commonDenominator;
  const reduced = reduceFraction(remainder, commonDenominator);
  return { whole, numerator: reduced.numerator, denominator: reduced.denominator };
}
