import { DECIMAL_FACTORS } from '../core/decimals';
import { FRACTION_DENOMINATORS } from '../core/fractions';
import { MEASUREMENT_UNITS } from '../core/measurement';
import type {
  ClockDirection,
  ClockGeneratorConfig,
  CoordinateDirection,
  CoordinateGeneratorConfig,
  DecimalGeneratorConfig,
  DocumentConfig,
  EquationDirection,
  EquationGeneratorConfig,
  FractionDirection,
  FractionGeneratorConfig,
  GeneratorConfig,
  GeometryGeneratorConfig,
  GeometryMeasure,
  GraphsGeneratorConfig,
  MeasurementGeneratorConfig,
  NumberLineGeneratorConfig,
  OperationConfig,
  PatternGeneratorConfig,
  ProbabilityDirection,
  ProbabilityGeneratorConfig,
  SheetType,
  StatisticsDirection,
  StatisticsGeneratorConfig,
} from '../types';

/**
 * Formulärets tillstånd. `document` saknar `seed` — det speglas alltid från
 * den AKTIVA sidans seed (generator.seed eller clock.seed, beroende på
 * sheetType) via {@link toDocumentConfig} i stället för att lagras (och
 * riskera att bli osynkat) på fler ställen.
 *
 * `generator` och `clock` hålls medvetet som två helt separata, oberoende
 * konfigurationer (i stället för att t.ex. dela count/avoidDuplicates/seed i
 * ett gemensamt objekt) — formuläret (ui/form.ts) visar dem som samma fält
 * för användaren, men det låter hela räknesättsvägen (generate.ts,
 * validate.ts, GeneratorConfig) förbli helt orörd av klockfunktionen.
 */
export interface AppState {
  sheetType: SheetType;
  generator: GeneratorConfig;
  clock: ClockGeneratorConfig;
  fraction: FractionGeneratorConfig;
  geometry: GeometryGeneratorConfig;
  pattern: PatternGeneratorConfig;
  equation: EquationGeneratorConfig;
  measurement: MeasurementGeneratorConfig;
  decimal: DecimalGeneratorConfig;
  numberline: NumberLineGeneratorConfig;
  coordinate: CoordinateGeneratorConfig;
  statistics: StatisticsGeneratorConfig;
  probability: ProbabilityGeneratorConfig;
  graphs: GraphsGeneratorConfig;
  document: Omit<DocumentConfig, 'seed'>;
}

export const SHEET_TYPE_LABELS: Record<SheetType, string> = {
  arithmetic: 'Räkna (+ − × ÷)',
  clock: 'Klockan',
  fraction: 'Bråk',
  geometry: 'Geometri',
  pattern: 'Talmönster',
  equation: 'Ekvationer',
  measurement: 'Mätning',
  decimal: 'Decimaltal',
  numberline: 'Tallinje och hundraruta',
  coordinate: 'Koordinatsystem',
  statistics: 'Statistik',
  probability: 'Sannolikhet',
  graphs: 'Grafer',
};

export function toDocumentConfig(state: AppState): DocumentConfig {
  const seed =
    state.sheetType === 'clock'
      ? state.clock.seed
      : state.sheetType === 'fraction'
        ? state.fraction.seed
        : state.sheetType === 'geometry'
          ? state.geometry.seed
          : state.sheetType === 'pattern'
            ? state.pattern.seed
            : state.sheetType === 'equation'
              ? state.equation.seed
              : state.sheetType === 'measurement'
                ? state.measurement.seed
                : state.sheetType === 'decimal'
                  ? state.decimal.seed
                  : state.sheetType === 'numberline'
                    ? state.numberline.seed
                    : state.sheetType === 'coordinate'
                      ? state.coordinate.seed
                      : state.sheetType === 'statistics'
                        ? state.statistics.seed
                        : state.sheetType === 'probability'
                          ? state.probability.seed
                          : state.sheetType === 'graphs'
                            ? state.graphs.seed
                            : state.generator.seed;
  return { ...state.document, seed };
}

function op(overrides: Partial<OperationConfig> = {}): OperationConfig {
  return {
    enabled: false,
    operandRange: { min: 0, max: 10 },
    ...overrides,
  };
}

export function createDefaultState(): AppState {
  return {
    sheetType: 'arithmetic',
    generator: {
      operations: {
        add: op({ enabled: true, operandRange: { min: 0, max: 20 } }),
        sub: op({ enabled: true, operandRange: { min: 0, max: 20 }, noNegative: true }),
        mul: op({ enabled: false, operandRange: { min: 0, max: 10 } }),
        div: op({ enabled: false, operandRange: { min: 1, max: 10 } }),
      },
      count: 30,
      avoidDuplicates: true,
      shuffle: true,
      missingNumber: false,
      seed: randomSeed(),
    },
    clock: createDefaultClockConfig(),
    fraction: createDefaultFractionConfig(),
    geometry: createDefaultGeometryConfig(),
    pattern: createDefaultPatternConfig(),
    equation: createDefaultEquationConfig(),
    measurement: createDefaultMeasurementConfig(),
    decimal: createDefaultDecimalConfig(),
    numberline: createDefaultNumberLineConfig(),
    coordinate: createDefaultCoordinateConfig(),
    statistics: createDefaultStatisticsConfig(),
    probability: createDefaultProbabilityConfig(),
    graphs: createDefaultGraphsConfig(),
    document: {
      header: { title: 'Matteuppgifter', showName: true, showDate: true, instructions: '' },
      fontSizePt: 14,
      columns: 3,
      layout: 'grid',
      answerStyle: 'blank',
      includeAnswerKey: true,
      exampleFirst: false,
      showSeed: true,
    },
  };
}

/** Instruktionstext per klockriktning — se DocumentHeader.instructions.
 * Är flera riktningar valda används texten bara om alla har samma, se
 * sharedInstruction. */
const CLOCK_INSTRUCTIONS: Record<ClockDirection, string> = {
  read: 'Läs av klockan och skriv tiden.',
  draw: 'Rita visarna.',
  digital: 'Läs av klockan och skriv tiden digitalt.',
  digitalDraw: 'Rita visarna.',
};

/** Instruktionstext per efterfrågat geometrimått — se
 * DocumentHeader.instructions. Båda valda ger tom text eftersom varje
 * uppgift själv skriver ut "Area ="/"Omkrets =": en gemensam instruktion
 * skulle då bli direkt missvisande, inte bara intetsägande. */
const GEOMETRY_INSTRUCTIONS: Record<GeometryMeasure, string> = {
  area: 'Beräkna arean.',
  perimeter: 'Beräkna omkretsen.',
  angle: 'Mät vinkeln med en gradskiva.',
  angleSum: 'Räkna ut triangelns tredje vinkel.',
};

/** Instruktionstext per bråkriktning — se DocumentHeader.instructions. */
const FRACTION_INSTRUCTIONS: Record<FractionDirection, string> = {
  identify: 'Skriv bråket.',
  shade: 'Färglägg figuren.',
  identifyPercent: 'Skriv hur många procent som är färglagt.',
  toPercent: 'Skriv i procentform.',
  ofNumber: 'Räkna ut bråkdelen av talet.',
  percentOfNumber: 'Räkna ut procentandelen av talet.',
  addSub: 'Räkna ut summan eller differensen.',
};

/** Den gemensamma instruktionen för de valda uppgiftstyperna, eller tom text
 * om de valda typerna behöver olika instruktioner (bladet blandar då typer
 * och varje uppgift får tala för sig själv). */
function sharedInstruction<T extends string>(
  selected: readonly T[],
  texts: Record<T, string>,
): string {
  const unique = new Set(selected.map((value) => texts[value]));
  return unique.size === 1 ? [...unique][0] : '';
}

/** Instruktionstext för mönsterblad — se DocumentHeader.instructions. Bara en
 * variant (till skillnad från klockan/bråket/geometrin) eftersom mönsterblad
 * inte har någon "riktning" som varierar. */
const PATTERN_INSTRUCTIONS = 'Fyll i de tal som saknas i talföljden.';

/** Instruktionstext per ekvationsriktning — se DocumentHeader.instructions.
 * 'word' behöver ingen hänvisning till "x" eftersom textuppgiften frågar
 * rakt ut i vanlig svenska. */
const EQUATION_INSTRUCTIONS: Record<EquationDirection, string> = {
  symbolic: 'Lös ekvationerna. Skriv värdet på x.',
  word: 'Läs uppgifterna och skriv svaret.',
};

/** Instruktionstext för enhetsbytesblad — se DocumentHeader.instructions. */
const MEASUREMENT_INSTRUCTIONS = 'Räkna om till rätt enhet.';

/** Instruktionstext för decimaltalsblad — se DocumentHeader.instructions.
 * Lämnas tom precis som räknesättets vanliga läge: raden "8 × 0,25 = ____"
 * är självförklarande utan en extra instruktionsrad. */
const DECIMAL_INSTRUCTIONS = '';

/** Instruktionstext för tallinje-/hundrutablad — se DocumentHeader.instructions. */
const NUMBERLINE_INSTRUCTIONS = 'Räkna med hjälp av tallinjen eller hundrutan.';

/** Instruktionstext per koordinatuppgiftstyp — se DocumentHeader.instructions. */
const COORDINATE_INSTRUCTIONS: Record<CoordinateDirection, string> = {
  read: 'Läs av punkternas koordinater.',
  plot: 'Sätt ut punkterna i koordinatsystemet.',
};

/** Instruktionstext per statistikuppgiftstyp — se DocumentHeader.instructions. */
const STATISTICS_INSTRUCTIONS: Record<StatisticsDirection, string> = {
  mean: 'Räkna ut medelvärdet.',
  median: 'Räkna ut medianen.',
  mode: 'Räkna ut typvärdet.',
  table: 'Läs av tabellen och svara på frågan.',
  diagram: 'Läs av diagrammet och svara på frågan.',
};

/** Instruktionstext per sannolikhetsuppgiftstyp — se DocumentHeader.instructions. */
const PROBABILITY_INSTRUCTIONS: Record<ProbabilityDirection, string> = {
  dice: 'Räkna ut sannolikheten. Skriv svaret som ett bråk.',
  bag: 'Räkna ut sannolikheten. Skriv svaret som ett bråk.',
  spinner: 'Läs av lyckohjulet och räkna ut sannolikheten. Skriv svaret som ett bråk.',
  combinatorics: 'Räkna ut hur många olika kombinationer det finns.',
};

/** Instruktionstext för grafblad — se DocumentHeader.instructions. En enda
 * variant (till skillnad från klockan/bråket) eftersom frågan under varje
 * graf redan är självförklarande oavsett grafform. */
const GRAPHS_INSTRUCTIONS = 'Läs av grafen och svara på frågan.';

/** Standardrubrik per bladtyp — se DocumentHeader.title. Används av
 * computeDefaultTitle nedan. */
const DEFAULT_TITLES: Record<SheetType, string> = {
  arithmetic: 'Matteuppgifter',
  clock: 'Klockan',
  fraction: 'Bråk',
  geometry: 'Geometri',
  pattern: 'Talmönster',
  equation: 'Ekvationer',
  measurement: 'Enhetsbyten',
  decimal: 'Decimaltal',
  numberline: 'Tallinje och hundraruta',
  coordinate: 'Koordinatsystem',
  statistics: 'Statistik',
  probability: 'Sannolikhet',
  graphs: 'Grafer',
};

/**
 * Ett vettigt standardvärde för header.title, beräknat utifrån bladtyp.
 * Anropas av ui/form.ts:s change-handler för sheetType — men bara för att
 * SÄTTA fältet om användaren inte redan skrivit över det för hand, se
 * refreshFromState och computeDefaultInstructions.
 */
export function computeDefaultTitle(state: AppState): string {
  return DEFAULT_TITLES[state.sheetType];
}

/**
 * Ett vettigt standardvärde för header.instructions, beräknat utifrån
 * bladtyp och (för klocka/bråk) vald riktning, eller (för räknesätt) om
 * "Saknat tal" är påslaget. Anropas av ui/form.ts:s change-handlers när
 * sheetType eller en riktning ändras — men bara för att SÄTTA fältet om
 * användaren inte redan skrivit över det för hand, se refreshFromState.
 */
export function computeDefaultInstructions(state: AppState): string {
  switch (state.sheetType) {
    case 'arithmetic':
      return state.generator.missingNumber ? 'Fyll i det som saknas.' : '';
    case 'clock':
      return sharedInstruction(state.clock.directions, CLOCK_INSTRUCTIONS);
    case 'fraction':
      return sharedInstruction(state.fraction.directions, FRACTION_INSTRUCTIONS);
    case 'geometry':
      return sharedInstruction(state.geometry.measures, GEOMETRY_INSTRUCTIONS);
    case 'pattern':
      return PATTERN_INSTRUCTIONS;
    case 'equation':
      return sharedInstruction(state.equation.directions, EQUATION_INSTRUCTIONS);
    case 'measurement':
      return MEASUREMENT_INSTRUCTIONS;
    case 'decimal':
      return DECIMAL_INSTRUCTIONS;
    case 'numberline':
      return NUMBERLINE_INSTRUCTIONS;
    case 'coordinate':
      return sharedInstruction(state.coordinate.directions, COORDINATE_INSTRUCTIONS);
    case 'statistics':
      return sharedInstruction(state.statistics.directions, STATISTICS_INSTRUCTIONS);
    case 'probability':
      return sharedInstruction(state.probability.directions, PROBABILITY_INSTRUCTIONS);
    case 'graphs':
      return GRAPHS_INSTRUCTIONS;
  }
}

function createDefaultClockConfig(): ClockGeneratorConfig {
  return {
    steps: ['hour', 'half', 'quarter'],
    directions: ['read'],
    showNumerals: true,
    showMinuteTicks: false,
    count: 12,
    avoidDuplicates: true,
    seed: randomSeed(),
  };
}

function createDefaultFractionConfig(): FractionGeneratorConfig {
  return {
    denominators: FRACTION_DENOMINATORS.filter((d) => d <= 4),
    shapes: ['circle'],
    directions: ['identify'],
    showPercent: false,
    additionLevel: 'easy',
    count: 12,
    avoidDuplicates: true,
    seed: randomSeed(),
  };
}

function createDefaultGeometryConfig(): GeometryGeneratorConfig {
  return {
    shapes: ['rectangle'],
    measures: ['area'],
    // Små, hanterbara mått som standard: rektangelns sidor och triangelns
    // bas/höjd blir tal man kan multiplicera i huvudet, och en radie på 2–10
    // ger cirkelareor under 320 cm².
    sideRange: { min: 2, max: 10 },
    showUnits: true,
    count: 9,
    avoidDuplicates: true,
    seed: randomSeed(),
  };
}

function createDefaultPatternConfig(): PatternGeneratorConfig {
  return {
    startRange: { min: 0, max: 20 },
    steps: [1, 2],
    allowDescending: false,
    termCount: 6,
    hiddenCount: 2,
    count: 10,
    avoidDuplicates: true,
    seed: randomSeed(),
  };
}

function createDefaultEquationConfig(): EquationGeneratorConfig {
  return {
    operations: { add: true, sub: true, mul: false, div: false },
    operandRange: { min: 1, max: 20 },
    allowNegative: false,
    divisionRemainder: false,
    directions: ['symbolic'],
    wordDifficulty: 'easy',
    count: 12,
    avoidDuplicates: true,
    seed: randomSeed(),
  };
}

function createDefaultMeasurementConfig(): MeasurementGeneratorConfig {
  return {
    quantities: ['length'],
    units: {
      length: [...MEASUREMENT_UNITS.length],
      mass: [...MEASUREMENT_UNITS.mass],
      volume: [...MEASUREMENT_UNITS.volume],
      time: [...MEASUREMENT_UNITS.time],
    },
    valueRange: { min: 1, max: 200 },
    count: 10,
    avoidDuplicates: true,
    seed: randomSeed(),
  };
}

function createDefaultDecimalConfig(): DecimalGeneratorConfig {
  return {
    operations: { mul: true, div: true },
    // Bara de "bråkbekanta" decimaltalen (0,2/0,25/0,5/0,75) är ikryssade som
    // standard — tiondelar/hundradelar (0,1/0,01) finns med som valbara i
    // formuläret men avstängda, se DECIMAL_FACTORS i core/decimals.ts.
    factors: DECIMAL_FACTORS.filter((f) => f.group === 'fraction').map((f) => f.value),
    wholeRange: { min: 1, max: 12 },
    count: 12,
    avoidDuplicates: true,
    // Standard: multiplikationens svar tvingas till ett heltal (t.ex. aldrig
    // "7 × 0,25 = 1,75") — se core/decimals.ts. Gamla sparade/delade länkar
    // utan detta fält ska dock fortsätta ge exakt samma blad som förut, se
    // migreringen i state/urlState.ts resp. state/storage.ts.
    allowDecimalAnswers: false,
    seed: randomSeed(),
  };
}

function createDefaultNumberLineConfig(): NumberLineGeneratorConfig {
  return {
    figures: ['line', 'chart'],
    operations: { add: true, sub: true },
    lineMax: 20,
    operandRange: { min: 1, max: 9 },
    allowNegative: false,
    count: 10,
    avoidDuplicates: true,
    seed: randomSeed(),
  };
}

function createDefaultCoordinateConfig(): CoordinateGeneratorConfig {
  return {
    directions: ['read'],
    quadrants: 'first',
    gridMax: 10,
    count: 8,
    avoidDuplicates: true,
    seed: randomSeed(),
  };
}

function createDefaultStatisticsConfig(): StatisticsGeneratorConfig {
  return {
    directions: ['mean', 'median', 'mode', 'table', 'diagram'],
    valueRange: { min: 2, max: 20 },
    count: 8,
    avoidDuplicates: true,
    seed: randomSeed(),
  };
}

function createDefaultProbabilityConfig(): ProbabilityGeneratorConfig {
  return {
    directions: ['dice', 'bag', 'spinner', 'combinatorics'],
    valueRange: { min: 2, max: 8 },
    count: 8,
    avoidDuplicates: true,
    seed: randomSeed(),
  };
}

function createDefaultGraphsConfig(): GraphsGeneratorConfig {
  return {
    kinds: ['single'],
    directions: ['forward'],
    count: 8,
    avoidDuplicates: true,
    seed: randomSeed(),
  };
}

export function randomSeed(): number {
  return Math.floor(Math.random() * 1_000_000);
}
