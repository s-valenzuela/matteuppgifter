import type {
  NumberLineFigure,
  NumberLineGeneratorConfig,
  NumberLineProblem,
  Range,
} from '../types';
import { mulberry32, pick, randomInt, type Rng } from './rng';

/** Tak på omdragningsförsök innan generatorn ger upp och accepterar kandidaten den har. */
const MAX_ATTEMPTS = 500;

/** Hundrutan täcker alltid talen 1–100, oavsett vad som är satt för
 * tallinjens lineMax — bara figure 'line' bryr sig om lineMax. */
export const CHART_MAX = 100;

/** Tillåtna längder för själva tallinjen (figure 'line'), se
 * NumberLineGeneratorConfig.lineMax. 10 är medvetet uteslutet — en tallinje
 * 0–10 kan aldrig rymma en äkta tiotalsövergång (se createCandidate). */
export const LINE_MAX_OPTIONS = [20, 30];

export function generateNumberLineProblems(config: NumberLineGeneratorConfig): NumberLineProblem[] {
  const figures: NumberLineFigure[] = config.figures.length > 0 ? config.figures : ['line'];
  const ops = enabledOperations(config.operations);
  if (config.count <= 0 || ops.length === 0) {
    return [];
  }

  const lineMax = normalizeLineMax(config.lineMax);
  const operandRange = normalizeRange(config.operandRange);
  const allowNegative = config.allowNegative ?? false;
  const rng = mulberry32(config.seed);
  const seen = config.avoidDuplicates ? new Set<string>() : undefined;

  const problems: NumberLineProblem[] = [];
  for (let i = 0; i < config.count; i++) {
    let problem = createProblem(figures, ops, operandRange, lineMax, allowNegative, rng);

    if (seen) {
      let attempt = 0;
      // Samma "fyll på med upprepningar i stället för att hänga"-princip som
      // core/patterns.ts och core/geometry.ts.
      while (seen.has(problemKey(problem)) && attempt < MAX_ATTEMPTS) {
        problem = createProblem(figures, ops, operandRange, lineMax, allowNegative, rng);
        attempt++;
      }
      seen.add(problemKey(problem));
    }

    problems.push(problem);
  }

  return problems;
}

function enabledOperations(
  operations: NumberLineGeneratorConfig['operations'],
): Array<'add' | 'sub'> {
  const ops: Array<'add' | 'sub'> = [];
  if (operations.add) ops.push('add');
  if (operations.sub) ops.push('sub');
  return ops;
}

/**
 * Drar en kandidat och kastar om (upp till MAX_ATTEMPTS gånger) tills den
 * faktiskt kräver tiotalsövergång — hela poängen med bladet, till skillnad
 * från avoidTenCrossing i core/generate.ts som gör tvärtom. Samma
 * omdragningsprincip som generateCandidate där.
 */
function createProblem(
  figures: NumberLineFigure[],
  ops: Array<'add' | 'sub'>,
  operandRange: Range,
  lineMax: number,
  allowNegative: boolean,
  rng: Rng,
): NumberLineProblem {
  let candidate = createCandidate(figures, ops, operandRange, lineMax, allowNegative, rng);
  for (
    let attempt = 0;
    attempt < MAX_ATTEMPTS && !crossesTen(candidate.op, candidate.a, candidate.b);
    attempt++
  ) {
    candidate = createCandidate(figures, ops, operandRange, lineMax, allowNegative, rng);
  }
  return candidate;
}

function createCandidate(
  figures: NumberLineFigure[],
  ops: Array<'add' | 'sub'>,
  operandRange: Range,
  lineMax: number,
  allowNegative: boolean,
  rng: Rng,
): NumberLineProblem {
  const figure = pick(rng, figures);
  const op = pick(rng, ops);
  const maxValue = figure === 'chart' ? CHART_MAX : lineMax;
  // Negativa tal är bara meningsfulla på en tallinje som faktiskt ritas
  // under noll — hundrutan (1–100) kan aldrig visa dem.
  const useNegative = allowNegative && figure === 'line';
  const lineMin = useNegative ? -lineMax : 0;

  const min = Math.max(1, operandRange.min);
  const max = Math.max(min, Math.min(operandRange.max, maxValue - 1));

  if (op === 'add') {
    const a = randomInt(rng, min, max);
    const b = randomInt(rng, 1, Math.max(1, maxValue - a));
    return {
      figure,
      op,
      a,
      b,
      answer: a + b,
      lineMax: figure === 'line' ? maxValue : undefined,
      lineMin: figure === 'line' ? lineMin : undefined,
    };
  }

  // Subtraktion med tiotalsövergång kräver en tvåsiffrig minuend (minst en
  // tia att låna från — se crossesTen). operandRange:s övre gräns är satt
  // med adderingens ensiffriga starttal i åtanke (standard 1–9) och skulle
  // annars göra ALLA subtraktionsuppgifter olösliga, så den vidgas här till
  // figurens fulla talområde när den inte redan räcker till en tvåsiffrig
  // minuend.
  const subMax = Math.max(max, maxValue - 1);
  const subMin = Math.min(Math.max(min, 10), subMax);
  const a = randomInt(rng, subMin, subMax);
  // Normalt får b aldrig bli större än a (svaret ska stanna på/över noll).
  // Med allowNegative får b sträcka sig hela vägen till linjens bortre ände
  // — svaret kan då landa under noll, så länge det ryms inom -lineMax.
  const bUpper = useNegative ? Math.min(maxValue - 1, a - lineMin) : Math.max(1, a);
  const b = randomInt(rng, 1, Math.max(1, bUpper));
  return {
    figure,
    op,
    a,
    b,
    answer: a - b,
    lineMax: figure === 'line' ? maxValue : undefined,
    lineMin: figure === 'line' ? lineMin : undefined,
  };
}

/**
 * Avgör om a op b kräver tiotalsövergång (växling) — samma definition som
 * crossesTens i core/generate.ts, men omdöpt och hållen separat här för att
 * undvika ett beroende mellan de två generatorerna för en så liten funktion.
 */
function crossesTen(op: 'add' | 'sub', a: number, b: number): boolean {
  const onesA = ((a % 10) + 10) % 10;
  const onesB = ((b % 10) + 10) % 10;
  return op === 'add' ? onesA + onesB >= 10 : onesA < onesB;
}

function problemKey(problem: NumberLineProblem): string {
  return `${problem.figure}:${problem.op}:${problem.a}:${problem.b}`;
}

function normalizeLineMax(lineMax: number): number {
  return LINE_MAX_OPTIONS.includes(lineMax) ? lineMax : 20;
}

function normalizeRange(range: Range): Range {
  const min = Math.max(0, Math.floor(Math.min(range.min, range.max)));
  const max = Math.max(min, Math.floor(Math.max(range.min, range.max)));
  return { min, max };
}

/**
 * Grov uppskattning av hur många unika uppgifter de valda inställningarna
 * rymmer, för varningen i validateNumberLineConfig — samma roll som
 * patternPoolSize.
 */
export function numberLinePoolSize(config: NumberLineGeneratorConfig): number {
  const lineMax = normalizeLineMax(config.lineMax);
  const operandRange = normalizeRange(config.operandRange);
  const figureCount = Math.max(1, config.figures.length);
  const opsCount = Math.max(1, enabledOperations(config.operations).length);
  const min = Math.max(1, operandRange.min);
  const max = Math.max(min, Math.min(operandRange.max, lineMax - 1));
  const rangeSize = max - min + 1;
  // Grov uppskattning — varje a kan paras med flera olika b, men hur många
  // beror på a:s position, så en konstant faktor räcker för en varning.
  return rangeSize * opsCount * figureCount * 3;
}
