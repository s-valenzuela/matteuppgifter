import { DECIMAL_FACTORS } from '../core/decimals';
import { FRACTION_DENOMINATORS } from '../core/fractions';
import { MEASUREMENT_UNITS } from '../core/measurement';
import type {
  AnswerStyle,
  ClockDirectionMode,
  ClockStep,
  DecimalOperation,
  DocumentLayout,
  EquationDirection,
  EquationWordDifficulty,
  FractionDirectionMode,
  FractionShapeMode,
  GeometryMeasureMode,
  GeometryShapeMode,
  MeasurementQuantity,
  MeasurementQuantityMode,
  Operation,
  OperationConfig,
  Range,
  SheetType,
} from '../types';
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
];
const CLOCK_STEPS: readonly ClockStep[] = ['hour', 'half', 'quarter', 'five'];
const CLOCK_DIRECTIONS: readonly ClockDirectionMode[] = [
  'read',
  'draw',
  'digital',
  'digitalDraw',
  'mixed',
];
const EQUATION_DIRECTIONS: readonly EquationDirection[] = ['symbolic', 'word'];
const EQUATION_WORD_DIFFICULTIES: readonly EquationWordDifficulty[] = ['easy', 'medium', 'hard'];
const GEOMETRY_SHAPES: readonly GeometryShapeMode[] = ['rectangle', 'triangle', 'circle', 'mixed'];
const GEOMETRY_MEASURES: readonly GeometryMeasureMode[] = ['area', 'perimeter', 'mixed'];
const FRACTION_SHAPES: readonly FractionShapeMode[] = ['circle', 'bar', 'mixed'];
const FRACTION_DIRECTIONS: readonly FractionDirectionMode[] = [
  'identify',
  'shade',
  'identifyPercent',
  'toPercent',
  'mixed',
];
const MEASUREMENT_QUANTITY_MODES: readonly MeasurementQuantityMode[] = [
  'length',
  'mass',
  'volume',
  'time',
  'mixed',
];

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
  params.set('cdir', state.clock.direction);
  params.set('cnum', boolStr(state.clock.showNumerals));
  params.set('cticks', boolStr(state.clock.showMinuteTicks));
  params.set('cn', String(state.clock.count));
  params.set('cdup', boolStr(state.clock.avoidDuplicates));
  params.set('cseed', String(state.clock.seed));

  params.set('fdenom', state.fraction.denominators.join(','));
  params.set('fshape', state.fraction.shape);
  params.set('fdir', state.fraction.direction);
  params.set('fpct', boolStr(state.fraction.showPercent));
  params.set('fn', String(state.fraction.count));
  params.set('fdup', boolStr(state.fraction.avoidDuplicates));
  params.set('fseed', String(state.fraction.seed));

  params.set('gshape', state.geometry.shape);
  params.set('gmeasure', state.geometry.measure);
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
  params.set('edir', state.equation.direction);
  params.set('ewd', state.equation.wordDifficulty);
  params.set('en', String(state.equation.count));
  params.set('edup', boolStr(state.equation.avoidDuplicates));
  params.set('eseed', String(state.equation.seed));

  params.set('mq', state.measurement.quantity);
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
  params.set('dcn', String(state.decimal.count));
  params.set('dcdup', boolStr(state.decimal.avoidDuplicates));
  params.set('dcseed', String(state.decimal.seed));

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
  state.clock.direction = decodeClockDirection(params.get('cdir'), fallback.clock.direction);
  state.clock.showNumerals = boolOr(params.get('cnum'), fallback.clock.showNumerals);
  state.clock.showMinuteTicks = boolOr(params.get('cticks'), fallback.clock.showMinuteTicks);
  state.clock.count = intOr(params.get('cn'), fallback.clock.count);
  state.clock.avoidDuplicates = boolOr(params.get('cdup'), fallback.clock.avoidDuplicates);
  state.clock.seed = intOr(params.get('cseed'), fallback.clock.seed);

  state.fraction.denominators = decodeFractionDenominators(
    params.get('fdenom'),
    fallback.fraction.denominators,
  );
  state.fraction.shape = decodeFractionShape(params.get('fshape'), fallback.fraction.shape);
  state.fraction.direction = decodeFractionDirection(
    params.get('fdir'),
    fallback.fraction.direction,
  );
  state.fraction.showPercent = boolOr(params.get('fpct'), fallback.fraction.showPercent);
  state.fraction.count = intOr(params.get('fn'), fallback.fraction.count);
  state.fraction.avoidDuplicates = boolOr(params.get('fdup'), fallback.fraction.avoidDuplicates);
  state.fraction.seed = intOr(params.get('fseed'), fallback.fraction.seed);

  state.geometry.shape = decodeGeometryShape(params.get('gshape'), fallback.geometry.shape);
  state.geometry.measure = decodeGeometryMeasure(params.get('gmeasure'), fallback.geometry.measure);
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
  state.equation.direction = decodeEquationDirection(
    params.get('edir'),
    fallback.equation.direction,
  );
  state.equation.wordDifficulty = decodeEquationWordDifficulty(
    params.get('ewd'),
    fallback.equation.wordDifficulty,
  );
  state.equation.count = intOr(params.get('en'), fallback.equation.count);
  state.equation.avoidDuplicates = boolOr(params.get('edup'), fallback.equation.avoidDuplicates);
  state.equation.seed = intOr(params.get('eseed'), fallback.equation.seed);

  state.measurement.quantity = decodeMeasurementQuantity(
    params.get('mq'),
    fallback.measurement.quantity,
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
  state.decimal.count = intOr(params.get('dcn'), fallback.decimal.count);
  state.decimal.avoidDuplicates = boolOr(params.get('dcdup'), fallback.decimal.avoidDuplicates);
  state.decimal.seed = intOr(params.get('dcseed'), fallback.decimal.seed);

  return state;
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

function decodeEquationDirection(
  raw: string | null,
  fallback: EquationDirection,
): EquationDirection {
  return raw !== null && (EQUATION_DIRECTIONS as readonly string[]).includes(raw)
    ? (raw as EquationDirection)
    : fallback;
}

function decodeEquationWordDifficulty(
  raw: string | null,
  fallback: EquationWordDifficulty,
): EquationWordDifficulty {
  return raw !== null && (EQUATION_WORD_DIFFICULTIES as readonly string[]).includes(raw)
    ? (raw as EquationWordDifficulty)
    : fallback;
}

function decodeClockDirection(
  raw: string | null,
  fallback: ClockDirectionMode,
): ClockDirectionMode {
  return raw !== null && (CLOCK_DIRECTIONS as readonly string[]).includes(raw)
    ? (raw as ClockDirectionMode)
    : fallback;
}

/** Kommaseparerad lista av ikryssade nämnare, samma princip som decodeClockSteps. */
function decodeFractionDenominators(raw: string | null, fallback: number[]): number[] {
  if (raw === null) return fallback;
  const denominators = raw
    .split(',')
    .map((part) => Number(part))
    .filter((n) => FRACTION_DENOMINATORS.includes(n));
  return denominators.length > 0 ? denominators : fallback;
}

function decodeFractionShape(raw: string | null, fallback: FractionShapeMode): FractionShapeMode {
  return raw !== null && (FRACTION_SHAPES as readonly string[]).includes(raw)
    ? (raw as FractionShapeMode)
    : fallback;
}

function decodeFractionDirection(
  raw: string | null,
  fallback: FractionDirectionMode,
): FractionDirectionMode {
  return raw !== null && (FRACTION_DIRECTIONS as readonly string[]).includes(raw)
    ? (raw as FractionDirectionMode)
    : fallback;
}

function decodeGeometryShape(raw: string | null, fallback: GeometryShapeMode): GeometryShapeMode {
  return raw !== null && (GEOMETRY_SHAPES as readonly string[]).includes(raw)
    ? (raw as GeometryShapeMode)
    : fallback;
}

function decodeGeometryMeasure(
  raw: string | null,
  fallback: GeometryMeasureMode,
): GeometryMeasureMode {
  return raw !== null && (GEOMETRY_MEASURES as readonly string[]).includes(raw)
    ? (raw as GeometryMeasureMode)
    : fallback;
}

function decodeMeasurementQuantity(
  raw: string | null,
  fallback: MeasurementQuantityMode,
): MeasurementQuantityMode {
  return raw !== null && (MEASUREMENT_QUANTITY_MODES as readonly string[]).includes(raw)
    ? (raw as MeasurementQuantityMode)
    : fallback;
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
