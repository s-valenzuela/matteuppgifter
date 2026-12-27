import { clockPoolSize } from './clock';
import { coordinatePoolSize, GRID_MAX_OPTIONS } from './coordinates';
import { DECIMAL_FACTORS, decimalPoolSize } from './decimals';
import { EQUATION_DIRECTIONS, equationPoolSize } from './equations';
import { orderedSelection } from './rng';
import { fractionPoolSize, FRACTION_DENOMINATORS } from './fractions';
import { geometryPoolSize } from './geometry';
import { graphsPoolSize } from './graphs';
import { MEASUREMENT_QUANTITIES, MEASUREMENT_UNITS, measurementPoolSize } from './measurement';
import { LINE_MAX_OPTIONS, numberLinePoolSize } from './numberline';
import { patternPoolSize } from './patterns';
import { statisticsPoolSize } from './statistics';
import { probabilityPoolSize } from './probability';
import type {
  ClockGeneratorConfig,
  ClockStep,
  CoordinateGeneratorConfig,
  DecimalGeneratorConfig,
  DecimalOperation,
  EquationDirection,
  EquationGeneratorConfig,
  FractionGeneratorConfig,
  GeneratorConfig,
  GeometryGeneratorConfig,
  GraphsGeneratorConfig,
  MeasurementGeneratorConfig,
  MeasurementQuantity,
  NumberLineGeneratorConfig,
  Operation,
  OperationConfig,
  PatternGeneratorConfig,
  ProbabilityGeneratorConfig,
  Range,
  StatisticsGeneratorConfig,
} from '../types';

export interface ValidationResult {
  config: GeneratorConfig;
  warnings: string[];
}

export interface ClockValidationResult {
  config: ClockGeneratorConfig;
  warnings: string[];
}

export interface FractionValidationResult {
  config: FractionGeneratorConfig;
  warnings: string[];
}

export interface GeometryValidationResult {
  config: GeometryGeneratorConfig;
  warnings: string[];
}

export interface PatternValidationResult {
  config: PatternGeneratorConfig;
  warnings: string[];
}

export interface NumberLineValidationResult {
  config: NumberLineGeneratorConfig;
  warnings: string[];
}

export interface CoordinateValidationResult {
  config: CoordinateGeneratorConfig;
  warnings: string[];
}

export interface StatisticsValidationResult {
  config: StatisticsGeneratorConfig;
  warnings: string[];
}

export interface ProbabilityValidationResult {
  config: ProbabilityGeneratorConfig;
  warnings: string[];
}

export interface GraphsValidationResult {
  config: GraphsGeneratorConfig;
  warnings: string[];
}

export interface EquationValidationResult {
  config: EquationGeneratorConfig;
  warnings: string[];
}

export interface MeasurementValidationResult {
  config: MeasurementGeneratorConfig;
  warnings: string[];
}

export interface DecimalValidationResult {
  config: DecimalGeneratorConfig;
  warnings: string[];
}

/**
 * Normaliserar en GeneratorConfig (rätar ut omvända intervall, rundar av till
 * heltal) och samlar varningar om orimliga val, t.ex. fler unika uppgifter
 * begärda än talområdet rymmer. Generatorn i generate.ts är robust även utan
 * denna normalisering — den kan aldrig hänga — så varningarna är rådgivande.
 */
export function validateConfig(input: GeneratorConfig): ValidationResult {
  const warnings: string[] = [];
  const operations = {} as Record<Operation, OperationConfig>;

  for (const op of Object.keys(input.operations) as Operation[]) {
    operations[op] = normalizeOperationConfig(input.operations[op]);
  }

  const enabledOps = (Object.keys(operations) as Operation[]).filter(
    (op) => operations[op].enabled,
  );
  if (enabledOps.length === 0) {
    warnings.push('Inget räknesätt är valt — inga uppgifter kan genereras.');
  }

  const count = normalizeCount(input.count);
  if (count !== input.count) {
    warnings.push('Antalet uppgifter justerades till ett positivt heltal.');
  }

  if (input.avoidDuplicates && enabledOps.length > 0 && count > 0) {
    const sharePerOperation = Math.ceil(count / enabledOps.length);
    for (const op of enabledOps) {
      const poolSize = estimatePoolSize(op, operations[op]);
      if (poolSize < sharePerOperation) {
        warnings.push(
          `Talområdet för ${operationLabel(op)} rymmer bara ca ${poolSize} unika uppgifter, ` +
            `men ${sharePerOperation} efterfrågas — uppgifter kommer att upprepas.`,
        );
      }
    }
  }

  return {
    config: { ...input, operations, count },
    warnings,
  };
}

/**
 * Motsvarigheten till validateConfig för klockblad — samma idé (räta ut,
 * varna), men mycket enklare eftersom det bara finns en "operation" (steget)
 * att kontrollera poolstorlek för, se core/clock.ts.
 */
export function validateClockConfig(input: ClockGeneratorConfig): ClockValidationResult {
  const warnings: string[] = [];
  const count = normalizeCount(input.count);
  if (count !== input.count) {
    warnings.push('Antalet uppgifter justerades till ett positivt heltal.');
  }

  // Ingen ikryssad grupp går inte att generera uppgifter ifrån — faller
  // tillbaka till "Hel timme" i stället för en tom uppgiftslista.
  const steps: ClockStep[] = input.steps.length > 0 ? input.steps : ['hour'];
  if (steps !== input.steps) {
    warnings.push('Minst en tidsgrupp måste vara ikryssad — "Hel timme" valdes automatiskt.');
  }

  if (input.avoidDuplicates && count > 0) {
    const poolSize = clockPoolSize(steps);
    if (poolSize < count) {
      warnings.push(
        `De ikryssade grupperna rymmer bara ${poolSize} unika klockslag, men ${count} efterfrågas — ` +
          'uppgifter kommer att upprepas.',
      );
    }
  }

  return { config: { ...input, steps, count }, warnings };
}

/** Motsvarigheten till validateClockConfig för bråkblad — samma idé, se
 * kommentaren där. Faller tillbaka till hela FRACTION_DENOMINATORS-listan
 * (i stället för en enda som klockans ['hour']) eftersom det ger en rimlig
 * pool direkt utan att behöva gissa vilken enskild nämnare som är "standard". */
export function validateFractionConfig(input: FractionGeneratorConfig): FractionValidationResult {
  const warnings: string[] = [];
  const count = normalizeCount(input.count);
  if (count !== input.count) {
    warnings.push('Antalet uppgifter justerades till ett positivt heltal.');
  }

  const denominators =
    input.denominators.length > 0 ? input.denominators : [...FRACTION_DENOMINATORS];
  if (denominators !== input.denominators) {
    warnings.push(
      'Minst en nämnare måste vara ikryssad — alla vanliga nämnare valdes automatiskt.',
    );
  }

  if (input.avoidDuplicates && count > 0) {
    const poolSize = fractionPoolSize(denominators, input.shapes);
    if (poolSize < count) {
      warnings.push(
        `De ikryssade nämnarna rymmer bara ${poolSize} unika bråk, men ${count} efterfrågas — ` +
          'uppgifter kommer att upprepas.',
      );
    }
  }

  return { config: { ...input, denominators, count }, warnings };
}

/** Motsvarigheten till validateFractionConfig för geometriblad — se
 * kommentaren där. Måtten måste vara positiva heltal: en sida på 0 cm ger en
 * figur utan utsträckning, och negativa mått är inte meningsfulla alls. */
export function validateGeometryConfig(input: GeometryGeneratorConfig): GeometryValidationResult {
  const warnings: string[] = [];
  const count = normalizeCount(input.count);
  if (count !== input.count) {
    warnings.push('Antalet uppgifter justerades till ett positivt heltal.');
  }

  const normalized = normalizeRange(input.sideRange);
  const sideRange: Range = { min: Math.max(1, normalized.min), max: Math.max(1, normalized.max) };
  if (sideRange.min !== input.sideRange.min || sideRange.max !== input.sideRange.max) {
    warnings.push('Måtten justerades till positiva heltal (minst 1 cm).');
  }

  const config: GeometryGeneratorConfig = { ...input, sideRange, count };

  if (input.avoidDuplicates && count > 0) {
    const poolSize = geometryPoolSize(config);
    if (poolSize < count) {
      warnings.push(
        `De valda inställningarna rymmer bara ca ${poolSize} unika uppgifter, men ${count} ` +
          'efterfrågas — uppgifter kommer att upprepas.',
      );
    }
  }

  return { config, warnings };
}

/** Motsvarigheten till validateGeometryConfig för mönsterblad — se
 * kommentaren där. Termerna 0 och 1 är alltid synliga (se
 * core/patterns.ts), så termCount måste rymma minst 2 dolda platser utöver
 * dem och hiddenCount får aldrig överstiga det. */
export function validatePatternConfig(input: PatternGeneratorConfig): PatternValidationResult {
  const warnings: string[] = [];
  const count = normalizeCount(input.count);
  if (count !== input.count) {
    warnings.push('Antalet uppgifter justerades till ett positivt heltal.');
  }

  const startRange = normalizeRange(input.startRange);

  const steps = input.steps.length > 0 ? input.steps : [1];
  if (steps !== input.steps) {
    warnings.push('Minst ett steg måste vara ikryssat — steget 1 valdes automatiskt.');
  }

  const termCount = Math.max(4, Math.floor(input.termCount));
  if (termCount !== input.termCount) {
    warnings.push('Antalet termer justerades till minst 4.');
  }

  const maxHidden = Math.max(1, termCount - 2);
  const hiddenCount = Math.min(Math.max(1, Math.floor(input.hiddenCount)), maxHidden);
  if (hiddenCount !== input.hiddenCount) {
    warnings.push(`Antalet dolda termer justerades till mellan 1 och ${maxHidden}.`);
  }

  const config: PatternGeneratorConfig = {
    ...input,
    startRange,
    steps,
    termCount,
    hiddenCount,
    count,
  };

  if (input.avoidDuplicates && count > 0) {
    const poolSize = patternPoolSize(config);
    if (poolSize < count) {
      warnings.push(
        `De valda inställningarna rymmer bara ca ${poolSize} unika talföljder, men ${count} ` +
          'efterfrågas — uppgifter kommer att upprepas.',
      );
    }
  }

  return { config, warnings };
}

/** Motsvarigheten till validateGeometryConfig för tallinje-/hundrutablad —
 * se kommentaren där. figures/operations faller tillbaka till tallinje
 * respektive addition (samma princip som directions/shapes för bråkblad). */
export function validateNumberLineConfig(
  input: NumberLineGeneratorConfig,
): NumberLineValidationResult {
  const warnings: string[] = [];
  const count = normalizeCount(input.count);
  if (count !== input.count) {
    warnings.push('Antalet uppgifter justerades till ett positivt heltal.');
  }

  let figures = input.figures.length > 0 ? input.figures : ['line' as const];
  if (figures !== input.figures) {
    warnings.push('Minst en figur måste vara ikryssad — tallinje valdes automatiskt.');
  }

  const allowNegative = input.allowNegative ?? false;
  if (allowNegative && figures.includes('chart')) {
    const withoutChart = figures.filter((figure) => figure !== 'chart');
    figures = withoutChart.length > 0 ? withoutChart : ['line'];
    warnings.push(
      'Hundrutan kan inte visa negativa tal — bara tallinjen används när negativa tal är tillåtna.',
    );
  }

  const operations =
    input.operations.add || input.operations.sub ? input.operations : { add: true, sub: false };
  if (operations !== input.operations) {
    warnings.push('Minst ett räknesätt måste vara ikryssat — addition valdes automatiskt.');
  }

  const lineMax = LINE_MAX_OPTIONS.includes(input.lineMax) ? input.lineMax : 20;
  if (lineMax !== input.lineMax) {
    warnings.push('Tallinjens längd justerades till 20 eller 30.');
  }

  const operandRange = normalizeRange(input.operandRange);

  const config: NumberLineGeneratorConfig = {
    ...input,
    figures,
    operations,
    lineMax,
    operandRange,
    count,
  };

  if (input.avoidDuplicates && count > 0) {
    const poolSize = numberLinePoolSize(config);
    if (poolSize < count) {
      warnings.push(
        `De valda inställningarna rymmer bara ca ${poolSize} unika uppgifter, men ${count} ` +
          'efterfrågas — uppgifter kommer att upprepas.',
      );
    }
  }

  return { config, warnings };
}

/** Motsvarigheten till validateGeometryConfig för koordinatsystemblad — se
 * kommentaren där. directions faller tillbaka till "Läs av" (samma princip
 * som figures/operations för tallinje-/hundrutabladet). */
export function validateCoordinateConfig(
  input: CoordinateGeneratorConfig,
): CoordinateValidationResult {
  const warnings: string[] = [];
  const count = normalizeCount(input.count);
  if (count !== input.count) {
    warnings.push('Antalet uppgifter justerades till ett positivt heltal.');
  }

  const directions = input.directions.length > 0 ? input.directions : ['read' as const];
  if (directions !== input.directions) {
    warnings.push('Minst en uppgiftstyp måste vara ikryssad — "Läs av" valdes automatiskt.');
  }

  const gridMax = GRID_MAX_OPTIONS.includes(input.gridMax) ? input.gridMax : 10;
  if (gridMax !== input.gridMax) {
    warnings.push('Rutnätets storlek justerades till 5 eller 10.');
  }

  const config: CoordinateGeneratorConfig = { ...input, directions, gridMax, count };

  if (input.avoidDuplicates && count > 0) {
    const poolSize = coordinatePoolSize(config);
    if (poolSize < count) {
      warnings.push(
        `De valda inställningarna rymmer bara ${poolSize} unika punkter, men ${count} ` +
          'efterfrågas — uppgifter kommer att upprepas.',
      );
    }
  }

  return { config, warnings };
}

/** Motsvarigheten till validateGeometryConfig för statistikblad — se
 * kommentaren där. directions faller tillbaka till "Medelvärde" (samma
 * princip som för koordinatbladet). */
export function validateStatisticsConfig(
  input: StatisticsGeneratorConfig,
): StatisticsValidationResult {
  const warnings: string[] = [];
  const count = normalizeCount(input.count);
  if (count !== input.count) {
    warnings.push('Antalet uppgifter justerades till ett positivt heltal.');
  }

  const directions = input.directions.length > 0 ? input.directions : ['mean' as const];
  if (directions !== input.directions) {
    warnings.push('Minst en uppgiftstyp måste vara ikryssad — "Medelvärde" valdes automatiskt.');
  }

  const normalized = normalizeRange(input.valueRange);
  const valueRange: Range = { min: Math.max(0, normalized.min), max: Math.max(1, normalized.max) };
  if (valueRange.min !== input.valueRange.min || valueRange.max !== input.valueRange.max) {
    warnings.push('Talområdet justerades till positiva heltal.');
  }

  const config: StatisticsGeneratorConfig = { ...input, directions, valueRange, count };

  if (input.avoidDuplicates && count > 0) {
    const poolSize = statisticsPoolSize(config);
    if (poolSize < count) {
      warnings.push(
        `De valda inställningarna rymmer bara ungefär ${poolSize} unika uppgifter, men ${count} ` +
          'efterfrågas — uppgifter kommer att upprepas.',
      );
    }
  }

  return { config, warnings };
}

/** Motsvarigheten till validateGeometryConfig för sannolikhetsblad — se
 * kommentaren där. directions faller tillbaka till "Tärning" (samma
 * princip som för statistikbladet). */
export function validateProbabilityConfig(
  input: ProbabilityGeneratorConfig,
): ProbabilityValidationResult {
  const warnings: string[] = [];
  const count = normalizeCount(input.count);
  if (count !== input.count) {
    warnings.push('Antalet uppgifter justerades till ett positivt heltal.');
  }

  const directions = input.directions.length > 0 ? input.directions : ['dice' as const];
  if (directions !== input.directions) {
    warnings.push('Minst en uppgiftstyp måste vara ikryssad — "Tärning" valdes automatiskt.');
  }

  const normalized = normalizeRange(input.valueRange);
  const valueRange: Range = { min: Math.max(1, normalized.min), max: Math.max(2, normalized.max) };
  if (valueRange.min !== input.valueRange.min || valueRange.max !== input.valueRange.max) {
    warnings.push('Talområdet justerades till positiva heltal (minst 1, högst 2 som lägst).');
  }

  const config: ProbabilityGeneratorConfig = { ...input, directions, valueRange, count };

  if (input.avoidDuplicates && count > 0) {
    const poolSize = probabilityPoolSize(config);
    if (poolSize < count) {
      warnings.push(
        `De valda inställningarna rymmer bara ungefär ${poolSize} unika uppgifter, men ${count} ` +
          'efterfrågas — uppgifter kommer att upprepas.',
      );
    }
  }

  return { config, warnings };
}

/** Motsvarigheten till validateGeometryConfig för grafblad — se
 * kommentaren där. kinds faller tillbaka till "Enkel linje" och directions
 * till "Läs av (given x)", samma princip som för statistik-/
 * sannolikhetsbladet. */
export function validateGraphsConfig(input: GraphsGeneratorConfig): GraphsValidationResult {
  const warnings: string[] = [];
  const count = normalizeCount(input.count);
  if (count !== input.count) {
    warnings.push('Antalet uppgifter justerades till ett positivt heltal.');
  }

  const kinds = input.kinds.length > 0 ? input.kinds : ['single' as const];
  if (kinds !== input.kinds) {
    warnings.push('Minst en grafform måste vara ikryssad — "Enkel linje" valdes automatiskt.');
  }

  const directions = input.directions.length > 0 ? input.directions : ['forward' as const];
  if (directions !== input.directions) {
    warnings.push('Minst en avläsningsriktning måste vara ikryssad — "Läs av" valdes automatiskt.');
  }

  const config: GraphsGeneratorConfig = { ...input, kinds, directions, count };

  if (input.avoidDuplicates && count > 0) {
    const poolSize = graphsPoolSize(config);
    if (poolSize < count) {
      warnings.push(
        `De valda inställningarna rymmer bara ungefär ${poolSize} unika uppgifter, men ${count} ` +
          'efterfrågas — uppgifter kommer att upprepas.',
      );
    }
  }

  return { config, warnings };
}

/** Motsvarigheten till validateGeometryConfig för ekvationsblad — se
 * kommentaren där. operandRange klampas till ≥ 1 (inte ≥ 0) eftersom
 * division alltid behöver en divisor skild från 0, se core/equations.ts. */
export function validateEquationConfig(input: EquationGeneratorConfig): EquationValidationResult {
  const warnings: string[] = [];
  const count = normalizeCount(input.count);
  if (count !== input.count) {
    warnings.push('Antalet uppgifter justerades till ett positivt heltal.');
  }

  const enabledOps = (Object.keys(input.operations) as Operation[]).filter(
    (op) => input.operations[op],
  );
  const operations =
    enabledOps.length > 0 ? input.operations : { add: true, sub: false, mul: false, div: false };
  if (enabledOps.length === 0) {
    warnings.push('Inget räknesätt är valt — addition valdes automatiskt.');
  }

  const normalized = normalizeRange(input.operandRange);
  const operandRange: Range = {
    min: Math.max(1, normalized.min),
    max: Math.max(1, normalized.max),
  };
  if (operandRange.min !== input.operandRange.min || operandRange.max !== input.operandRange.max) {
    warnings.push('Talområdet justerades till positiva heltal (minst 1).');
  }

  // Nivåerna Medel/Svår (se EquationWordDifficulty i types.ts) är
  // tvåstegs- respektive tre-personers-textuppgifter — går inte att visa
  // som en enda rad symboler, så visningsläget tvingas till 'word'.
  const selectedDirections = orderedSelection(input.directions, EQUATION_DIRECTIONS);
  const directions: EquationDirection[] =
    input.wordDifficulty !== 'easy' ? ['word'] : selectedDirections;
  if (input.wordDifficulty !== 'easy' && selectedDirections.includes('symbolic')) {
    warnings.push(
      'Svårighetsgraderna Medel och Svår fungerar bara som textuppgifter — visningsläget byttes automatiskt till Textuppgift.',
    );
  }

  // Ett negativt antal kulor/äpplen/... är obegripligt i en textuppgift —
  // till skillnad från det symboliska läget, där ett negativt mellanled bara
  // är ett tal. Stängs därför av tyst-men-med-varning, samma "rätar ut och
  // varnar"-princip som övriga fält här.
  const hasWord = directions.includes('word');
  const allowNegative = hasWord ? false : input.allowNegative;
  if (hasWord && input.allowNegative) {
    warnings.push(
      'Negativa tal stängdes av för textuppgifter — ett negativt antal går inte att skriva en begriplig textuppgift om.',
    );
  }

  const config: EquationGeneratorConfig = {
    ...input,
    operations,
    operandRange,
    allowNegative,
    directions,
    count,
  };

  if (input.avoidDuplicates && count > 0 && config.wordDifficulty === 'easy') {
    const poolSize = equationPoolSize(config);
    if (poolSize < count) {
      warnings.push(
        `De valda inställningarna rymmer bara ca ${poolSize} unika ekvationer, men ${count} ` +
          'efterfrågas — uppgifter kommer att upprepas.',
      );
    }
  }

  return { config, warnings };
}

/** Motsvarigheten till validateGeometryConfig för enhetsbytesblad — se
 * kommentaren där. valueRange klampas till ≥ 1 (inte ≥ 0) av samma skäl som
 * geometrins sideRange: en given siffra på 0 är inte en meningsfull
 * mätning. */
export function validateMeasurementConfig(
  input: MeasurementGeneratorConfig,
): MeasurementValidationResult {
  const warnings: string[] = [];
  const count = normalizeCount(input.count);
  if (count !== input.count) {
    warnings.push('Antalet uppgifter justerades till ett positivt heltal.');
  }

  const normalized = normalizeRange(input.valueRange);
  const valueRange: Range = { min: Math.max(1, normalized.min), max: Math.max(1, normalized.max) };
  if (valueRange.min !== input.valueRange.min || valueRange.max !== input.valueRange.max) {
    warnings.push('Talområdet justerades till positiva heltal (minst 1).');
  }

  // Varje storhet behöver minst två kvarvarande enheter för att kunna bilda
  // ett enhetspar (se resolveUsableQuantities i core/measurement.ts) — annars
  // faller den storheten tillbaka till alla sina enheter. Varnar bara om det
  // drabbar en storhet som faktiskt är i bruk (någon av de valda) — en oanvänd storhets tomma val påverkar aldrig bladet.
  const relevantQuantities = orderedSelection(input.quantities, MEASUREMENT_QUANTITIES);
  const units = {} as Record<MeasurementQuantity, string[]>;
  for (const quantity of MEASUREMENT_QUANTITIES) {
    const allowed = MEASUREMENT_UNITS[quantity];
    const selected = (input.units[quantity] ?? []).filter((u) => allowed.includes(u));
    if (selected.length >= 2) {
      units[quantity] = selected;
    } else {
      units[quantity] = [...allowed];
      if (relevantQuantities.includes(quantity)) {
        warnings.push(
          `Minst två enheter måste vara ikryssade för ${quantityLabel(quantity)} — alla enheter valdes automatiskt.`,
        );
      }
    }
  }

  const config: MeasurementGeneratorConfig = { ...input, valueRange, units, count };

  if (input.avoidDuplicates && count > 0) {
    const poolSize = measurementPoolSize(config);
    if (poolSize < count) {
      warnings.push(
        `De valda inställningarna rymmer bara ca ${poolSize} unika uppgifter, men ${count} ` +
          'efterfrågas — uppgifter kommer att upprepas.',
      );
    }
  }

  return { config, warnings };
}

function quantityLabel(quantity: MeasurementQuantity): string {
  switch (quantity) {
    case 'length':
      return 'längd';
    case 'mass':
      return 'massa';
    case 'volume':
      return 'volym';
    case 'time':
      return 'tid';
  }
}

/** Motsvarigheten till validateGeometryConfig för decimaltalsblad — se
 * kommentaren där. wholeRange klampas till ≥ 1 av samma skäl som
 * geometrins sideRange/mätningens valueRange. */
export function validateDecimalConfig(input: DecimalGeneratorConfig): DecimalValidationResult {
  const warnings: string[] = [];
  const count = normalizeCount(input.count);
  if (count !== input.count) {
    warnings.push('Antalet uppgifter justerades till ett positivt heltal.');
  }

  const enabledOps = (['mul', 'div'] as DecimalOperation[]).filter((op) => input.operations[op]);
  const operations = enabledOps.length > 0 ? input.operations : { mul: true, div: false };
  if (enabledOps.length === 0) {
    warnings.push('Inget räknesätt är valt — multiplikation valdes automatiskt.');
  }

  const allowedFactorValues = DECIMAL_FACTORS.map((f) => f.value);
  const selectedFactors = input.factors.filter((v) => allowedFactorValues.includes(v));
  const factors = selectedFactors.length > 0 ? selectedFactors : [...allowedFactorValues];
  if (selectedFactors.length === 0) {
    warnings.push('Minst en decimalfaktor måste vara ikryssad — alla valdes automatiskt.');
  }

  const normalized = normalizeRange(input.wholeRange);
  const wholeRange: Range = { min: Math.max(1, normalized.min), max: Math.max(1, normalized.max) };
  if (wholeRange.min !== input.wholeRange.min || wholeRange.max !== input.wholeRange.max) {
    warnings.push('Talområdet justerades till positiva heltal (minst 1).');
  }

  const config: DecimalGeneratorConfig = { ...input, operations, factors, wholeRange, count };

  if (input.avoidDuplicates && count > 0) {
    const poolSize = decimalPoolSize(config);
    if (poolSize < count) {
      warnings.push(
        `De valda inställningarna rymmer bara ca ${poolSize} unika uppgifter, men ${count} ` +
          'efterfrågas — uppgifter kommer att upprepas.',
      );
    }
  }

  return { config, warnings };
}

function normalizeOperationConfig(config: OperationConfig): OperationConfig {
  return {
    ...config,
    operandRange: normalizeRange(config.operandRange),
    resultRange: config.resultRange ? normalizeRange(config.resultRange) : undefined,
  };
}

function normalizeRange(range: Range): Range {
  return {
    min: Math.floor(Math.min(range.min, range.max)),
    max: Math.ceil(Math.max(range.min, range.max)),
  };
}

function normalizeCount(count: number): number {
  if (!Number.isFinite(count) || count <= 0) {
    return 0;
  }
  return Math.floor(count);
}

/** Grov uppskattning av hur många unika a/b-kombinationer räknesättet kan ge. */
function estimatePoolSize(op: Operation, config: OperationConfig): number {
  const { min, max } = config.operandRange;
  const size = Math.max(max - min + 1, 0);

  switch (op) {
    case 'add':
    case 'sub':
      return size * size;
    case 'mul':
      return config.tables && config.tables.length > 0 ? config.tables.length * size : size * size;
    case 'div': {
      const divisorMin = Math.max(min, 1);
      const divisorSize = Math.max(max - divisorMin + 1, 0);
      return divisorSize * size;
    }
  }
}

function operationLabel(op: Operation): string {
  switch (op) {
    case 'add':
      return 'addition';
    case 'sub':
      return 'subtraktion';
    case 'mul':
      return 'multiplikation';
    case 'div':
      return 'division';
  }
}
