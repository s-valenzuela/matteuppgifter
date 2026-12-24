import type { DecimalGeneratorConfig, DecimalOperation, DecimalProblem, Range } from '../types';
import { mulberry32, pick, randomInt, type Rng } from './rng';

/** Tak på omdragningsförsök innan generatorn ger upp och accepterar kandidaten den har. */
const MAX_ATTEMPTS = 500;

const ALL_DECIMAL_OPERATIONS: readonly DecimalOperation[] = ['mul', 'div'];

/**
 * En valbar decimalfaktor — alltid den ena operanden i en decimaltalsuppgift
 * (aldrig svaret, se createProblem), hämtad ur en fast lista i stället för
 * fritt slumpad, så att svaret alltid blir ett rent, läsbart decimaltal.
 * `scaled`/`decimals` lagrar faktorn exakt som ett heltal (25 med decimals=2
 * för 0,25) — all räkning sker i heltalsutrymme (se multiplyByFactor) för
 * att undvika flyttalsavrundningsfel, t.ex. blir annars 7 × 0,1 lätt
 * 0.7000000000000001 i JS i stället för 0,7.
 */
export interface DecimalFactor {
  value: number;
  scaled: number;
  decimals: number;
  /** Vilken kryssrutegrupp faktorn hör till i formuläret, se ui/form.ts:
   * "tenths" = tiondelar/hundradelar (flytta decimalkommat), "fraction" =
   * bråkbekanta decimaltal (halva, fjärdedel, tre fjärdedelar, femtedel). */
  group: 'tenths' | 'fraction';
}

export const DECIMAL_FACTORS: readonly DecimalFactor[] = [
  { value: 0.1, scaled: 1, decimals: 1, group: 'tenths' },
  { value: 0.01, scaled: 1, decimals: 2, group: 'tenths' },
  { value: 0.2, scaled: 2, decimals: 1, group: 'fraction' },
  { value: 0.25, scaled: 25, decimals: 2, group: 'fraction' },
  { value: 0.5, scaled: 5, decimals: 1, group: 'fraction' },
  { value: 0.75, scaled: 75, decimals: 2, group: 'fraction' },
];

/**
 * whole × faktor, uträknat exakt. Multiplicerar två HELTAL (whole och
 * faktorns skalade värde) och delar sedan EN gång med en tiopotens — IEEE
 * 754-division av två exakta heltal rundar korrekt till närmaste
 * flyttalsvärde, samma värde som talets vanliga decimallitteral skulle ge
 * (7/10 === 0.7 i JS). Att i stället multiplicera direkt med faktorns
 * FLYTTALSVÄRDE (whole * 0.1) ger inte samma garanti, eftersom 0.1 självt
 * redan är en flyttalsapproximation INNAN multiplikationen — klassikern
 * 7 * 0.1 === 0.7000000000000001.
 */
function multiplyByFactor(whole: number, factor: DecimalFactor): number {
  return (whole * factor.scaled) / 10 ** factor.decimals;
}

export function generateDecimalProblems(config: DecimalGeneratorConfig): DecimalProblem[] {
  const enabledOps = ALL_DECIMAL_OPERATIONS.filter((op) => config.operations[op]);
  const factors = DECIMAL_FACTORS.filter((f) => config.factors.includes(f.value));
  if (enabledOps.length === 0 || factors.length === 0 || config.count <= 0) {
    return [];
  }

  const range = normalizeWholeRange(config.wholeRange);
  const rng = mulberry32(config.seed);
  const seen = config.avoidDuplicates ? new Set<string>() : undefined;

  const problems: DecimalProblem[] = [];
  for (let i = 0; i < config.count; i++) {
    let problem = createProblem(enabledOps, factors, range, rng, config.allowDecimalAnswers);

    if (seen) {
      let attempt = 0;
      // Samma "fyll på med upprepningar i stället för att hänga"-princip som
      // core/geometry.ts och core/patterns.ts.
      while (seen.has(decimalKey(problem)) && attempt < MAX_ATTEMPTS) {
        problem = createProblem(enabledOps, factors, range, rng, config.allowDecimalAnswers);
        attempt++;
      }
      seen.add(decimalKey(problem));
    }

    problems.push(problem);
  }

  return problems;
}

/**
 * Multiplikation: a = ett slumpat heltal, b = den ikryssade decimalfaktorn,
 * svaret = a × b — samma roll som mul.tables redan har för
 * heltalsmultiplikation (core/generate.ts), fast med decimaltal i stället
 * för en lista heltal.
 *
 * Division: konstrueras OMVÄNT så att svaret ALLTID blir ett rent heltal —
 * b (divisorn) är decimalfaktorn, svaret är ett slumpat heltal, och a
 * (täljaren) räknas fram som svaret × faktorn. a kan då själv bli ett
 * decimaltal (t.ex. "1,75 ÷ 0,25 = 7") — det är inget problem, det är bara
 * svaret som aldrig får bli den "överraskande" decimalen, se DecimalProblem.
 */
function createProblem(
  enabledOps: readonly DecimalOperation[],
  factors: readonly DecimalFactor[],
  range: Range,
  rng: Rng,
  allowDecimalAnswers: boolean,
): DecimalProblem {
  const op = pick(rng, enabledOps);
  const factor = pick(rng, factors);

  if (op === 'div') {
    // Divisionens svar (whole) är redan alltid ett heltal, oavsett
    // allowDecimalAnswers — se docs på DecimalGeneratorConfig.
    const whole = randomInt(rng, range.min, range.max);
    const a = multiplyByFactor(whole, factor);
    return { op, a, b: factor.value, answer: whole };
  }

  const whole = allowDecimalAnswers
    ? randomInt(rng, range.min, range.max)
    : randomIntegerMultipleOf(rng, range, factor);
  const answer = multiplyByFactor(whole, factor);
  return { op, a: whole, b: factor.value, answer };
}

/**
 * Minsta positiva heltal M så att M × faktor alltid blir ett rent heltal
 * (t.ex. M=4 för faktorn 0,25, eftersom 0,25 = 1/4 och 4/4 = 1). Beräknas
 * som 10^decimals delat med den gemensamma nämnaren mellan faktorns skalade
 * värde och 10^decimals.
 */
function integerMultipleOf(factor: DecimalFactor): number {
  const denom = 10 ** factor.decimals;
  return denom / gcd(factor.scaled, denom);
}

function gcd(a: number, b: number): number {
  return b === 0 ? a : gcd(b, a % b);
}

/**
 * Slumpar multiplikationens hela tal begränsat till multiplar av
 * integerMultipleOf(factor), så att whole × factor garanterat blir ett rent
 * heltal (används när allowDecimalAnswers är av). Ryms ingen sådan multipel
 * i range (intervallet kortare än steget) används steget självt ändå, samma
 * "gör så gott det går"-princip som normalizeWholeRange.
 */
function randomIntegerMultipleOf(rng: Rng, range: Range, factor: DecimalFactor): number {
  const step = integerMultipleOf(factor);
  const minSteps = Math.ceil(range.min / step);
  const maxSteps = Math.floor(range.max / step);
  if (minSteps > maxSteps) {
    return step;
  }
  return randomInt(rng, minSteps, maxSteps) * step;
}

function decimalKey(problem: DecimalProblem): string {
  return `${problem.op}:${problem.a}:${problem.b}`;
}

/** Talområdet för det hela talet måste vara positiva heltal (minst 1) —
 * samma princip som normalizeSideRange i core/geometry.ts: 0 ger bara
 * meningslösa/triviala uppgifter ("0 × 0,25 = 0"). */
function normalizeWholeRange(range: Range): Range {
  const min = Math.max(1, Math.floor(Math.min(range.min, range.max)));
  const max = Math.max(min, Math.floor(Math.max(range.min, range.max)));
  return { min, max };
}

/**
 * Grov uppskattning av hur många unika uppgifter de valda inställningarna
 * rymmer, för varningen i validateDecimalConfig — samma roll som
 * geometryPoolSize/measurementPoolSize.
 */
export function decimalPoolSize(config: DecimalGeneratorConfig): number {
  const { min, max } = normalizeWholeRange(config.wholeRange);
  const size = Math.max(max - min + 1, 1);
  const enabledOpsCount = ALL_DECIMAL_OPERATIONS.filter((op) => config.operations[op]).length;
  const factorCount = DECIMAL_FACTORS.filter((f) => config.factors.includes(f.value)).length;
  return Math.max(1, enabledOpsCount) * Math.max(1, factorCount) * size;
}
