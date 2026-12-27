import type {
  ClockStep,
  CoordinateQuadrants,
  GraphsDirection,
  GraphsKind,
  NumberLineFigure,
  Operation,
  ProbabilityDirection,
  Range,
  SheetType,
  StatisticsDirection,
} from '../types';
import type { AppState } from './state';

export type Level = 'easy' | 'medium' | 'hard';

export const LEVELS: readonly Level[] = ['easy', 'medium', 'hard'];

export const LEVEL_LABELS: Record<Level, string> = {
  easy: 'Lätt',
  medium: 'Medel',
  hard: 'Svår',
};

interface LevelDefinition {
  /** Kort förklaring under nivåväljaren, t.ex. "Tal upp till 20". */
  hint: Record<Level, string>;
  apply(state: AppState, level: Level): void;
  /** Vilken nivå inställningarna motsvarar, eller null om de ändrats för hand. */
  detect(state: AppState): Level | null;
}

const OPERATIONS: readonly Operation[] = ['add', 'sub', 'mul', 'div'];

const ARITHMETIC_RANGES: Record<Level, Record<Operation, Range>> = {
  easy: {
    add: { min: 0, max: 10 },
    sub: { min: 0, max: 10 },
    mul: { min: 0, max: 5 },
    div: { min: 1, max: 5 },
  },
  medium: {
    add: { min: 0, max: 20 },
    sub: { min: 0, max: 20 },
    mul: { min: 0, max: 10 },
    div: { min: 1, max: 10 },
  },
  hard: {
    add: { min: 0, max: 100 },
    sub: { min: 0, max: 100 },
    mul: { min: 0, max: 12 },
    div: { min: 1, max: 12 },
  },
};

const CLOCK_STEPS: Record<Level, ClockStep[]> = {
  easy: ['hour', 'half'],
  medium: ['hour', 'half', 'quarter'],
  hard: ['hour', 'half', 'quarter', 'five'],
};

const FRACTION_DENOMINATORS_BY_LEVEL: Record<Level, number[]> = {
  easy: [2, 3, 4],
  medium: [2, 3, 4, 5, 6, 8],
  hard: [2, 3, 4, 5, 6, 8, 10, 12],
};

const GEOMETRY_RANGES: Record<Level, Range> = {
  easy: { min: 2, max: 5 },
  medium: { min: 2, max: 10 },
  hard: { min: 5, max: 20 },
};

const PATTERN_LEVELS: Record<Level, { steps: number[]; allowDescending: boolean }> = {
  easy: { steps: [1, 2], allowDescending: false },
  medium: { steps: [1, 2, 5, 10], allowDescending: false },
  hard: { steps: [2, 3, 5, 10], allowDescending: true },
};

const MEASUREMENT_RANGES: Record<Level, Range> = {
  easy: { min: 1, max: 10 },
  medium: { min: 1, max: 100 },
  hard: { min: 1, max: 1000 },
};

const DECIMAL_RANGES: Record<Level, Range> = {
  easy: { min: 1, max: 5 },
  medium: { min: 1, max: 10 },
  hard: { min: 1, max: 20 },
};

/** Tallinjen är ensam på Lätt, och hundrutan tillkommer på Medel/Svår där
 * talen blir för stora för en kort tallinje att rymma åskådligt. lineMax 10
 * används aldrig (se LINE_MAX_OPTIONS) — en tallinje 0–10 kan inte rymma en
 * äkta tiotalsövergång, bara en additionssumma som landar exakt på 10.
 * operandRange vidgas på Svår så starttalen för addition också blir större
 * (subtraktionens egen vidgning sköts redan av generatorn, se
 * core/numberline.ts). */
const NUMBERLINE_LEVELS: Record<
  Level,
  { figures: NumberLineFigure[]; lineMax: number; operandRange: Range }
> = {
  easy: { figures: ['line'], lineMax: 20, operandRange: { min: 1, max: 9 } },
  medium: { figures: ['line', 'chart'], lineMax: 20, operandRange: { min: 1, max: 9 } },
  hard: { figures: ['chart'], lineMax: 30, operandRange: { min: 1, max: 90 } },
};

/** Rutnätet går från positiva tal (åk 4–5) till alla fyra kvadranterna med
 * negativa tal (åk 6) — se CoordinateQuadrants i types.ts. */
const COORDINATE_LEVELS: Record<Level, { quadrants: CoordinateQuadrants; gridMax: number }> = {
  easy: { quadrants: 'first', gridMax: 5 },
  medium: { quadrants: 'first', gridMax: 10 },
  hard: { quadrants: 'four', gridMax: 10 },
};

/** Lätt håller sig till lägesmåtten på en enkel lista (inget diagram att
 * tolka ännu); Medel lägger till tabellen; Svår lägger till diagrammet och
 * (det svårast lästa) skillnadsfrågan mellan två kategorier. Talområdet växer
 * i samma takt, se StatisticsGeneratorConfig.valueRange. */
const STATISTICS_LEVELS: Record<Level, { directions: StatisticsDirection[]; valueRange: Range }> = {
  easy: { directions: ['mean', 'mode'], valueRange: { min: 2, max: 10 } },
  medium: { directions: ['mean', 'median', 'mode', 'table'], valueRange: { min: 2, max: 20 } },
  hard: {
    directions: ['mean', 'median', 'mode', 'table', 'diagram'],
    valueRange: { min: 2, max: 30 },
  },
};

/** Lätt håller sig till tärning och påse (ingen figur att läsa av, och inga
 * "INTE"-frågor eller lyckohjul ännu); Medel lägger till lyckohjulet; Svår
 * lägger till kombinatoriken (den mest abstrakta uppgiftstypen — inget
 * bråksvar, utan att räkna ut ett antal kombinationer). Talområdet (antal
 * föremål i påsen/burken, antal val i kombinatoriken) växer i samma takt,
 * se ProbabilityGeneratorConfig.valueRange. */
const PROBABILITY_LEVELS: Record<Level, { directions: ProbabilityDirection[]; valueRange: Range }> =
  {
    easy: { directions: ['dice', 'bag'], valueRange: { min: 2, max: 6 } },
    medium: { directions: ['dice', 'bag', 'spinner'], valueRange: { min: 2, max: 8 } },
    hard: {
      directions: ['dice', 'bag', 'spinner', 'combinatorics'],
      valueRange: { min: 2, max: 10 },
    },
  };

/** Lätt håller sig till en enda linje som bara läses i en riktning (given x);
 * Medel lägger till avläsning i motsatt riktning samt frågor med ett extra
 * uträkningssteg (se GraphsDirection 'inverse'/'rate'); Svår byter helt till
 * de mer komplexa grafformerna (två linjer att jämföra, eller en linje med
 * ett pausat mittparti) — se GraphsKind i core/graphs.ts. */
const GRAPHS_LEVELS: Record<Level, { kinds: GraphsKind[]; directions: GraphsDirection[] }> = {
  easy: { kinds: ['single'], directions: ['forward'] },
  medium: { kinds: ['single'], directions: ['forward', 'inverse', 'rate'] },
  hard: { kinds: ['compare', 'pause'], directions: ['forward'] },
};

function sameRange(a: Range, b: Range): boolean {
  return a.min === b.min && a.max === b.max;
}

function sameSet<T>(a: readonly T[], b: readonly T[]): boolean {
  return a.length === b.length && a.every((value) => b.includes(value));
}

function detectBy(matches: (level: Level) => boolean): Level | null {
  return LEVELS.find(matches) ?? null;
}

const DEFINITIONS: Record<SheetType, LevelDefinition> = {
  arithmetic: {
    hint: {
      easy: 'Tal upp till 10',
      medium: 'Tal upp till 20',
      hard: 'Tal upp till 100',
    },
    apply(state, level) {
      for (const op of OPERATIONS) {
        state.generator.operations[op].operandRange = { ...ARITHMETIC_RANGES[level][op] };
      }
    },
    detect(state) {
      // Avstängda räknesätt syns inte på bladet, så deras talområden får inte
      // avgöra vilken nivå som visas som vald.
      const enabled = OPERATIONS.filter((op) => state.generator.operations[op].enabled);
      const relevant = enabled.length > 0 ? enabled : OPERATIONS;
      return detectBy((level) =>
        relevant.every((op) =>
          sameRange(state.generator.operations[op].operandRange, ARITHMETIC_RANGES[level][op]),
        ),
      );
    },
  },
  clock: {
    hint: {
      easy: 'Hel och halv timme',
      medium: 'Hel, halv och kvart',
      hard: 'Alla femminuterssteg',
    },
    apply(state, level) {
      state.clock.steps = [...CLOCK_STEPS[level]];
    },
    detect(state) {
      return detectBy((level) => sameSet(state.clock.steps, CLOCK_STEPS[level]));
    },
  },
  fraction: {
    hint: {
      easy: 'Halvor, tredjedelar och fjärdedelar',
      medium: 'Nämnare upp till 8',
      hard: 'Nämnare upp till 12',
    },
    apply(state, level) {
      state.fraction.denominators = [...FRACTION_DENOMINATORS_BY_LEVEL[level]];
      // Styr även svårighetsgraden för 'addSub' (se FractionOpLevel i
      // types.ts) — samma lätt→svår-princip som nämnarurvalet.
      state.fraction.additionLevel = level;
    },
    detect(state) {
      return detectBy(
        (level) =>
          sameSet(state.fraction.denominators, FRACTION_DENOMINATORS_BY_LEVEL[level]) &&
          state.fraction.additionLevel === level,
      );
    },
  },
  geometry: {
    hint: {
      easy: 'Mått 2–5 cm',
      medium: 'Mått 2–10 cm',
      hard: 'Mått 5–20 cm',
    },
    apply(state, level) {
      state.geometry.sideRange = { ...GEOMETRY_RANGES[level] };
    },
    detect(state) {
      return detectBy((level) => sameRange(state.geometry.sideRange, GEOMETRY_RANGES[level]));
    },
  },
  pattern: {
    hint: {
      easy: 'Steg om 1 och 2',
      medium: 'Steg om 1, 2, 5 och 10',
      hard: 'Större steg, även nedåt',
    },
    apply(state, level) {
      state.pattern.steps = [...PATTERN_LEVELS[level].steps];
      state.pattern.allowDescending = PATTERN_LEVELS[level].allowDescending;
    },
    detect(state) {
      return detectBy(
        (level) =>
          sameSet(state.pattern.steps, PATTERN_LEVELS[level].steps) &&
          state.pattern.allowDescending === PATTERN_LEVELS[level].allowDescending,
      );
    },
  },
  equation: {
    hint: {
      easy: 'Ett steg, t.ex. x + 5 = 12',
      medium: 'Textuppgifter i två steg',
      hard: 'Textuppgifter med bråk',
    },
    apply(state, level) {
      state.equation.wordDifficulty = level;
      // Medel och Svår finns bara som textuppgifter, se validateEquationConfig.
      if (level !== 'easy') {
        state.equation.directions = ['word'];
      }
    },
    detect(state) {
      return state.equation.wordDifficulty;
    },
  },
  measurement: {
    hint: {
      easy: 'Tal upp till 10',
      medium: 'Tal upp till 100',
      hard: 'Tal upp till 1000',
    },
    apply(state, level) {
      state.measurement.valueRange = { ...MEASUREMENT_RANGES[level] };
    },
    detect(state) {
      return detectBy((level) =>
        sameRange(state.measurement.valueRange, MEASUREMENT_RANGES[level]),
      );
    },
  },
  decimal: {
    hint: {
      easy: 'Hela tal upp till 5',
      medium: 'Hela tal upp till 10',
      hard: 'Hela tal upp till 20',
    },
    apply(state, level) {
      state.decimal.wholeRange = { ...DECIMAL_RANGES[level] };
    },
    detect(state) {
      return detectBy((level) => sameRange(state.decimal.wholeRange, DECIMAL_RANGES[level]));
    },
  },
  numberline: {
    hint: {
      easy: 'Tallinje 0–20',
      medium: 'Tallinje 0–20 och hundraruta',
      hard: 'Hundraruta, tal upp till 100',
    },
    apply(state, level) {
      state.numberline.figures = [...NUMBERLINE_LEVELS[level].figures];
      state.numberline.lineMax = NUMBERLINE_LEVELS[level].lineMax;
      state.numberline.operandRange = { ...NUMBERLINE_LEVELS[level].operandRange };
    },
    detect(state) {
      return detectBy(
        (level) =>
          sameSet(state.numberline.figures, NUMBERLINE_LEVELS[level].figures) &&
          state.numberline.lineMax === NUMBERLINE_LEVELS[level].lineMax &&
          sameRange(state.numberline.operandRange, NUMBERLINE_LEVELS[level].operandRange),
      );
    },
  },
  coordinate: {
    hint: {
      easy: 'Rutnät 0–5',
      medium: 'Rutnät 0–10',
      hard: 'Alla fyra kvadranterna, −10 till 10',
    },
    apply(state, level) {
      state.coordinate.quadrants = COORDINATE_LEVELS[level].quadrants;
      state.coordinate.gridMax = COORDINATE_LEVELS[level].gridMax;
    },
    detect(state) {
      return detectBy(
        (level) =>
          state.coordinate.quadrants === COORDINATE_LEVELS[level].quadrants &&
          state.coordinate.gridMax === COORDINATE_LEVELS[level].gridMax,
      );
    },
  },
  statistics: {
    hint: {
      easy: 'Medelvärde och typvärde, tal upp till 10',
      medium: 'Även median och tabeller, tal upp till 20',
      hard: 'Även stapeldiagram och tal upp till 30',
    },
    apply(state, level) {
      state.statistics.directions = [...STATISTICS_LEVELS[level].directions];
      state.statistics.valueRange = { ...STATISTICS_LEVELS[level].valueRange };
    },
    detect(state) {
      return detectBy(
        (level) =>
          sameSet(state.statistics.directions, STATISTICS_LEVELS[level].directions) &&
          sameRange(state.statistics.valueRange, STATISTICS_LEVELS[level].valueRange),
      );
    },
  },
  probability: {
    hint: {
      easy: 'Tärning och påse, färre föremål',
      medium: 'Även lyckohjul',
      hard: 'Även kombinatorik, fler föremål/val',
    },
    apply(state, level) {
      state.probability.directions = [...PROBABILITY_LEVELS[level].directions];
      state.probability.valueRange = { ...PROBABILITY_LEVELS[level].valueRange };
    },
    detect(state) {
      return detectBy(
        (level) =>
          sameSet(state.probability.directions, PROBABILITY_LEVELS[level].directions) &&
          sameRange(state.probability.valueRange, PROBABILITY_LEVELS[level].valueRange),
      );
    },
  },
  graphs: {
    hint: {
      easy: 'En rät linje, läs av i en riktning',
      medium: 'Läs av i båda riktningarna, även uträknade frågor',
      hard: 'Jämför två linjer, eller en linje med paus',
    },
    apply(state, level) {
      state.graphs.kinds = [...GRAPHS_LEVELS[level].kinds];
      state.graphs.directions = [...GRAPHS_LEVELS[level].directions];
    },
    detect(state) {
      return detectBy(
        (level) =>
          sameSet(state.graphs.kinds, GRAPHS_LEVELS[level].kinds) &&
          sameSet(state.graphs.directions, GRAPHS_LEVELS[level].directions),
      );
    },
  },
};

export function applyLevel(state: AppState, level: Level): void {
  DEFINITIONS[state.sheetType].apply(state, level);
}

export function detectLevel(state: AppState): Level | null {
  return DEFINITIONS[state.sheetType].detect(state);
}

export function levelHint(sheetType: SheetType, level: Level): string {
  return DEFINITIONS[sheetType].hint[level];
}
