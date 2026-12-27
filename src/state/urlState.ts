import { CLOCK_DIRECTIONS } from '../core/clock';
import { COORDINATE_DIRECTIONS } from '../core/coordinates';
import { DECIMAL_FACTORS } from '../core/decimals';
import { EQUATION_DIRECTIONS } from '../core/equations';
import { FRACTION_DENOMINATORS, FRACTION_DIRECTIONS, FRACTION_SHAPES } from '../core/fractions';
import { GEOMETRY_MEASURES, GEOMETRY_SHAPES } from '../core/geometry';
import { MEASUREMENT_QUANTITIES, MEASUREMENT_UNITS } from '../core/measurement';
import { STATISTICS_DIRECTIONS } from '../core/statistics';
import { PROBABILITY_DIRECTIONS } from '../core/probability';
import type {
  AnswerStyle,
  ClockStep,
  CoordinateQuadrants,
  DecimalOperation,
  DocumentLayout,
  EquationWordDifficulty,
  FractionOpLevel,
  MeasurementQuantity,
  NumberLineFigure,
  Operation,
  OperationConfig,
  Range,
  SheetType,
} from '../types';
import { GRAPHS_DIRECTIONS, GRAPHS_KINDS } from '../core/graphs';
import { createDefaultState, type AppState } from '../ui/state';

const OPERATION_KEYS: readonly Operation[] = ['add', 'sub', 'mul', 'div'];
const ANSWER_STYLES: readonly AnswerStyle[] = ['blank', 'line', 'box'];
const DOCUMENT_LAYOUTS: readonly DocumentLayout[] = ['grid', 'vertical'];
const SHEET_TYPES: readonly SheetType[] = [
  'arithmetic',
  'clock',
  'fraction',
  'geometry',
  'pattern',
  'equation',
  'measurement',
  'decimal',
  'numberline',
  'coordinate',
  'statistics',
  'probability',
  'graphs',
];
const CLOCK_STEPS: readonly ClockStep[] = ['hour', 'half', 'quarter', 'five'];
const NUMBERLINE_FIGURES: readonly NumberLineFigure[] = ['line', 'chart'];
const EQUATION_WORD_DIFFICULTIES: readonly EquationWordDifficulty[] = ['easy', 'medium', 'hard'];
const FRACTION_OP_LEVELS: readonly FractionOpLevel[] = ['easy', 'medium', 'hard'];
const COORDINATE_QUADRANTS: readonly CoordinateQuadrants[] = ['first', 'four'];

/**
 * Speglar AppState i en query-sträng så att ett blad kan delas eller
 * bokmärkas ("Kopiera länk"). Formatet är kompakt (t.ex. `add=0:20`) snarare
 * än JSON, dels för läsbara URL:er, dels för att en URL som klistras in
 * ofärdig eller manipulerad aldrig ska kunna krascha appen — decodeState
 * faller alltid tillbaka till standardvärden fält för fält i stället för att
 * kasta ett fel.
 */
export function encodeState(state: AppState): URLSearchParams {
  const params = new URLSearchParams();

  // 'arithmetic' skrivs inte ut — det är standardvärdet och gör att äldre,
  // redan delade länkar (från innan klockan/bråk fanns) fortsätter fungera
  // oförändrat, se decodeState.
  if (state.sheetType !== 'arithmetic') {
    params.set('type', state.sheetType);
  }

  for (const key of OPERATION_KEYS) {
    const cfg = state.generator.operations[key];
    // Ett avstängt räknesätts talområde påverkar aldrig det genererade bladet,
    // så det utelämnas ur länken (kortare, mer delbar URL). decodeState
    // återställer i så fall standardområdet för det räknesättet i stället.
    if (cfg.enabled) {
      params.set(key, encodeOperation(key, cfg));
    }
  }

  params.set('n', String(state.generator.count));
  params.set('dup', boolStr(state.generator.avoidDuplicates));
  params.set('shuffle', boolStr(state.generator.shuffle));
  params.set('missing', boolStr(state.generator.missingNumber));
  params.set('seed', String(state.generator.seed));

  params.set('cols', String(state.document.columns));
  params.set('fs', String(state.document.fontSizePt));
  params.set('layout', state.document.layout);
  params.set('ans', state.document.answerStyle);
  params.set('facit', boolStr(state.document.includeAnswerKey));
  params.set('title', state.document.header.title);
  params.set('name', boolStr(state.document.header.showName));
  params.set('date', boolStr(state.document.header.showDate));
  params.set('instr', state.document.header.instructions);
  params.set('example', boolStr(state.document.exampleFirst));
  params.set('showseed', boolStr(state.document.showSeed));

  params.set('cstep', state.clock.steps.join(','));
  params.set('cdir', state.clock.directions.join(','));
  params.set('cnum', boolStr(state.clock.showNumerals));
  params.set('cticks', boolStr(state.clock.showMinuteTicks));
  params.set('cn', String(state.clock.count));
  params.set('cdup', boolStr(state.clock.avoidDuplicates));
  params.set('cseed', String(state.clock.seed));

  params.set('fdenom', state.fraction.denominators.join(','));
  params.set('fshape', state.fraction.shapes.join(','));
  params.set('fdir', state.fraction.directions.join(','));
  params.set('fpct', boolStr(state.fraction.showPercent));
  params.set('faddlvl', state.fraction.additionLevel);
  params.set('fn', String(state.fraction.count));
  params.set('fdup', boolStr(state.fraction.avoidDuplicates));
  params.set('fseed', String(state.fraction.seed));

  params.set('gshape', state.geometry.shapes.join(','));
  params.set('gmeasure', state.geometry.measures.join(','));
  params.set('gmin', String(state.geometry.sideRange.min));
  params.set('gmax', String(state.geometry.sideRange.max));
  params.set('gunits', boolStr(state.geometry.showUnits));
  params.set('gn', String(state.geometry.count));
  params.set('gdup', boolStr(state.geometry.avoidDuplicates));
  params.set('gseed', String(state.geometry.seed));

  params.set('psteps', state.pattern.steps.join(','));
  params.set('pdesc', boolStr(state.pattern.allowDescending));
  params.set('pmin', String(state.pattern.startRange.min));
  params.set('pmax', String(state.pattern.startRange.max));
  params.set('pterms', String(state.pattern.termCount));
  params.set('phidden', String(state.pattern.hiddenCount));
  params.set('pn', String(state.pattern.count));
  params.set('pdup', boolStr(state.pattern.avoidDuplicates));
  params.set('pseed', String(state.pattern.seed));

  const enabledEquationOps = OPERATION_KEYS.filter((key) => state.equation.operations[key]);
  params.set('eops', enabledEquationOps.join(','));
  params.set('emin', String(state.equation.operandRange.min));
  params.set('emax', String(state.equation.operandRange.max));
  params.set('eneg', boolStr(state.equation.allowNegative));
  params.set('erem', boolStr(state.equation.divisionRemainder));
  params.set('edir', state.equation.directions.join(','));
  params.set('ewd', state.equation.wordDifficulty);
  params.set('en', String(state.equation.count));
  params.set('edup', boolStr(state.equation.avoidDuplicates));
  params.set('eseed', String(state.equation.seed));

  params.set('mq', state.measurement.quantities.join(','));
  params.set('mulen', state.measurement.units.length.join(','));
  params.set('mumass', state.measurement.units.mass.join(','));
  params.set('muvol', state.measurement.units.volume.join(','));
  params.set('mutime', state.measurement.units.time.join(','));
  params.set('mmin', String(state.measurement.valueRange.min));
  params.set('mmax', String(state.measurement.valueRange.max));
  params.set('mn', String(state.measurement.count));
  params.set('mdup', boolStr(state.measurement.avoidDuplicates));
  params.set('mseed', String(state.measurement.seed));

  const enabledDecimalOps = (['mul', 'div'] as DecimalOperation[]).filter(
    (op) => state.decimal.operations[op],
  );
  params.set('dcops', enabledDecimalOps.join(','));
  params.set('dcfactors', state.decimal.factors.join(','));
  params.set('dcmin', String(state.decimal.wholeRange.min));
  params.set('dcmax', String(state.decimal.wholeRange.max));
  params.set('dcallow', boolStr(state.decimal.allowDecimalAnswers));
  params.set('dcn', String(state.decimal.count));
  params.set('dcdup', boolStr(state.decimal.avoidDuplicates));
  params.set('dcseed', String(state.decimal.seed));

  params.set('nlfig', state.numberline.figures.join(','));
  const enabledNumberLineOps = (['add', 'sub'] as const).filter(
    (op) => state.numberline.operations[op],
  );
  params.set('nlops', enabledNumberLineOps.join(','));
  params.set('nlmax', String(state.numberline.lineMax));
  params.set('nlmin', String(state.numberline.operandRange.min));
  params.set('nlrmax', String(state.numberline.operandRange.max));
  params.set('nlneg', boolStr(state.numberline.allowNegative ?? false));
  params.set('nln', String(state.numberline.count));
  params.set('nldup', boolStr(state.numberline.avoidDuplicates));
  params.set('nlseed', String(state.numberline.seed));

  params.set('codir', state.coordinate.directions.join(','));
  params.set('coquad', state.coordinate.quadrants);
  params.set('comax', String(state.coordinate.gridMax));
  params.set('con', String(state.coordinate.count));
  params.set('codup', boolStr(state.coordinate.avoidDuplicates));
  params.set('coseed', String(state.coordinate.seed));

  params.set('stdir', state.statistics.directions.join(','));
  params.set('stmin', String(state.statistics.valueRange.min));
  params.set('stmax', String(state.statistics.valueRange.max));
  params.set('stn', String(state.statistics.count));
  params.set('stdup', boolStr(state.statistics.avoidDuplicates));
  params.set('stseed', String(state.statistics.seed));

  params.set('pbdir', state.probability.directions.join(','));
  params.set('pbmin', String(state.probability.valueRange.min));
  params.set('pbmax', String(state.probability.valueRange.max));
  params.set('pbn', String(state.probability.count));
  params.set('pbdup', boolStr(state.probability.avoidDuplicates));
  params.set('pbseed', String(state.probability.seed));

  params.set('grkind', state.graphs.kinds.join(','));
  params.set('grdir', state.graphs.directions.join(','));
  params.set('grn', String(state.graphs.count));
  params.set('grdup', boolStr(state.graphs.avoidDuplicates));
  params.set('grseed', String(state.graphs.seed));

  return params;
}

/** Tolkar en query-sträng (t.ex. `location.search`). Returnerar null om den saknar kända fält. */
export function decodeState(search: string): AppState | null {
  const params = new URLSearchParams(search);
  if ([...params.keys()].length === 0) {
    return null;
  }

  const fallback = createDefaultState();
  const state = createDefaultState();

  // Frånvarande 'type' betyder 'arithmetic' — det gör att alla länkar delade
  // innan klockfunktionen fanns fortsätter återskapa exakt samma blad.
  state.sheetType = decodeSheetType(params.get('type'), fallback.sheetType);

  for (const key of OPERATION_KEYS) {
    const raw = params.get(key);
    state.generator.operations[key] =
      raw === null
        ? disabledOperation(fallback.generator.operations[key])
        : decodeOperation(key, raw, fallback.generator.operations[key]);
  }

  state.generator.count = intOr(params.get('n'), fallback.generator.count);
  state.generator.avoidDuplicates = boolOr(params.get('dup'), fallback.generator.avoidDuplicates);
  state.generator.shuffle = boolOr(params.get('shuffle'), fallback.generator.shuffle);
  state.generator.missingNumber = boolOr(params.get('missing'), fallback.generator.missingNumber);
  state.generator.seed = intOr(params.get('seed'), fallback.generator.seed);

  state.document.columns = decodeColumns(params.get('cols'), fallback.document.columns);
  state.document.fontSizePt = intOr(params.get('fs'), fallback.document.fontSizePt);
  state.document.layout = decodeDocumentLayout(params.get('layout'), fallback.document.layout);
  state.document.answerStyle = decodeAnswerStyle(params.get('ans'), fallback.document.answerStyle);
  state.document.includeAnswerKey = boolOr(params.get('facit'), fallback.document.includeAnswerKey);
  state.document.header.title = params.get('title') ?? fallback.document.header.title;
  state.document.header.showName = boolOr(params.get('name'), fallback.document.header.showName);
  state.document.header.showDate = boolOr(params.get('date'), fallback.document.header.showDate);
  state.document.header.instructions = decodeInstructions(
    params.get('instr'),
    fallback.document.header.instructions,
  );
  state.document.exampleFirst = boolOr(params.get('example'), fallback.document.exampleFirst);
  state.document.showSeed = boolOr(params.get('showseed'), fallback.document.showSeed);

  state.clock.steps = decodeClockSteps(params.get('cstep'), fallback.clock.steps);
  state.clock.directions = decodeChoices(
    params.get('cdir'),
    CLOCK_DIRECTIONS,
    fallback.clock.directions,
  );
  state.clock.showNumerals = boolOr(params.get('cnum'), fallback.clock.showNumerals);
  state.clock.showMinuteTicks = boolOr(params.get('cticks'), fallback.clock.showMinuteTicks);
  state.clock.count = intOr(params.get('cn'), fallback.clock.count);
  state.clock.avoidDuplicates = boolOr(params.get('cdup'), fallback.clock.avoidDuplicates);
  state.clock.seed = intOr(params.get('cseed'), fallback.clock.seed);

  state.fraction.denominators = decodeFractionDenominators(
    params.get('fdenom'),
    fallback.fraction.denominators,
  );
  state.fraction.shapes = decodeChoices(
    params.get('fshape'),
    FRACTION_SHAPES,
    fallback.fraction.shapes,
  );
  // Gamla länkars "Blandat" slumpade bara mellan figuruppgifterna, aldrig
  // 'toPercent'/'ofNumber'/'percentOfNumber' — se FRACTION_DIRECTIONS i
  // core/fractions.ts.
  state.fraction.directions = decodeChoices(
    params.get('fdir'),
    FRACTION_DIRECTIONS,
    fallback.fraction.directions,
    FRACTION_DIRECTIONS.filter(
      (d) => d !== 'toPercent' && d !== 'ofNumber' && d !== 'percentOfNumber' && d !== 'addSub',
    ),
  );
  state.fraction.showPercent = boolOr(params.get('fpct'), fallback.fraction.showPercent);
  state.fraction.additionLevel = decodeFractionOpLevel(
    params.get('faddlvl'),
    fallback.fraction.additionLevel,
  );
  state.fraction.count = intOr(params.get('fn'), fallback.fraction.count);
  state.fraction.avoidDuplicates = boolOr(params.get('fdup'), fallback.fraction.avoidDuplicates);
  state.fraction.seed = intOr(params.get('fseed'), fallback.fraction.seed);

  state.geometry.shapes = decodeChoices(
    params.get('gshape'),
    GEOMETRY_SHAPES,
    fallback.geometry.shapes,
  );
  state.geometry.measures = decodeChoices(
    params.get('gmeasure'),
    GEOMETRY_MEASURES,
    fallback.geometry.measures,
  );
  state.geometry.sideRange = {
    min: intOr(params.get('gmin'), fallback.geometry.sideRange.min),
    max: intOr(params.get('gmax'), fallback.geometry.sideRange.max),
  };
  state.geometry.showUnits = boolOr(params.get('gunits'), fallback.geometry.showUnits);
  state.geometry.count = intOr(params.get('gn'), fallback.geometry.count);
  state.geometry.avoidDuplicates = boolOr(params.get('gdup'), fallback.geometry.avoidDuplicates);
  state.geometry.seed = intOr(params.get('gseed'), fallback.geometry.seed);

  state.pattern.steps = decodePatternSteps(params.get('psteps'), fallback.pattern.steps);
  state.pattern.allowDescending = boolOr(params.get('pdesc'), fallback.pattern.allowDescending);
  state.pattern.startRange = {
    min: intOr(params.get('pmin'), fallback.pattern.startRange.min),
    max: intOr(params.get('pmax'), fallback.pattern.startRange.max),
  };
  state.pattern.termCount = intOr(params.get('pterms'), fallback.pattern.termCount);
  state.pattern.hiddenCount = intOr(params.get('phidden'), fallback.pattern.hiddenCount);
  state.pattern.count = intOr(params.get('pn'), fallback.pattern.count);
  state.pattern.avoidDuplicates = boolOr(params.get('pdup'), fallback.pattern.avoidDuplicates);
  state.pattern.seed = intOr(params.get('pseed'), fallback.pattern.seed);

  state.equation.operations = decodeEquationOperations(
    params.get('eops'),
    fallback.equation.operations,
  );
  state.equation.operandRange = {
    min: intOr(params.get('emin'), fallback.equation.operandRange.min),
    max: intOr(params.get('emax'), fallback.equation.operandRange.max),
  };
  state.equation.allowNegative = boolOr(params.get('eneg'), fallback.equation.allowNegative);
  state.equation.divisionRemainder = boolOr(
    params.get('erem'),
    fallback.equation.divisionRemainder,
  );
  state.equation.directions = decodeChoices(
    params.get('edir'),
    EQUATION_DIRECTIONS,
    fallback.equation.directions,
  );
  state.equation.wordDifficulty = decodeEquationWordDifficulty(
    params.get('ewd'),
    fallback.equation.wordDifficulty,
  );
  state.equation.count = intOr(params.get('en'), fallback.equation.count);
  state.equation.avoidDuplicates = boolOr(params.get('edup'), fallback.equation.avoidDuplicates);
  state.equation.seed = intOr(params.get('eseed'), fallback.equation.seed);

  state.measurement.quantities = decodeChoices(
    params.get('mq'),
    MEASUREMENT_QUANTITIES,
    fallback.measurement.quantities,
  );
  state.measurement.units = {
    length: decodeMeasurementUnits(
      'length',
      params.get('mulen'),
      fallback.measurement.units.length,
    ),
    mass: decodeMeasurementUnits('mass', params.get('mumass'), fallback.measurement.units.mass),
    volume: decodeMeasurementUnits(
      'volume',
      params.get('muvol'),
      fallback.measurement.units.volume,
    ),
    time: decodeMeasurementUnits('time', params.get('mutime'), fallback.measurement.units.time),
  };
  state.measurement.valueRange = {
    min: intOr(params.get('mmin'), fallback.measurement.valueRange.min),
    max: intOr(params.get('mmax'), fallback.measurement.valueRange.max),
  };
  state.measurement.count = intOr(params.get('mn'), fallback.measurement.count);
  state.measurement.avoidDuplicates = boolOr(
    params.get('mdup'),
    fallback.measurement.avoidDuplicates,
  );
  state.measurement.seed = intOr(params.get('mseed'), fallback.measurement.seed);

  state.decimal.operations = decodeDecimalOperations(
    params.get('dcops'),
    fallback.decimal.operations,
  );
  state.decimal.factors = decodeDecimalFactors(params.get('dcfactors'), fallback.decimal.factors);
  state.decimal.wholeRange = {
    min: intOr(params.get('dcmin'), fallback.decimal.wholeRange.min),
    max: intOr(params.get('dcmax'), fallback.decimal.wholeRange.max),
  };
  // Frånvarande 'dcallow' betyder PÅ (inte fallback-standardens AV) — en
  // länk delad innan denna inställning fanns kunde ge decimalsvar, och ska
  // fortsätta göra det (exakt samma blad), se
  // DecimalGeneratorConfig.allowDecimalAnswers.
  state.decimal.allowDecimalAnswers = boolOr(params.get('dcallow'), true);
  state.decimal.count = intOr(params.get('dcn'), fallback.decimal.count);
  state.decimal.avoidDuplicates = boolOr(params.get('dcdup'), fallback.decimal.avoidDuplicates);
  state.decimal.seed = intOr(params.get('dcseed'), fallback.decimal.seed);

  state.numberline.figures = decodeChoices(
    params.get('nlfig'),
    NUMBERLINE_FIGURES,
    fallback.numberline.figures,
  );
  state.numberline.operations = decodeNumberLineOperations(
    params.get('nlops'),
    fallback.numberline.operations,
  );
  state.numberline.lineMax = intOr(params.get('nlmax'), fallback.numberline.lineMax);
  state.numberline.operandRange = {
    min: intOr(params.get('nlmin'), fallback.numberline.operandRange.min),
    max: intOr(params.get('nlrmax'), fallback.numberline.operandRange.max),
  };
  state.numberline.allowNegative = boolOr(
    params.get('nlneg'),
    fallback.numberline.allowNegative ?? false,
  );
  state.numberline.count = intOr(params.get('nln'), fallback.numberline.count);
  state.numberline.avoidDuplicates = boolOr(
    params.get('nldup'),
    fallback.numberline.avoidDuplicates,
  );
  state.numberline.seed = intOr(params.get('nlseed'), fallback.numberline.seed);

  state.coordinate.directions = decodeChoices(
    params.get('codir'),
    COORDINATE_DIRECTIONS,
    fallback.coordinate.directions,
  );
  state.coordinate.quadrants = decodeCoordinateQuadrants(
    params.get('coquad'),
    fallback.coordinate.quadrants,
  );
  state.coordinate.gridMax = intOr(params.get('comax'), fallback.coordinate.gridMax);
  state.coordinate.count = intOr(params.get('con'), fallback.coordinate.count);
  state.coordinate.avoidDuplicates = boolOr(
    params.get('codup'),
    fallback.coordinate.avoidDuplicates,
  );
  state.coordinate.seed = intOr(params.get('coseed'), fallback.coordinate.seed);

  state.statistics.directions = decodeChoices(
    params.get('stdir'),
    STATISTICS_DIRECTIONS,
    fallback.statistics.directions,
  );
  state.statistics.valueRange = {
    min: intOr(params.get('stmin'), fallback.statistics.valueRange.min),
    max: intOr(params.get('stmax'), fallback.statistics.valueRange.max),
  };
  state.statistics.count = intOr(params.get('stn'), fallback.statistics.count);
  state.statistics.avoidDuplicates = boolOr(
    params.get('stdup'),
    fallback.statistics.avoidDuplicates,
  );
  state.statistics.seed = intOr(params.get('stseed'), fallback.statistics.seed);

  state.probability.directions = decodeChoices(
    params.get('pbdir'),
    PROBABILITY_DIRECTIONS,
    fallback.probability.directions,
  );
  state.probability.valueRange = {
    min: intOr(params.get('pbmin'), fallback.probability.valueRange.min),
    max: intOr(params.get('pbmax'), fallback.probability.valueRange.max),
  };
  state.probability.count = intOr(params.get('pbn'), fallback.probability.count);
  state.probability.avoidDuplicates = boolOr(
    params.get('pbdup'),
    fallback.probability.avoidDuplicates,
  );
  state.probability.seed = intOr(params.get('pbseed'), fallback.probability.seed);

  state.graphs.kinds = decodeChoices(params.get('grkind'), GRAPHS_KINDS, fallback.graphs.kinds);
  state.graphs.directions = decodeChoices(
    params.get('grdir'),
    GRAPHS_DIRECTIONS,
    fallback.graphs.directions,
  );
  state.graphs.count = intOr(params.get('grn'), fallback.graphs.count);
  state.graphs.avoidDuplicates = boolOr(params.get('grdup'), fallback.graphs.avoidDuplicates);
  state.graphs.seed = intOr(params.get('grseed'), fallback.graphs.seed);

  return state;
}

function decodeCoordinateQuadrants(
  raw: string | null,
  fallback: CoordinateQuadrants,
): CoordinateQuadrants {
  return raw !== null && (COORDINATE_QUADRANTS as readonly string[]).includes(raw)
    ? (raw as CoordinateQuadrants)
    : fallback;
}

/**
 * Instruktionstexten är fri text, så nästan vad som helst är ett giltigt
 * värde — utom de två strängar som bara kan ha uppstått av misstag.
 * `params.set('instr', undefined)` skriver den bokstavliga texten
 * "undefined" i URL:en, vilket hände för tillstånd sparade innan fältet
 * fanns (se normalizeState i state/storage.ts). Själva orsaken är åtgärdad,
 * men länkar som redan delats under tiden ska inte skriva ut "undefined" som
 * instruktion på bladet — de städas därför upp här vid inläsning.
 */
function decodeInstructions(raw: string | null, fallback: string): string {
  if (raw === null) return fallback;
  return raw === 'undefined' || raw === 'null' ? '' : raw;
}

function decodeSheetType(raw: string | null, fallback: SheetType): SheetType {
  return raw !== null && (SHEET_TYPES as readonly string[]).includes(raw)
    ? (raw as SheetType)
    : fallback;
}

/** Kommaseparerad lista av ikryssade minutgrupper, t.ex. "hour,half". En tom
 * eller helt ogiltig lista faller tillbaka i sin helhet, precis som övriga
 * fält — annars skulle en manipulerad länk kunna ge en klockuppgift utan
 * någon giltig minutgrupp alls. */
function decodeClockSteps(raw: string | null, fallback: ClockStep[]): ClockStep[] {
  if (raw === null) return fallback;
  const steps = raw
    .split(',')
    .filter((part): part is ClockStep => (CLOCK_STEPS as readonly string[]).includes(part));
  return steps.length > 0 ? steps : fallback;
}

/**
 * Kommaseparerad lista av valda uppgiftstyper (t.ex. `fdir=identify,shade`).
 * Äldre länkar har ett enda värde, eller 'mixed' som betyder `mixedMeaning`
 * (som standard alla) — båda tolkas här så att de ger exakt samma blad som
 * förut. Okända värden ignoreras; blir inget kvar används fallback.
 */
export function decodeChoices<T extends string>(
  raw: string | null,
  all: readonly T[],
  fallback: T[],
  mixedMeaning: readonly T[] = all,
): T[] {
  if (raw === null) return fallback;
  const parts = raw.split(',').map((part) => part.trim());
  if (parts.includes('mixed')) return [...mixedMeaning];
  const selected = all.filter((value) => parts.includes(value));
  return selected.length > 0 ? selected : fallback;
}

function decodeEquationWordDifficulty(
  raw: string | null,
  fallback: EquationWordDifficulty,
): EquationWordDifficulty {
  return raw !== null && (EQUATION_WORD_DIFFICULTIES as readonly string[]).includes(raw)
    ? (raw as EquationWordDifficulty)
    : fallback;
}

/** Kommaseparerad lista av ikryssade nämnare, samma princip som decodeClockSteps. */
function decodeFractionOpLevel(raw: string | null, fallback: FractionOpLevel): FractionOpLevel {
  return raw !== null && (FRACTION_OP_LEVELS as readonly string[]).includes(raw)
    ? (raw as FractionOpLevel)
    : fallback;
}

function decodeFractionDenominators(raw: string | null, fallback: number[]): number[] {
  if (raw === null) return fallback;
  const denominators = raw
    .split(',')
    .map((part) => Number(part))
    .filter((n) => FRACTION_DENOMINATORS.includes(n));
  return denominators.length > 0 ? denominators : fallback;
}

/** Kommaseparerad lista av ikryssade enheter för en storhet, samma princip
 * som decodeFractionDenominators — en tom eller helt ogiltig lista faller
 * tillbaka i sin helhet, eftersom en storhet med färre än två enheter inte
 * kan bilda något enhetspar (se resolveUsableQuantities i
 * core/measurement.ts). */
function decodeMeasurementUnits(
  quantity: MeasurementQuantity,
  raw: string | null,
  fallback: string[],
): string[] {
  if (raw === null) return fallback;
  const allowed = MEASUREMENT_UNITS[quantity];
  const units = raw.split(',').filter((symbol) => allowed.includes(symbol));
  return units.length >= 2 ? units : fallback;
}

/** Kommaseparerad lista av ikryssade räknesätt för decimaltalsblad ("mul,div"),
 * samma princip som decodeEquationOperations. */
function decodeDecimalOperations(
  raw: string | null,
  fallback: Record<DecimalOperation, boolean>,
): Record<DecimalOperation, boolean> {
  if (raw === null) return fallback;
  const enabled = new Set(
    raw.split(',').filter((part): part is DecimalOperation => part === 'mul' || part === 'div'),
  );
  if (enabled.size === 0) return fallback;
  return { mul: enabled.has('mul'), div: enabled.has('div') };
}

/** Kommaseparerad lista av ikryssade decimalfaktorer (t.ex. "0.25,0.5"),
 * samma princip som decodeFractionDenominators. */
function decodeDecimalFactors(raw: string | null, fallback: number[]): number[] {
  if (raw === null) return fallback;
  const allowed = DECIMAL_FACTORS.map((f) => f.value);
  const factors = raw
    .split(',')
    .map((part) => Number(part))
    .filter((n) => allowed.includes(n));
  return factors.length > 0 ? factors : fallback;
}

/** Kommaseparerad lista av ikryssade räknesätt för tallinje-/hundrutablad
 * ("add,sub"), samma princip som decodeDecimalOperations. */
function decodeNumberLineOperations(
  raw: string | null,
  fallback: { add: boolean; sub: boolean },
): { add: boolean; sub: boolean } {
  if (raw === null) return fallback;
  const enabled = new Set(
    raw.split(',').filter((part): part is 'add' | 'sub' => part === 'add' || part === 'sub'),
  );
  if (enabled.size === 0) return fallback;
  return { add: enabled.has('add'), sub: enabled.has('sub') };
}

/** Kommaseparerad lista av ikryssade steg, samma princip som
 * decodeClockSteps/decodeFractionDenominators — men utan en fast
 * whitelist, eftersom steg är fritt valda positiva heltal (inte ett
 * begränsat urval som minutgrupper eller nämnare). */
function decodePatternSteps(raw: string | null, fallback: number[]): number[] {
  if (raw === null) return fallback;
  const steps = raw
    .split(',')
    .map((part) => Number(part))
    .filter((n) => Number.isFinite(n) && n > 0);
  return steps.length > 0 ? steps : fallback;
}

/** Kommaseparerad lista av ikryssade räknesätt för ekvationsblad, t.ex.
 * "add,sub" — en tom eller helt ogiltig lista faller tillbaka i sin helhet,
 * samma princip som decodeClockSteps. */
function decodeEquationOperations(
  raw: string | null,
  fallback: Record<Operation, boolean>,
): Record<Operation, boolean> {
  if (raw === null) return fallback;
  const enabled = new Set(
    raw
      .split(',')
      .filter((part): part is Operation => (OPERATION_KEYS as readonly string[]).includes(part)),
  );
  if (enabled.size === 0) return fallback;
  return {
    add: enabled.has('add'),
    sub: enabled.has('sub'),
    mul: enabled.has('mul'),
    div: enabled.has('div'),
  };
}

function encodeOperation(key: Operation, cfg: OperationConfig): string {
  const parts = [String(cfg.operandRange.min), String(cfg.operandRange.max)];
  switch (key) {
    case 'sub':
      parts.push(boolStr(cfg.noNegative ?? false));
      break;
    case 'mul':
      parts.push(cfg.tables && cfg.tables.length > 0 ? cfg.tables.join(',') : '');
      break;
    case 'div':
      parts.push(boolStr(cfg.allowRemainder ?? false));
      break;
    case 'add':
      parts.push('');
      break;
  }
  // Alltid sist, oavsett räknesätt, så indexplatsen är förutsägbar vid
  // avkodning. Talen separeras med "," snarare än ":" (som redan används
  // mellan hela delarna ovan) eftersom ett negativt gräns-tal annars skulle
  // ge ett extra "-"-tecken som kolliderar med separatorn.
  parts.push(cfg.resultRange ? `${cfg.resultRange.min},${cfg.resultRange.max}` : '');
  // Sist av alla, efter resultRange — samma "alltid sist"-princip, så en
  // äldre länk utan detta fält (avkodas som undefined) faller tillbaka till
  // false i decodeOperation, se boolOr.
  parts.push(boolStr(cfg.avoidTenCrossing ?? false));
  return parts.join(':');
}

function decodeOperation(key: Operation, raw: string, fallback: OperationConfig): OperationConfig {
  const [rawMin, rawMax, rawExtra, rawResultRange, rawAvoidTenCrossing] = raw.split(':');
  const min = numberOr(rawMin, fallback.operandRange.min);
  const max = numberOr(rawMax, fallback.operandRange.max);
  const cfg: OperationConfig = { enabled: true, operandRange: { min, max } };

  switch (key) {
    case 'sub':
      cfg.noNegative = boolOr(rawExtra, false);
      break;
    case 'mul': {
      const tables = (rawExtra ?? '')
        .split(',')
        .map((part) => Number(part.trim()))
        .filter((n) => Number.isFinite(n) && n > 0);
      cfg.tables = tables.length > 0 ? tables : undefined;
      break;
    }
    case 'div':
      cfg.allowRemainder = boolOr(rawExtra, false);
      break;
    case 'add':
      break;
  }

  // Bara addition/subtraktion har ett meningsfullt avoidTenCrossing (se
  // types.ts) — och sätts, precis som tables/resultRange, bara EXPLICIT när
  // den är påslagen. Annars lämnas fältet odefinierat (i stället för ett
  // explicit `false`) så att en avkodad standardkonfiguration blir exakt
  // likadan som originalet, se urlState.test.ts.
  if ((key === 'add' || key === 'sub') && boolOr(rawAvoidTenCrossing, false)) {
    cfg.avoidTenCrossing = true;
  }
  cfg.resultRange = decodeResultRange(rawResultRange);
  return cfg;
}

function decodeResultRange(raw: string | undefined): Range | undefined {
  if (!raw) return undefined;
  const [minRaw, maxRaw] = raw.split(',');
  const min = Number(minRaw);
  const max = Number(maxRaw);
  return Number.isFinite(min) && Number.isFinite(max) ? { min, max } : undefined;
}

function disabledOperation(fallback: OperationConfig): OperationConfig {
  return { ...fallback, enabled: false };
}

function decodeColumns(raw: string | null, fallback: number | 'auto'): number | 'auto' {
  if (raw === null) return fallback;
  if (raw === 'auto') return 'auto';
  const n = Number(raw);
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : fallback;
}

function decodeAnswerStyle(raw: string | null, fallback: AnswerStyle): AnswerStyle {
  return raw !== null && (ANSWER_STYLES as readonly string[]).includes(raw)
    ? (raw as AnswerStyle)
    : fallback;
}

function decodeDocumentLayout(raw: string | null, fallback: DocumentLayout): DocumentLayout {
  return raw !== null && (DOCUMENT_LAYOUTS as readonly string[]).includes(raw)
    ? (raw as DocumentLayout)
    : fallback;
}

function boolStr(value: boolean): string {
  return value ? '1' : '0';
}

function boolOr(raw: string | null | undefined, fallback: boolean): boolean {
  if (raw === '1') return true;
  if (raw === '0') return false;
  return fallback;
}

function numberOr(raw: string | undefined, fallback: number): number {
  const n = Number(raw);
  return raw !== undefined && Number.isFinite(n) ? n : fallback;
}

function intOr(raw: string | null, fallback: number): number {
  if (raw === null) return fallback;
  const n = Number(raw);
  return Number.isFinite(n) ? Math.floor(n) : fallback;
}
