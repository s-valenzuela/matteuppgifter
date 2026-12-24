import type {
  FractionDirection,
  FractionGeneratorConfig,
  FractionProblem,
  FractionShape,
} from '../types';
import { mulberry32, orderedSelection, pick, pickChoice, randomInt } from './rng';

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
 * (den är bara en rendering av samma tal) — UTOM 'ofNumber', vars slumpade
 * wholeNumber ger en betydligt större (här inte medräknad) pool; det gör
 * uppskattningen konservativ för 'ofNumber' i stället för felaktig. */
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
    // 'percentOfNumber' en procentandel plus ett tal att räkna den av — nya
    // rng-konsumtioner som bara sker när respektive direction faktiskt är
    // ikryssad, så gamla länkar (som aldrig innehåller dem) återskapas
    // identiskt.
    const percent =
      direction === 'percentOfNumber' ? pick(rng, PERCENT_OF_NUMBER_VALUES) : undefined;
    const wholeNumber =
      direction === 'ofNumber'
        ? denominator * randomInt(rng, OF_NUMBER_MULTIPLIER_MIN, OF_NUMBER_MULTIPLIER_MAX)
        : direction === 'percentOfNumber'
          ? percentOfNumberUnit(percent!) *
            randomInt(rng, PERCENT_OF_NUMBER_MULTIPLIER_MIN, PERCENT_OF_NUMBER_MULTIPLIER_MAX)
          : undefined;

    problems.push({ numerator, denominator, shape, direction, wholeNumber, percent });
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
];
