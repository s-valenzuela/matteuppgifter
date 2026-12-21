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
    // 'ofNumber' slumpar dessutom ett tal att räkna bråkdelen av — en ny
    // rng-konsumtion som bara sker när 'ofNumber' faktiskt är ikryssad, så
    // gamla länkar (som aldrig innehåller 'ofNumber') återskapas identiskt.
    const wholeNumber =
      direction === 'ofNumber'
        ? denominator * randomInt(rng, OF_NUMBER_MULTIPLIER_MIN, OF_NUMBER_MULTIPLIER_MAX)
        : undefined;

    problems.push({ numerator, denominator, shape, direction, wholeNumber });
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
];
