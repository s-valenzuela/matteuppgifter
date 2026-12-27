import { CLOCK_DIRECTIONS } from '../core/clock';
import { COORDINATE_DIRECTIONS, GRID_MAX_OPTIONS } from '../core/coordinates';
import { DECIMAL_FACTORS } from '../core/decimals';
import { EQUATION_DIRECTIONS } from '../core/equations';
import { FRACTION_DENOMINATORS, FRACTION_DIRECTIONS, FRACTION_SHAPES } from '../core/fractions';
import { GEOMETRY_MEASURES, GEOMETRY_SHAPES } from '../core/geometry';
import { MEASUREMENT_QUANTITIES, MEASUREMENT_UNITS } from '../core/measurement';
import { LINE_MAX_OPTIONS } from '../core/numberline';
import { STATISTICS_DIRECTIONS } from '../core/statistics';
import { PROBABILITY_DIRECTIONS } from '../core/probability';
import type {
  AnswerStyle,
  ClockDirection,
  ClockStep,
  CoordinateDirection,
  CoordinateQuadrants,
  DecimalOperation,
  DocumentLayout,
  EquationDirection,
  FractionDirection,
  FractionShape,
  GeometryMeasure,
  GeometryShape,
  MeasurementQuantity,
  NumberLineFigure,
  Operation,
  ProbabilityDirection,
  SheetType,
  StatisticsDirection,
} from '../types';
import { applyLevel, detectLevel, LEVEL_LABELS, LEVELS, levelHint } from './levels';
import {
  computeDefaultInstructions,
  computeDefaultTitle,
  SHEET_TYPE_LABELS,
  type AppState,
} from './state';

const OPERATION_LABELS: Record<Operation, string> = {
  add: 'Addition (+)',
  sub: 'Subtraktion (−)',
  mul: 'Multiplikation (×)',
  div: 'Division (÷)',
};

const EQUATION_DIRECTION_LABELS: Record<EquationDirection, string> = {
  symbolic: 'Symboler (x + 5 = 12)',
  word: 'Textuppgift',
};

const OPERATION_SYMBOLS: Record<Operation, string> = {
  add: '+',
  sub: '−',
  mul: '×',
  div: '÷',
};

const SHEET_TYPES = Object.keys(SHEET_TYPE_LABELS) as SheetType[];

/** Rubriken på bladtypens egna extraval under "Fler inställningar". */
const MORE_TYPE_LABELS: Record<SheetType, string> = {
  arithmetic: 'Fler val för räkna',
  clock: 'Fler val för klockan',
  fraction: 'Fler val för bråk',
  geometry: 'Fler val för geometri',
  pattern: 'Fler val för talmönster',
  equation: 'Fler val för ekvationer',
  measurement: 'Fler val för mätning',
  decimal: 'Fler val för decimaltal',
  numberline: 'Fler val för tallinje och hundraruta',
  coordinate: 'Fler val för koordinatsystem',
  statistics: 'Fler val för statistik',
  probability: 'Fler val för sannolikhet',
  graphs: 'Fler val för grafer',
};

const OPERATION_KEYS: readonly Operation[] = ['add', 'sub', 'mul', 'div'];

const CLOCK_STEP_KEYS: readonly ClockStep[] = ['hour', 'half', 'quarter', 'five'];

const CLOCK_STEP_LABELS: Record<ClockStep, string> = {
  hour: 'Hel timme (:00)',
  half: 'Halv (:30)',
  quarter: 'Kvart (:15, :45)',
  five: 'Fem minuter (:05, :10, :20, :25, :35, :40, :50, :55)',
};

const CLOCK_DIRECTION_LABELS: Record<ClockDirection, string> = {
  read: 'Läs av klockan (skriv tiden i ord)',
  draw: 'Rita visarna (given tid i ord)',
  digital: 'Läs av klockan (skriv tiden digitalt, t.ex. 06:30)',
  digitalDraw: 'Rita visarna (given tid digitalt, t.ex. 06:30)',
};

const FRACTION_SHAPE_LABELS: Record<FractionShape, string> = {
  circle: 'Cirkel (tårtbit)',
  bar: 'Stapel',
};

const FRACTION_DIRECTION_LABELS: Record<FractionDirection, string> = {
  identify: 'Läs av figuren (skriv bråket)',
  shade: 'Färglägg figuren (givet bråk)',
  identifyPercent: 'Läs av figuren (skriv procent)',
  toPercent: 'Bråk till procent (utan figur, för äldre elever)',
  ofNumber: 'Bråkdel av tal (t.ex. 2/5 av 240, utan figur)',
  percentOfNumber: 'Procent av tal (t.ex. 20 % av 150, utan figur)',
  addSub: 'Addition/subtraktion av bråk (t.ex. 1/2 + 1/4, utan figur)',
};

const GEOMETRY_SHAPE_LABELS: Record<GeometryShape, string> = {
  rectangle: 'Rektangel',
  triangle: 'Triangel',
  circle: 'Cirkel',
  angle: 'Vinkel',
};

const GEOMETRY_MEASURE_LABELS: Record<GeometryMeasure, string> = {
  area: 'Area',
  perimeter: 'Omkrets',
  angle: 'Mät vinkel',
  angleSum: 'Vinkelsumma (triangel)',
};

/** Kryssbara steg för mönsterblad — ett urval, inte en uttömmande lista:
 * PatternGeneratorConfig.steps är fria positiva heltal, se types.ts. */
const PATTERN_STEP_OPTIONS: readonly number[] = [1, 2, 3, 5, 10];

const MEASUREMENT_QUANTITY_LABELS: Record<MeasurementQuantity, string> = {
  length: 'Längd (mm/cm/dm/m/km)',
  mass: 'Massa (g/hg/kg)',
  volume: 'Volym (ml/cl/dl/l)',
  time: 'Tid (s/min/h)',
};

/** Kort etikett per storhet, till enhetskryssrutornas rubrik — till skillnad
 * från MEASUREMENT_QUANTITY_LABELS (som räknar upp enheterna i klartext,
 * meningsfullt när enheterna INTE går att kryssa i/ur) behövs bara namnet
 * här eftersom kryssrutorna nedanför redan visar exakt vilka enheter som
 * finns. */
const MEASUREMENT_QUANTITY_SHORT_LABELS: Record<MeasurementQuantity, string> = {
  length: 'Längd',
  mass: 'Massa',
  volume: 'Volym',
  time: 'Tid',
};

const DECIMAL_OPERATION_KEYS: readonly DecimalOperation[] = ['mul', 'div'];

/** Rubrik per kryssrutegrupp för decimalfaktorerna, se DECIMAL_FACTORS i
 * core/decimals.ts. */
const DECIMAL_FACTOR_GROUP_LABELS: Record<'tenths' | 'fraction', string> = {
  tenths: 'Tiondelar och hundradelar',
  fraction: 'Bråkbekanta decimaltal',
};

/** Ett decimalfaktorvärde (t.ex. 0.25) duger inte rakt av i ett CSS-id — en
 * punkt inleder en klasselektor och gör `#decimal-factor-0.25` till en
 * ogiltig selektor för querySelector. "_" ersätter punkten här (bara i
 * ID:t, aldrig i det lagrade/visade värdet). */
function factorId(value: number): string {
  return String(value).replace('.', '_');
}

const NUMBERLINE_FIGURE_LABELS: Record<NumberLineFigure, string> = {
  line: 'Tallinje',
  chart: 'Hundraruta',
};

/** Räknesätten på tallinje-/hundrutabladet, samma OPERATION_LABELS-texter
 * som räknesättsbladet men bara addition/subtraktion — se
 * NumberLineGeneratorConfig.operations. */
const NUMBERLINE_OPERATION_KEYS: readonly ('add' | 'sub')[] = ['add', 'sub'];

/** Tallinjens valbara längder i formuläret, se LINE_MAX_OPTIONS i core/numberline.ts. */
const NUMBERLINE_LINE_MAX_OPTIONS: readonly number[] = LINE_MAX_OPTIONS;

const COORDINATE_DIRECTION_LABELS: Record<CoordinateDirection, string> = {
  read: 'Läs av punkten (skriv koordinaterna)',
  plot: 'Sätt ut punkten (givna koordinater)',
};

const COORDINATE_QUADRANT_LABELS: Record<CoordinateQuadrants, string> = {
  first: 'Bara positiva tal',
  four: 'Alla fyra kvadranterna (även negativa tal)',
};

/** Rutnätets valbara storlekar i formuläret, se GRID_MAX_OPTIONS i core/coordinates.ts. */
const COORDINATE_GRID_MAX_OPTIONS: readonly number[] = GRID_MAX_OPTIONS;

const STATISTICS_DIRECTION_LABELS: Record<StatisticsDirection, string> = {
  mean: 'Medelvärde (lista med tal)',
  median: 'Median (lista med tal)',
  mode: 'Typvärde (lista med tal)',
  table: 'Tabell (kategorier och antal)',
  diagram: 'Stapeldiagram',
};

const PROBABILITY_DIRECTION_LABELS: Record<ProbabilityDirection, string> = {
  dice: 'Tärning',
  bag: 'Påse med kulor',
  spinner: 'Lyckohjul',
  combinatorics: 'Kombinatorik (hur många kombinationer)',
};

// Feather-ikon (MIT), inbäddad som inline-SVG istället för en extern ikonfil
// eftersom appen inte har några andra tillgångar att ladda in.
const EDIT_ICON_SVG = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" width="14" height="14" aria-hidden="true" focusable="false"><path d="M17 3a2.828 2.828 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5L17 3z"></path></svg>`;

export interface FormController {
  getState(): AppState;
  onChange(listener: (state: AppState) => void): void;
  setState(next: AppState): void;
  /** Slumpar en ny seed. Knappen som utlöser det här sitter bland de andra
   * handlingsknapparna (Ladda ner, Skriv ut, ...) i main.ts, inte i formuläret
   * själv, men logiken hör hemma här tillsammans med resten av seed-hanteringen. */
  randomizeSeed(): void;
}

export function mountForm(container: HTMLElement, initialState: AppState): FormController {
  container.innerHTML = renderTemplate();

  let state = initialState;
  const listeners: Array<(state: AppState) => void> = [];
  const choiceGroupRefreshers: Array<() => void> = [];

  const sheetTypeEl = q<HTMLSelectElement>(container, '#sheet-type');
  const levelButtons = new Map(
    LEVELS.map((level) => [level, q<HTMLButtonElement>(container, `#level-${level}`)]),
  );
  const levelHintEl = q<HTMLElement>(container, '#level-hint');
  const basicSections = new Map(
    SHEET_TYPES.map((type) => [type, q<HTMLElement>(container, `#basic-${type}`)]),
  );
  const moreTypeSummary = q<HTMLElement>(container, '#more-type-summary');

  const operationsSection = q<HTMLElement>(container, '#operations-section');
  const layoutField = q<HTMLElement>(container, '#layout-field');
  const columnsField = q<HTMLElement>(container, '#columns-field');
  const missingNumberField = q<HTMLElement>(container, '#missingNumber-field');
  const shuffleField = q<HTMLElement>(container, '#shuffle-field');
  const clockSection = q<HTMLElement>(container, '#clock-section');
  const fractionSection = q<HTMLElement>(container, '#fraction-section');
  const geometrySection = q<HTMLElement>(container, '#geometry-section');
  const patternSection = q<HTMLElement>(container, '#pattern-section');
  const equationSection = q<HTMLElement>(container, '#equation-section');
  const measurementSection = q<HTMLElement>(container, '#measurement-section');
  const decimalSection = q<HTMLElement>(container, '#decimal-section');
  const numberLineSection = q<HTMLElement>(container, '#numberline-section');
  const coordinateSection = q<HTMLElement>(container, '#coordinate-section');
  const statisticsSection = q<HTMLElement>(container, '#statistics-section');
  const probabilitySection = q<HTMLElement>(container, '#probability-section');

  const basicOpButtons = new Map(
    OPERATION_KEYS.map((key) => [key, q<HTMLButtonElement>(container, `#basic-op-${key}`)]),
  );
  const tenCrossingField = q<HTMLElement>(container, '#tenCrossing-field');
  const tenCrossingEl = q<HTMLInputElement>(container, '#avoidTenCrossing');
  const operationEls = new Map(
    OPERATION_KEYS.map((key) => [
      key,
      {
        card: q<HTMLElement>(container, `#op-${key}-card`),
        min: q<HTMLInputElement>(container, `#op-${key}-min`),
        max: q<HTMLInputElement>(container, `#op-${key}-max`),
        resultMin: q<HTMLInputElement>(container, `#op-${key}-resultMin`),
        resultMax: q<HTMLInputElement>(container, `#op-${key}-resultMax`),
      },
    ]),
  );

  const subNoNegative = q<HTMLInputElement>(container, '#op-sub-noNegative');
  const mulTables = q<HTMLInputElement>(container, '#op-mul-tables');
  const divAllowRemainder = q<HTMLInputElement>(container, '#op-div-allowRemainder');

  const clockStepEls = new Map(
    CLOCK_STEP_KEYS.map((key) => [key, q<HTMLInputElement>(container, `#clock-step-${key}`)]),
  );
  const clockShowNumeralsEl = q<HTMLInputElement>(container, '#clock-showNumerals');
  const clockShowMinuteTicksEl = q<HTMLInputElement>(container, '#clock-showMinuteTicks');

  const fractionDenominatorEls = new Map(
    FRACTION_DENOMINATORS.map((d) => [d, q<HTMLInputElement>(container, `#fraction-denom-${d}`)]),
  );
  const fractionShapeField = q<HTMLElement>(container, '#fraction-shape-field');
  const fractionShowPercentField = q<HTMLElement>(container, '#fraction-showPercent-field');
  const fractionShowPercentEl = q<HTMLInputElement>(container, '#fraction-showPercent');

  const geometryMinEl = q<HTMLInputElement>(container, '#geometry-min');
  const geometryMaxEl = q<HTMLInputElement>(container, '#geometry-max');
  const geometryShowUnitsEl = q<HTMLInputElement>(container, '#geometry-showUnits');

  const patternStepEls = new Map(
    PATTERN_STEP_OPTIONS.map((step) => [
      step,
      q<HTMLInputElement>(container, `#pattern-step-${step}`),
    ]),
  );
  const patternDescendingEl = q<HTMLInputElement>(container, '#pattern-descending');
  const patternMinEl = q<HTMLInputElement>(container, '#pattern-min');
  const patternMaxEl = q<HTMLInputElement>(container, '#pattern-max');
  const patternTermCountEl = q<HTMLInputElement>(container, '#pattern-termCount');
  const patternHiddenCountEl = q<HTMLInputElement>(container, '#pattern-hiddenCount');

  const equationOperationEls = new Map(
    OPERATION_KEYS.map((key) => [key, q<HTMLInputElement>(container, `#equation-op-${key}`)]),
  );
  const equationMinEl = q<HTMLInputElement>(container, '#equation-min');
  const equationMaxEl = q<HTMLInputElement>(container, '#equation-max');
  const equationAllowNegativeField = q<HTMLElement>(container, '#equation-allowNegative-field');
  const equationAllowNegativeEl = q<HTMLInputElement>(container, '#equation-allowNegative');
  const equationDivisionRemainderEl = q<HTMLInputElement>(
    container,
    '#equation-divisionRemainder',
  );
  const equationDirectionField = q<HTMLElement>(container, '#equation-direction-field');

  const measurementMinEl = q<HTMLInputElement>(container, '#measurement-min');
  const measurementMaxEl = q<HTMLInputElement>(container, '#measurement-max');
  const measurementUnitFields = new Map(
    MEASUREMENT_QUANTITIES.map((quantity) => [
      quantity,
      q<HTMLElement>(container, `#measurement-units-${quantity}`),
    ]),
  );
  const measurementUnitEls = new Map(
    MEASUREMENT_QUANTITIES.map((quantity) => [
      quantity,
      new Map(
        MEASUREMENT_UNITS[quantity].map((symbol) => [
          symbol,
          q<HTMLInputElement>(container, `#measurement-unit-${quantity}-${symbol}`),
        ]),
      ),
    ]),
  );

  const decimalOperationEls = new Map(
    DECIMAL_OPERATION_KEYS.map((key) => [
      key,
      q<HTMLInputElement>(container, `#decimal-op-${key}`),
    ]),
  );
  const decimalFactorEls = new Map(
    DECIMAL_FACTORS.map((factor) => [
      factor.value,
      q<HTMLInputElement>(container, `#decimal-factor-${factorId(factor.value)}`),
    ]),
  );
  const decimalMinEl = q<HTMLInputElement>(container, '#decimal-min');
  const decimalMaxEl = q<HTMLInputElement>(container, '#decimal-max');
  const decimalAllowDecimalAnswersEl = q<HTMLInputElement>(
    container,
    '#decimal-allowDecimalAnswers',
  );

  const numberLineOperationEls = new Map(
    NUMBERLINE_OPERATION_KEYS.map((key) => [
      key,
      q<HTMLInputElement>(container, `#numberline-op-${key}`),
    ]),
  );
  const numberLineLineMaxEl = q<HTMLSelectElement>(container, '#numberline-lineMax');
  const numberLineMinEl = q<HTMLInputElement>(container, '#numberline-min');
  const numberLineMaxEl = q<HTMLInputElement>(container, '#numberline-max');
  const numberLineAllowNegativeEl = q<HTMLInputElement>(container, '#numberline-allowNegative');

  const coordinateQuadrantsEl = q<HTMLSelectElement>(container, '#coordinate-quadrants');
  const coordinateGridMaxEl = q<HTMLSelectElement>(container, '#coordinate-gridMax');

  const statisticsMinEl = q<HTMLInputElement>(container, '#statistics-min');
  const statisticsMaxEl = q<HTMLInputElement>(container, '#statistics-max');

  const probabilityMinEl = q<HTMLInputElement>(container, '#probability-min');
  const probabilityMaxEl = q<HTMLInputElement>(container, '#probability-max');

  const countEl = q<HTMLInputElement>(container, '#count');
  const countDecEl = q<HTMLButtonElement>(container, '#count-dec');
  const countIncEl = q<HTMLButtonElement>(container, '#count-inc');
  const avoidDuplicatesEl = q<HTMLInputElement>(container, '#avoidDuplicates');
  const shuffleEl = q<HTMLInputElement>(container, '#shuffle');
  const missingNumberEl = q<HTMLInputElement>(container, '#missingNumber');
  const seedEl = q<HTMLInputElement>(container, '#seed');
  const seedEditButton = q<HTMLButtonElement>(container, '#seed-edit');

  const columnsEl = q<HTMLSelectElement>(container, '#columns');
  const fontSizeEl = q<HTMLInputElement>(container, '#fontSize');
  const fontSizeValueEl = q<HTMLSpanElement>(container, '#fontSize-value');
  const layoutEl = q<HTMLSelectElement>(container, '#layout');
  const answerStyleEl = q<HTMLSelectElement>(container, '#answerStyle');
  const includeAnswerKeyEl = q<HTMLInputElement>(container, '#includeAnswerKey');

  const titleEl = q<HTMLInputElement>(container, '#title');
  const showNameEl = q<HTMLInputElement>(container, '#showName');
  const showDateEl = q<HTMLInputElement>(container, '#showDate');
  const instructionsEl = q<HTMLInputElement>(container, '#instructions');
  const exampleFirstEl = q<HTMLInputElement>(container, '#exampleFirst');
  const showSeedEl = q<HTMLInputElement>(container, '#showSeed');

  function emitChange(): void {
    for (const listener of listeners) {
      listener(state);
    }
  }

  function isClock(): boolean {
    return state.sheetType === 'clock';
  }

  function isFraction(): boolean {
    return state.sheetType === 'fraction';
  }

  function isGeometry(): boolean {
    return state.sheetType === 'geometry';
  }

  function isPattern(): boolean {
    return state.sheetType === 'pattern';
  }

  function isEquation(): boolean {
    return state.sheetType === 'equation';
  }

  function isMeasurement(): boolean {
    return state.sheetType === 'measurement';
  }

  function isDecimal(): boolean {
    return state.sheetType === 'decimal';
  }

  function isNumberLine(): boolean {
    return state.sheetType === 'numberline';
  }

  function isCoordinate(): boolean {
    return state.sheetType === 'coordinate';
  }

  function isStatistics(): boolean {
    return state.sheetType === 'statistics';
  }

  function isProbability(): boolean {
    return state.sheetType === 'probability';
  }

  function isGraphs(): boolean {
    return state.sheetType === 'graphs';
  }

  function isArithmetic(): boolean {
    return state.sheetType === 'arithmetic';
  }

  /** "Antal uppgifter"/"Undvik dubbletter"/Seed är samma synliga fält för
   * alla tre bladtyper (se AppState-kommentaren i ui/state.ts), men läser
   * och skriver till generator/clock/fraction beroende på vilken typ som är
   * aktiv just nu. Returnerar en referens till den riktiga delen av state,
   * inte en kopia — att mutera .count etc. på returvärdet muterar state. */
  function activeCountable(): { count: number; avoidDuplicates: boolean; seed: number } {
    if (isClock()) return state.clock;
    if (isFraction()) return state.fraction;
    if (isGeometry()) return state.geometry;
    if (isPattern()) return state.pattern;
    if (isEquation()) return state.equation;
    if (isMeasurement()) return state.measurement;
    if (isDecimal()) return state.decimal;
    if (isNumberLine()) return state.numberline;
    if (isCoordinate()) return state.coordinate;
    if (isStatistics()) return state.statistics;
    if (isProbability()) return state.probability;
    if (isGraphs()) return state.graphs;
    return state.generator;
  }

  function refreshFromState(): void {
    sheetTypeEl.value = state.sheetType;
    for (const [type, el] of basicSections) {
      el.hidden = type !== state.sheetType;
    }
    moreTypeSummary.textContent = MORE_TYPE_LABELS[state.sheetType];
    const level = detectLevel(state);
    for (const [key, button] of levelButtons) {
      button.setAttribute('aria-checked', String(key === level));
    }
    levelHintEl.textContent = level
      ? levelHint(state.sheetType, level)
      : 'Egna inställningar – ändra dem under "Fler inställningar".';
    operationsSection.hidden = !isArithmetic();
    layoutField.hidden = !isArithmetic() && !isDecimal();
    // Mönsterblad tvingar alltid en enda kolumn (se resolveColumns i
    // pdf/layout.ts) — kolumnväljaren döljs så att den inte antyder ett val
    // som ändå ignoreras.
    columnsField.hidden = isPattern();
    missingNumberField.hidden = !isArithmetic();
    shuffleField.hidden = !isArithmetic();
    clockSection.hidden = !isClock();
    fractionSection.hidden = !isFraction();
    geometrySection.hidden = !isGeometry();
    patternSection.hidden = !isPattern();
    equationSection.hidden = !isEquation();
    measurementSection.hidden = !isMeasurement();
    decimalSection.hidden = !isDecimal();
    numberLineSection.hidden = !isNumberLine();
    coordinateSection.hidden = !isCoordinate();
    statisticsSection.hidden = !isStatistics();
    probabilitySection.hidden = !isProbability();

    for (const key of OPERATION_KEYS) {
      const cfg = state.generator.operations[key];
      const els = operationEls.get(key);
      if (!els) continue;
      basicOpButtons.get(key)?.setAttribute('aria-pressed', String(cfg.enabled));
      els.card.hidden = !cfg.enabled;
      els.min.value = String(cfg.operandRange.min);
      els.max.value = String(cfg.operandRange.max);
      els.resultMin.value = cfg.resultRange ? String(cfg.resultRange.min) : '';
      els.resultMax.value = cfg.resultRange ? String(cfg.resultRange.max) : '';
    }
    const { add, sub } = state.generator.operations;
    const addCrossing = add.enabled && (add.avoidTenCrossing ?? false);
    const subCrossing = sub.enabled && (sub.avoidTenCrossing ?? false);
    tenCrossingField.hidden = !add.enabled && !sub.enabled;
    tenCrossingEl.checked = (addCrossing || !add.enabled) && (subCrossing || !sub.enabled);
    tenCrossingEl.indeterminate = !tenCrossingEl.checked && (addCrossing || subCrossing);
    subNoNegative.checked = sub.noNegative ?? false;
    mulTables.value = state.generator.operations.mul.tables?.join(',') ?? '';
    divAllowRemainder.checked = state.generator.operations.div.allowRemainder ?? false;

    for (const [key, el] of clockStepEls) {
      el.checked = state.clock.steps.includes(key);
    }
    clockShowNumeralsEl.checked = state.clock.showNumerals;
    clockShowMinuteTicksEl.checked = state.clock.showMinuteTicks;

    for (const [d, el] of fractionDenominatorEls) {
      el.checked = state.fraction.denominators.includes(d);
    }
    fractionShowPercentEl.checked = state.fraction.showPercent;
    // "Form" är meningslös när ingen vald uppgift har figur
    // (toPercent/ofNumber/percentOfNumber), och "Visa procent" är
    // meningslös när procent redan ÄR svaret i alla valda uppgifter
    // (identifyPercent/toPercent) — eller när ingen vald uppgift visar
    // bråket som siffror alls (ofNumber/percentOfNumber) — se
    // FRACTION_DIRECTION_LABELS och drawFractionProblem i pdf/render.ts.
    const fractionDirections = state.fraction.directions;
    fractionShapeField.hidden = fractionDirections.every(
      (d) => d === 'toPercent' || d === 'ofNumber' || d === 'percentOfNumber' || d === 'addSub',
    );
    fractionShowPercentField.hidden = fractionDirections.every(
      (d) =>
        d === 'toPercent' ||
        d === 'identifyPercent' ||
        d === 'ofNumber' ||
        d === 'percentOfNumber' ||
        d === 'addSub',
    );

    geometryMinEl.value = String(state.geometry.sideRange.min);
    geometryMaxEl.value = String(state.geometry.sideRange.max);
    geometryShowUnitsEl.checked = state.geometry.showUnits;

    for (const [step, el] of patternStepEls) {
      el.checked = state.pattern.steps.includes(step);
    }
    patternDescendingEl.checked = state.pattern.allowDescending;
    patternMinEl.value = String(state.pattern.startRange.min);
    patternMaxEl.value = String(state.pattern.startRange.max);
    patternTermCountEl.value = String(state.pattern.termCount);
    patternHiddenCountEl.value = String(state.pattern.hiddenCount);

    for (const [key, el] of equationOperationEls) {
      el.checked = state.equation.operations[key];
    }
    equationMinEl.value = String(state.equation.operandRange.min);
    equationMaxEl.value = String(state.equation.operandRange.max);
    equationAllowNegativeEl.checked = state.equation.allowNegative;
    equationDivisionRemainderEl.checked = state.equation.divisionRemainder;
    // "Tillåt negativa tal" är meningslöst i textuppgiftsläget (se
    // validateEquationConfig, som ändå stänger av det med en varning) —
    // samma "göm det som ändå ignoreras"-princip som
    // fractionShapeField/measurementUnitFields ovan.
    equationAllowNegativeField.hidden = state.equation.directions.includes('word');
    // Svårighetsgraderna Medel/Svår tvingar fram textuppgiftsläget (se
    // validateEquationConfig) — "Visa som" blir då ett dött val, så det göms,
    // samma "göm det som ändå ignoreras"-princip som allowNegative-fältet.
    equationDirectionField.hidden = state.equation.wordDifficulty !== 'easy';

    measurementMinEl.value = String(state.measurement.valueRange.min);
    measurementMaxEl.value = String(state.measurement.valueRange.max);
    for (const [quantity, units] of measurementUnitEls) {
      for (const [symbol, el] of units) {
        el.checked = state.measurement.units[quantity].includes(symbol);
      }
      // Bara de valda storheterna visar sina enhetskryssrutor — samma
      // princip som fractionShapeField/fractionShowPercentField ovan.
      const field = measurementUnitFields.get(quantity);
      if (field) {
        field.hidden = !state.measurement.quantities.includes(quantity);
      }
    }

    for (const [key, el] of decimalOperationEls) {
      el.checked = state.decimal.operations[key];
    }
    for (const [value, el] of decimalFactorEls) {
      el.checked = state.decimal.factors.includes(value);
    }
    decimalMinEl.value = String(state.decimal.wholeRange.min);
    decimalMaxEl.value = String(state.decimal.wholeRange.max);
    decimalAllowDecimalAnswersEl.checked = state.decimal.allowDecimalAnswers;

    for (const [key, el] of numberLineOperationEls) {
      el.checked = state.numberline.operations[key];
    }
    numberLineLineMaxEl.value = String(state.numberline.lineMax);
    numberLineMinEl.value = String(state.numberline.operandRange.min);
    numberLineMaxEl.value = String(state.numberline.operandRange.max);
    numberLineAllowNegativeEl.checked = state.numberline.allowNegative ?? false;

    coordinateQuadrantsEl.value = state.coordinate.quadrants;
    coordinateGridMaxEl.value = String(state.coordinate.gridMax);

    statisticsMinEl.value = String(state.statistics.valueRange.min);
    statisticsMaxEl.value = String(state.statistics.valueRange.max);

    probabilityMinEl.value = String(state.probability.valueRange.min);
    probabilityMaxEl.value = String(state.probability.valueRange.max);

    const countable = activeCountable();
    countEl.value = String(countable.count);
    avoidDuplicatesEl.checked = countable.avoidDuplicates;
    shuffleEl.checked = state.generator.shuffle;
    missingNumberEl.checked = state.generator.missingNumber;
    seedEl.value = String(countable.seed);
    seedEl.readOnly = true;

    columnsEl.value = String(state.document.columns);
    fontSizeEl.value = String(state.document.fontSizePt);
    fontSizeValueEl.textContent = `${state.document.fontSizePt} pt`;
    layoutEl.value = state.document.layout;
    answerStyleEl.value = state.document.answerStyle;
    includeAnswerKeyEl.checked = state.document.includeAnswerKey;

    titleEl.value = state.document.header.title;
    showNameEl.checked = state.document.header.showName;
    showDateEl.checked = state.document.header.showDate;
    instructionsEl.value = state.document.header.instructions;
    exampleFirstEl.checked = state.document.exampleFirst;
    showSeedEl.checked = state.document.showSeed;

    for (const refresh of choiceGroupRefreshers) {
      refresh();
    }
  }

  /**
   * Uppdaterar header.instructions och header.title till sina nya
   * standardvärden, men BARA om fälten fortfarande stod på de GAMLA
   * standardvärdena — annars skulle en användares egen, handskrivna rubrik
   * eller instruktionstext skrivas över varje gång bladtyp eller riktning
   * ändras. `change` ska vara den funktion som faktiskt utför
   * state-ändringen (sheetType/clockDirection/fractionDirection/
   * missingNumber) — standardvärdena räknas ut både före och efter den.
   */
  function updateInstructionsIfDefault(change: () => void): void {
    const previousInstructions = computeDefaultInstructions(state);
    const hadDefaultInstructions = state.document.header.instructions === previousInstructions;
    const previousTitle = computeDefaultTitle(state);
    const hadDefaultTitle = state.document.header.title === previousTitle;
    change();
    if (hadDefaultInstructions) {
      state.document.header.instructions = computeDefaultInstructions(state);
    }
    if (hadDefaultTitle) {
      state.document.header.title = computeDefaultTitle(state);
    }
  }

  sheetTypeEl.addEventListener('change', () => {
    updateInstructionsIfDefault(() => {
      const previousType = state.sheetType;
      state.sheetType = sheetTypeEl.value as SheetType;
      // "Ruta" är ett naturligare standardval för bråk (en tydligt
      // avgränsad plats att skriva täljare/nämnare i) än "Tomt streck",
      // som är standard för räknesätt/klockan. Sätts bara vid en faktisk
      // växling TILL bråk, inte varje gång formuläret laddas om, så att
      // ett eget val av svarsstil inte skrivs över i onödan.
      if (state.sheetType === 'fraction' && previousType !== 'fraction') {
        state.document.answerStyle = 'box';
      }
      // Geometrisvar kan vara flersiffriga och till och med ha decimaler
      // ("~28,3"), vilket inte får plats i bråkens lilla ruta — en linje
      // ger eleven en rimlig yta att skriva på. Samma "sätts bara vid en
      // faktisk växling"-princip som bråkets ruta ovan.
      if (state.sheetType === 'geometry' && previousType !== 'geometry') {
        state.document.answerStyle = 'line';
      }
      // Ekvationssvar kan vara flersiffriga och negativa ("-12"), vilket
      // inte får plats i bråkens/räknesättens lilla ruta. Samma
      // "sätts bara vid en faktisk växling"-princip som ovan.
      if (state.sheetType === 'equation' && previousType !== 'equation') {
        state.document.answerStyle = 'line';
      }
      // Enhetsbytessvar kan vara flersiffriga decimaler ("~1,7"), samma
      // "sätts bara vid en faktisk växling"-princip som ovan.
      if (state.sheetType === 'measurement' && previousType !== 'measurement') {
        state.document.answerStyle = 'line';
      }
      // Decimaltalssvar kan vara flersiffriga ("1,75"), vilket inte får
      // plats i bråkens/räknesättens lilla ruta. Samma "sätts bara vid en
      // faktisk växling"-princip som ovan.
      if (state.sheetType === 'decimal' && previousType !== 'decimal') {
        state.document.answerStyle = 'line';
      }
    });
    refreshFromState();
    emitChange();
  });

  for (const [level, button] of levelButtons) {
    button.addEventListener('click', () => {
      updateInstructionsIfDefault(() => applyLevel(state, level));
      refreshFromState();
      emitChange();
    });
  }

  for (const [key, button] of basicOpButtons) {
    button.addEventListener('click', () => {
      const cfg = state.generator.operations[key];
      cfg.enabled = !cfg.enabled;
      refreshFromState();
      emitChange();
    });
  }

  tenCrossingEl.addEventListener('change', () => {
    state.generator.operations.add.avoidTenCrossing = tenCrossingEl.checked;
    state.generator.operations.sub.avoidTenCrossing = tenCrossingEl.checked;
    emitChange();
  });

  for (const key of OPERATION_KEYS) {
    const els = operationEls.get(key);
    if (!els) continue;
    const cfg = () => state.generator.operations[key];

    els.min.addEventListener('input', () => {
      const value = Number(els.min.value);
      if (Number.isFinite(value)) {
        cfg().operandRange.min = value;
        emitChange();
      }
    });
    els.max.addEventListener('input', () => {
      const value = Number(els.max.value);
      if (Number.isFinite(value)) {
        cfg().operandRange.max = value;
        emitChange();
      }
    });

    // Tomt fält (endera eller båda) betyder "ingen gräns" (resultRange
    // ospecificerad) — bara när båda är ifyllda med giltiga tal aktiveras den.
    const updateResultRange = () => {
      const minRaw = els.resultMin.value.trim();
      const maxRaw = els.resultMax.value.trim();
      if (minRaw === '' || maxRaw === '') {
        cfg().resultRange = undefined;
        emitChange();
        return;
      }
      const min = Number(minRaw);
      const max = Number(maxRaw);
      if (Number.isFinite(min) && Number.isFinite(max)) {
        cfg().resultRange = { min, max };
        emitChange();
      }
    };
    els.resultMin.addEventListener('input', updateResultRange);
    els.resultMax.addEventListener('input', updateResultRange);
  }

  subNoNegative.addEventListener('change', () => {
    state.generator.operations.sub.noNegative = subNoNegative.checked;
    emitChange();
  });
  mulTables.addEventListener('input', () => {
    const tables = mulTables.value
      .split(',')
      .map((part) => Number(part.trim()))
      .filter((n) => Number.isFinite(n) && n > 0);
    state.generator.operations.mul.tables = tables.length > 0 ? tables : undefined;
    emitChange();
  });
  divAllowRemainder.addEventListener('change', () => {
    state.generator.operations.div.allowRemainder = divAllowRemainder.checked;
    emitChange();
  });

  for (const [key, el] of clockStepEls) {
    el.addEventListener('change', () => {
      state.clock.steps = el.checked
        ? [...state.clock.steps, key]
        : state.clock.steps.filter((s) => s !== key);
      emitChange();
    });
  }
  /**
   * Kopplar en grupp kryssrutor ("välj en eller flera uppgiftstyper") till
   * en lista i state. Listan får aldrig bli tom — kryssar man ur den sista
   * rutan kryssas den i igen. Ändringen går via updateInstructionsIfDefault
   * eftersom standardinstruktionen beror på vilka typer som är valda, och
   * refreshFromState körs eftersom andra fält visas/döljs beroende på valet.
   */
  function bindChoiceGroup<T extends string>(
    prefix: string,
    keys: readonly T[],
    get: () => readonly T[],
    set: (values: T[]) => void,
  ): void {
    const els = keys.map(
      (key) => [key, q<HTMLInputElement>(container, `#${prefix}-${key}`)] as const,
    );
    for (const [key, el] of els) {
      el.addEventListener('change', () => {
        const current = get();
        const next = keys.filter((k) => (k === key ? el.checked : current.includes(k)));
        if (next.length === 0) {
          el.checked = true;
          return;
        }
        updateInstructionsIfDefault(() => set(next));
        refreshFromState();
        emitChange();
      });
    }
    choiceGroupRefreshers.push(() => {
      const current = get();
      for (const [key, el] of els) {
        el.checked = current.includes(key);
      }
    });
  }

  bindChoiceGroup(
    'clock-dir',
    CLOCK_DIRECTIONS,
    () => state.clock.directions,
    (values) => (state.clock.directions = values),
  );
  bindChoiceGroup(
    'fraction-dir',
    FRACTION_DIRECTIONS,
    () => state.fraction.directions,
    (values) => (state.fraction.directions = values),
  );
  bindChoiceGroup(
    'fraction-shape',
    FRACTION_SHAPES,
    () => state.fraction.shapes,
    (values) => (state.fraction.shapes = values),
  );
  bindChoiceGroup(
    'geometry-shape',
    GEOMETRY_SHAPES,
    () => state.geometry.shapes,
    (values) => (state.geometry.shapes = values),
  );
  bindChoiceGroup(
    'geometry-measure',
    GEOMETRY_MEASURES,
    () => state.geometry.measures,
    (values) => (state.geometry.measures = values),
  );
  bindChoiceGroup(
    'equation-dir',
    EQUATION_DIRECTIONS,
    () => state.equation.directions,
    (values) => (state.equation.directions = values),
  );
  bindChoiceGroup(
    'measurement-quantity',
    MEASUREMENT_QUANTITIES,
    () => state.measurement.quantities,
    (values) => (state.measurement.quantities = values),
  );
  bindChoiceGroup<NumberLineFigure>(
    'numberline-figure',
    ['line', 'chart'],
    () => state.numberline.figures,
    (values) => (state.numberline.figures = values),
  );
  bindChoiceGroup(
    'coordinate-dir',
    COORDINATE_DIRECTIONS,
    () => state.coordinate.directions,
    (values) => (state.coordinate.directions = values),
  );
  bindChoiceGroup(
    'statistics-dir',
    STATISTICS_DIRECTIONS,
    () => state.statistics.directions,
    (values) => (state.statistics.directions = values),
  );
  bindChoiceGroup(
    'probability-dir',
    PROBABILITY_DIRECTIONS,
    () => state.probability.directions,
    (values) => (state.probability.directions = values),
  );

  clockShowNumeralsEl.addEventListener('change', () => {
    state.clock.showNumerals = clockShowNumeralsEl.checked;
    emitChange();
  });
  clockShowMinuteTicksEl.addEventListener('change', () => {
    state.clock.showMinuteTicks = clockShowMinuteTicksEl.checked;
    emitChange();
  });

  for (const [d, el] of fractionDenominatorEls) {
    el.addEventListener('change', () => {
      state.fraction.denominators = el.checked
        ? [...state.fraction.denominators, d]
        : state.fraction.denominators.filter((existing) => existing !== d);
      emitChange();
    });
  }
  fractionShowPercentEl.addEventListener('change', () => {
    state.fraction.showPercent = fractionShowPercentEl.checked;
    emitChange();
  });

  geometryMinEl.addEventListener('input', () => {
    const value = Number(geometryMinEl.value);
    if (Number.isFinite(value)) {
      state.geometry.sideRange.min = value;
      emitChange();
    }
  });
  geometryMaxEl.addEventListener('input', () => {
    const value = Number(geometryMaxEl.value);
    if (Number.isFinite(value)) {
      state.geometry.sideRange.max = value;
      emitChange();
    }
  });
  geometryShowUnitsEl.addEventListener('change', () => {
    state.geometry.showUnits = geometryShowUnitsEl.checked;
    emitChange();
  });

  for (const [step, el] of patternStepEls) {
    el.addEventListener('change', () => {
      state.pattern.steps = el.checked
        ? [...state.pattern.steps, step]
        : state.pattern.steps.filter((existing) => existing !== step);
      emitChange();
    });
  }
  patternDescendingEl.addEventListener('change', () => {
    state.pattern.allowDescending = patternDescendingEl.checked;
    emitChange();
  });
  patternMinEl.addEventListener('input', () => {
    const value = Number(patternMinEl.value);
    if (Number.isFinite(value)) {
      state.pattern.startRange.min = value;
      emitChange();
    }
  });
  patternMaxEl.addEventListener('input', () => {
    const value = Number(patternMaxEl.value);
    if (Number.isFinite(value)) {
      state.pattern.startRange.max = value;
      emitChange();
    }
  });
  patternTermCountEl.addEventListener('input', () => {
    const value = Number(patternTermCountEl.value);
    if (Number.isFinite(value)) {
      state.pattern.termCount = value;
      emitChange();
    }
  });
  patternHiddenCountEl.addEventListener('input', () => {
    const value = Number(patternHiddenCountEl.value);
    if (Number.isFinite(value)) {
      state.pattern.hiddenCount = value;
      emitChange();
    }
  });

  for (const [key, el] of equationOperationEls) {
    el.addEventListener('change', () => {
      state.equation.operations[key] = el.checked;
      emitChange();
    });
  }
  equationMinEl.addEventListener('input', () => {
    const value = Number(equationMinEl.value);
    if (Number.isFinite(value)) {
      state.equation.operandRange.min = value;
      emitChange();
    }
  });
  equationMaxEl.addEventListener('input', () => {
    const value = Number(equationMaxEl.value);
    if (Number.isFinite(value)) {
      state.equation.operandRange.max = value;
      emitChange();
    }
  });
  equationAllowNegativeEl.addEventListener('change', () => {
    state.equation.allowNegative = equationAllowNegativeEl.checked;
    emitChange();
  });
  equationDivisionRemainderEl.addEventListener('change', () => {
    state.equation.divisionRemainder = equationDivisionRemainderEl.checked;
    emitChange();
  });
  measurementMinEl.addEventListener('input', () => {
    const value = Number(measurementMinEl.value);
    if (Number.isFinite(value)) {
      state.measurement.valueRange.min = value;
      emitChange();
    }
  });
  measurementMaxEl.addEventListener('input', () => {
    const value = Number(measurementMaxEl.value);
    if (Number.isFinite(value)) {
      state.measurement.valueRange.max = value;
      emitChange();
    }
  });
  for (const [quantity, units] of measurementUnitEls) {
    for (const [symbol, el] of units) {
      el.addEventListener('change', () => {
        state.measurement.units[quantity] = el.checked
          ? [...state.measurement.units[quantity], symbol]
          : state.measurement.units[quantity].filter((existing) => existing !== symbol);
        emitChange();
      });
    }
  }

  for (const [key, el] of decimalOperationEls) {
    el.addEventListener('change', () => {
      state.decimal.operations[key] = el.checked;
      emitChange();
    });
  }
  for (const [value, el] of decimalFactorEls) {
    el.addEventListener('change', () => {
      state.decimal.factors = el.checked
        ? [...state.decimal.factors, value]
        : state.decimal.factors.filter((existing) => existing !== value);
      emitChange();
    });
  }
  decimalMinEl.addEventListener('input', () => {
    const value = Number(decimalMinEl.value);
    if (Number.isFinite(value)) {
      state.decimal.wholeRange.min = value;
      emitChange();
    }
  });
  decimalMaxEl.addEventListener('input', () => {
    const value = Number(decimalMaxEl.value);
    if (Number.isFinite(value)) {
      state.decimal.wholeRange.max = value;
      emitChange();
    }
  });
  decimalAllowDecimalAnswersEl.addEventListener('change', () => {
    state.decimal.allowDecimalAnswers = decimalAllowDecimalAnswersEl.checked;
    emitChange();
  });

  for (const [key, el] of numberLineOperationEls) {
    el.addEventListener('change', () => {
      state.numberline.operations[key] = el.checked;
      emitChange();
    });
  }
  numberLineLineMaxEl.addEventListener('change', () => {
    state.numberline.lineMax = Number(numberLineLineMaxEl.value);
    emitChange();
  });
  numberLineMinEl.addEventListener('input', () => {
    const value = Number(numberLineMinEl.value);
    if (Number.isFinite(value)) {
      state.numberline.operandRange.min = value;
      emitChange();
    }
  });
  numberLineMaxEl.addEventListener('input', () => {
    const value = Number(numberLineMaxEl.value);
    if (Number.isFinite(value)) {
      state.numberline.operandRange.max = value;
      emitChange();
    }
  });
  numberLineAllowNegativeEl.addEventListener('change', () => {
    state.numberline.allowNegative = numberLineAllowNegativeEl.checked;
    emitChange();
  });

  coordinateQuadrantsEl.addEventListener('change', () => {
    state.coordinate.quadrants = coordinateQuadrantsEl.value as CoordinateQuadrants;
    emitChange();
  });
  coordinateGridMaxEl.addEventListener('change', () => {
    state.coordinate.gridMax = Number(coordinateGridMaxEl.value);
    emitChange();
  });

  statisticsMinEl.addEventListener('input', () => {
    const value = Number(statisticsMinEl.value);
    if (Number.isFinite(value)) {
      state.statistics.valueRange.min = value;
      emitChange();
    }
  });
  statisticsMaxEl.addEventListener('input', () => {
    const value = Number(statisticsMaxEl.value);
    if (Number.isFinite(value)) {
      state.statistics.valueRange.max = value;
      emitChange();
    }
  });

  probabilityMinEl.addEventListener('input', () => {
    const value = Number(probabilityMinEl.value);
    if (Number.isFinite(value)) {
      state.probability.valueRange.min = value;
      emitChange();
    }
  });
  probabilityMaxEl.addEventListener('input', () => {
    const value = Number(probabilityMaxEl.value);
    if (Number.isFinite(value)) {
      state.probability.valueRange.max = value;
      emitChange();
    }
  });

  // "Antal uppgifter"/"Undvik dubbletter" är samma synliga fält för alla tre
  // bladtyper (se activeCountable ovan).
  countEl.addEventListener('input', () => {
    const value = Number(countEl.value);
    if (Number.isFinite(value)) {
      activeCountable().count = value;
      emitChange();
    }
  });
  function stepCount(direction: 1 | -1): void {
    const countable = activeCountable();
    const step = countable.count >= 20 ? 5 : 1;
    countable.count = Math.max(1, countable.count + direction * step);
    refreshFromState();
    emitChange();
  }
  countDecEl.addEventListener('click', () => stepCount(-1));
  countIncEl.addEventListener('click', () => stepCount(1));
  avoidDuplicatesEl.addEventListener('change', () => {
    activeCountable().avoidDuplicates = avoidDuplicatesEl.checked;
    emitChange();
  });
  shuffleEl.addEventListener('change', () => {
    state.generator.shuffle = shuffleEl.checked;
    emitChange();
  });
  missingNumberEl.addEventListener('change', () => {
    updateInstructionsIfDefault(() => {
      state.generator.missingNumber = missingNumberEl.checked;
    });
    // refreshFromState (inte bara emitChange) eftersom instruktionsfältet
    // kan ha uppdaterats till ett nytt standardvärde, se
    // updateInstructionsIfDefault.
    refreshFromState();
    emitChange();
  });
  // Seedfältet är skrivskyddat som standard — det är sällan man vill skriva
  // in en exakt seed för hand, och en låst text ser dessutom mer ut som "det
  // här bladets id" än som ett vanligt inmatningsfält. Pennknappen låser upp
  // det tillfälligt; fältet låses igen så fort man lämnar det.
  seedEditButton.addEventListener('click', () => {
    seedEl.readOnly = false;
    seedEl.focus();
    seedEl.select();
  });
  seedEl.addEventListener('input', () => {
    const digitsOnly = seedEl.value.replace(/[^0-9]/g, '');
    if (digitsOnly !== seedEl.value) {
      seedEl.value = digitsOnly;
    }
    if (digitsOnly !== '') {
      activeCountable().seed = Number(digitsOnly);
      emitChange();
    }
  });
  seedEl.addEventListener('blur', () => {
    seedEl.readOnly = true;
    seedEl.value = String(activeCountable().seed);
  });

  columnsEl.addEventListener('change', () => {
    state.document.columns = columnsEl.value === 'auto' ? 'auto' : Number(columnsEl.value);
    emitChange();
  });
  fontSizeEl.addEventListener('input', () => {
    const value = Number(fontSizeEl.value);
    if (Number.isFinite(value)) {
      state.document.fontSizePt = value;
      fontSizeValueEl.textContent = `${value} pt`;
      emitChange();
    }
  });
  layoutEl.addEventListener('change', () => {
    state.document.layout = layoutEl.value as DocumentLayout;
    emitChange();
  });
  answerStyleEl.addEventListener('change', () => {
    state.document.answerStyle = answerStyleEl.value as AnswerStyle;
    emitChange();
  });
  includeAnswerKeyEl.addEventListener('change', () => {
    state.document.includeAnswerKey = includeAnswerKeyEl.checked;
    emitChange();
  });

  titleEl.addEventListener('input', () => {
    state.document.header.title = titleEl.value;
    emitChange();
  });
  showNameEl.addEventListener('change', () => {
    state.document.header.showName = showNameEl.checked;
    emitChange();
  });
  showDateEl.addEventListener('change', () => {
    state.document.header.showDate = showDateEl.checked;
    emitChange();
  });
  instructionsEl.addEventListener('input', () => {
    state.document.header.instructions = instructionsEl.value;
    emitChange();
  });
  exampleFirstEl.addEventListener('change', () => {
    state.document.exampleFirst = exampleFirstEl.checked;
    emitChange();
  });
  showSeedEl.addEventListener('change', () => {
    state.document.showSeed = showSeedEl.checked;
    emitChange();
  });

  refreshFromState();

  return {
    getState: () => state,
    onChange: (listener) => listeners.push(listener),
    setState: (next) => {
      state = next;
      refreshFromState();
      emitChange();
    },
    randomizeSeed: () => {
      // Slumpar alla tre bladtypernas seed tillsammans, så att den delade
      // seed-knappen/fältet ger ett förutsägbart resultat oavsett vilken typ
      // som råkar vara aktiv — de driver annars annars isär vid manuell
      // redigering av seed-fältet, se seedEl:s input-hanterare ovan.
      const seed = Math.floor(Math.random() * 1_000_000);
      state.generator.seed = seed;
      state.clock.seed = seed;
      state.fraction.seed = seed;
      state.geometry.seed = seed;
      state.pattern.seed = seed;
      state.equation.seed = seed;
      state.measurement.seed = seed;
      state.decimal.seed = seed;
      state.numberline.seed = seed;
      state.coordinate.seed = seed;
      state.graphs.seed = seed;
      refreshFromState();
      emitChange();
    },
  };
}

function q<T extends Element>(root: ParentNode, selector: string): T {
  const el = root.querySelector<T>(selector);
  if (!el) {
    throw new Error(`Formulärelement saknas: ${selector}`);
  }
  return el;
}

function operationCardHtml(key: Operation, extraHtml: string): string {
  return `
    <fieldset class="op-card" id="op-${key}-card">
      <legend>${OPERATION_LABELS[key]}</legend>
      <div class="op-range">
        <label>Från <input type="number" id="op-${key}-min" step="1" /></label>
        <label>Till <input type="number" id="op-${key}-max" step="1" /></label>
      </div>
      <div class="op-range op-range-result">
        <label>Svar min <input type="number" id="op-${key}-resultMin" step="1" placeholder="valfritt" /></label>
        <label>Svar max <input type="number" id="op-${key}-resultMax" step="1" placeholder="valfritt" /></label>
      </div>
      ${extraHtml}
    </fieldset>
  `;
}

/** En grupp kryssrutor där man väljer en eller flera uppgiftstyper, se
 * bindChoiceGroup i mountForm. */
function choiceGroupHtml<T extends string>(
  prefix: string,
  label: string,
  keys: readonly T[],
  labels: Record<T, string>,
): string {
  const items = keys
    .map(
      (key) =>
        `<label class="choice"><input type="checkbox" id="${prefix}-${key}" /> <span>${labels[key]}</span></label>`,
    )
    .join('');
  return `
    <div class="field" role="group" aria-labelledby="${prefix}-label">
      <span class="field-label" id="${prefix}-label">${label} <span class="field-label-note">(välj en eller flera)</span></span>
      <div class="choice-list" id="${prefix}-group">${items}</div>
    </div>
  `;
}

function renderTemplate(): string {
  const clockStepCheckboxes = CLOCK_STEP_KEYS.map(
    (key) =>
      `<label><input type="checkbox" id="clock-step-${key}" /> ${CLOCK_STEP_LABELS[key]}</label>`,
  ).join('');
  const fractionDenominatorCheckboxes = FRACTION_DENOMINATORS.map(
    (d) => `<label><input type="checkbox" id="fraction-denom-${d}" /> 1/${d}</label>`,
  ).join('');
  const patternStepCheckboxes = PATTERN_STEP_OPTIONS.map(
    (step) => `<label><input type="checkbox" id="pattern-step-${step}" /> ${step}</label>`,
  ).join('');

  const equationOperationCheckboxes = OPERATION_KEYS.map(
    (key) =>
      `<label><input type="checkbox" id="equation-op-${key}" /> ${OPERATION_LABELS[key]}</label>`,
  ).join('');

  const measurementUnitFieldsHtml = MEASUREMENT_QUANTITIES.map((quantity) => {
    const checkboxes = MEASUREMENT_UNITS[quantity]
      .map(
        (symbol) =>
          `<label><input type="checkbox" id="measurement-unit-${quantity}-${symbol}" /> ${symbol}</label>`,
      )
      .join('');
    return `
      <div class="field-grid" id="measurement-units-${quantity}">
        <span class="level-chips-label">${MEASUREMENT_QUANTITY_SHORT_LABELS[quantity]}:</span>
        ${checkboxes}
      </div>
    `;
  }).join('');

  const decimalOperationCheckboxes = DECIMAL_OPERATION_KEYS.map(
    (key) =>
      `<label><input type="checkbox" id="decimal-op-${key}" /> ${OPERATION_LABELS[key]}</label>`,
  ).join('');

  const numberLineOperationCheckboxes = NUMBERLINE_OPERATION_KEYS.map(
    (key) =>
      `<label><input type="checkbox" id="numberline-op-${key}" /> ${OPERATION_LABELS[key]}</label>`,
  ).join('');
  const numberLineLineMaxOptions = NUMBERLINE_LINE_MAX_OPTIONS.map(
    (value) => `<option value="${value}">0–${value}</option>`,
  ).join('');

  const coordinateQuadrantOptions = (['first', 'four'] as const)
    .map((value) => `<option value="${value}">${COORDINATE_QUADRANT_LABELS[value]}</option>`)
    .join('');
  const coordinateGridMaxOptions = COORDINATE_GRID_MAX_OPTIONS.map(
    (value) => `<option value="${value}">${value}</option>`,
  ).join('');

  const decimalFactorGroupsHtml = (['tenths', 'fraction'] as const)
    .map((group) => {
      const checkboxes = DECIMAL_FACTORS.filter((f) => f.group === group)
        .map(
          (factor) =>
            `<label><input type="checkbox" id="decimal-factor-${factorId(factor.value)}" /> ${String(
              factor.value,
            ).replace('.', ',')}</label>`,
        )
        .join('');
      return `
        <div class="field-grid" id="decimal-factors-${group}">
          <span class="level-chips-label">${DECIMAL_FACTOR_GROUP_LABELS[group]}:</span>
          ${checkboxes}
        </div>
      `;
    })
    .join('');

  const sheetTypeOptions = SHEET_TYPES.map(
    (type) => `<option value="${type}">${SHEET_TYPE_LABELS[type]}</option>`,
  ).join('');

  const levelButtons = LEVELS.map(
    (level) =>
      `<button type="button" role="radio" id="level-${level}" aria-checked="false">${LEVEL_LABELS[level]}</button>`,
  ).join('');

  const basicOpButtons = OPERATION_KEYS.map(
    (key) =>
      `<button type="button" id="basic-op-${key}" aria-pressed="false" aria-label="${OPERATION_LABELS[key]}">${OPERATION_SYMBOLS[key]}</button>`,
  ).join('');

  return `
    <section class="basics" aria-label="Grundinställningar">
      <label class="field">
        <span class="field-label">Vad ska eleven öva på?</span>
        <select id="sheet-type">${sheetTypeOptions}</select>
      </label>

      <div class="field">
        <span class="field-label" id="level-label">Nivå</span>
        <div class="segmented" role="radiogroup" aria-labelledby="level-label" aria-describedby="level-hint">
          ${levelButtons}
        </div>
        <p class="field-hint" id="level-hint"></p>
      </div>

      <div class="basic-type" id="basic-arithmetic">
        <div class="field">
          <span class="field-label" id="basic-ops-label">Räknesätt</span>
          <div class="op-toggles" role="group" aria-labelledby="basic-ops-label">${basicOpButtons}</div>
        </div>
        <label class="toggle-row" id="tenCrossing-field">
          <span>
            <span class="toggle-title">Utan tiotalsövergång</span>
            <span class="field-hint">Inga uppgifter där man måste växla, t.ex. 8 + 5 eller 23 − 7</span>
          </span>
          <input type="checkbox" id="avoidTenCrossing" />
        </label>
      </div>
      <div class="basic-type" id="basic-clock">
        ${choiceGroupHtml('clock-dir', 'Uppgifter', CLOCK_DIRECTIONS, CLOCK_DIRECTION_LABELS)}
      </div>
      <div class="basic-type" id="basic-fraction">
        ${choiceGroupHtml('fraction-dir', 'Uppgifter', FRACTION_DIRECTIONS, FRACTION_DIRECTION_LABELS)}
      </div>
      <div class="basic-type field-pair" id="basic-geometry">
        ${choiceGroupHtml('geometry-shape', 'Figurer', GEOMETRY_SHAPES, GEOMETRY_SHAPE_LABELS)}
        ${choiceGroupHtml('geometry-measure', 'Räkna ut', GEOMETRY_MEASURES, GEOMETRY_MEASURE_LABELS)}
      </div>
      <div class="basic-type" id="basic-pattern"></div>
      <div class="basic-type" id="basic-equation">
        <div id="equation-direction-field">
          ${choiceGroupHtml('equation-dir', 'Visa som', EQUATION_DIRECTIONS, EQUATION_DIRECTION_LABELS)}
        </div>
      </div>
      <div class="basic-type" id="basic-measurement">
        ${choiceGroupHtml('measurement-quantity', 'Storheter', MEASUREMENT_QUANTITIES, MEASUREMENT_QUANTITY_LABELS)}
      </div>
      <div class="basic-type" id="basic-decimal">
        <div class="field">
          <span class="field-label">Räknesätt</span>
          <div class="check-row" id="decimal-operations">${decimalOperationCheckboxes}</div>
        </div>
      </div>
      <div class="basic-type" id="basic-numberline">
        ${choiceGroupHtml('numberline-figure', 'Figurer', ['line', 'chart'] as const, NUMBERLINE_FIGURE_LABELS)}
        <div class="field">
          <span class="field-label">Räknesätt</span>
          <div class="check-row" id="numberline-operations">${numberLineOperationCheckboxes}</div>
        </div>
      </div>
      <div class="basic-type" id="basic-coordinate">
        ${choiceGroupHtml('coordinate-dir', 'Uppgifter', COORDINATE_DIRECTIONS, COORDINATE_DIRECTION_LABELS)}
        <label class="field">
          <span class="field-label">Kvadranter</span>
          <select id="coordinate-quadrants">${coordinateQuadrantOptions}</select>
        </label>
      </div>
      <div class="basic-type" id="basic-statistics">
        ${choiceGroupHtml('statistics-dir', 'Uppgifter', STATISTICS_DIRECTIONS, STATISTICS_DIRECTION_LABELS)}
      </div>
      <div class="basic-type" id="basic-probability">
        ${choiceGroupHtml('probability-dir', 'Uppgifter', PROBABILITY_DIRECTIONS, PROBABILITY_DIRECTION_LABELS)}
      </div>
      <div class="basic-type" id="basic-graphs"></div>

      <div class="count-row">
        <label for="count" class="toggle-title">Antal uppgifter</label>
        <div class="stepper">
          <button type="button" id="count-dec" aria-label="Färre uppgifter">−</button>
          <input type="number" id="count" min="1" step="1" />
          <button type="button" id="count-inc" aria-label="Fler uppgifter">+</button>
        </div>
      </div>
      <label class="toggle-row">
        <span class="toggle-title">Facit på sista sidan</span>
        <input type="checkbox" id="includeAnswerKey" />
      </label>
    </section>

    <div class="more">
      <h2 class="more-heading">Fler inställningar</h2>

      <details class="more-group">
        <summary id="more-type-summary"></summary>
        <div class="more-body">
          <section id="operations-section">
            <div class="op-grid">
              ${operationCardHtml('add', '')}
              ${operationCardHtml(
                'sub',
                `<label class="op-extra"><input type="checkbox" id="op-sub-noNegative" /> Tillåt inte negativa svar</label>`,
              )}
              ${operationCardHtml(
                'mul',
                `<label class="op-extra">Bara dessa tabeller (t.ex. 2,5,10)
                  <input type="text" id="op-mul-tables" placeholder="alla" />
                </label>`,
              )}
              ${operationCardHtml(
                'div',
                `<label class="op-extra"><input type="checkbox" id="op-div-allowRemainder" /> Tillåt rest</label>`,
              )}
            </div>
            <label id="missingNumber-field"><input type="checkbox" id="missingNumber" /> Saknat tal (t.ex. 3 + __ = 10)</label>
            <label id="shuffle-field"><input type="checkbox" id="shuffle" /> Blanda räknesätten</label>
          </section>

          <section id="clock-section">
            <div class="field-grid" id="clock-steps">
              <span class="level-chips-label">Minuter:</span>
              ${clockStepCheckboxes}
            </div>
            <label><input type="checkbox" id="clock-showNumerals" /> Visa siffror på urtavlan</label>
            <label><input type="checkbox" id="clock-showMinuteTicks" /> Visa minutstreck</label>
          </section>

          <section id="fraction-section">
            <div class="field-grid" id="fraction-denominators">
              <span class="level-chips-label">Nämnare:</span>
              ${fractionDenominatorCheckboxes}
            </div>
            <div id="fraction-shape-field">
              ${choiceGroupHtml('fraction-shape', 'Form', FRACTION_SHAPES, FRACTION_SHAPE_LABELS)}
            </div>
            <label id="fraction-showPercent-field">
              <input type="checkbox" id="fraction-showPercent" /> Visa procent (t.ex. "= 75 %")
            </label>
          </section>

          <section id="geometry-section">
            <div class="op-range">
              <label>Mått från <input type="number" id="geometry-min" min="1" step="1" /></label>
              <label>Till <input type="number" id="geometry-max" min="1" step="1" /></label>
            </div>
            <label><input type="checkbox" id="geometry-showUnits" /> Visa enheter (cm och cm²)</label>
          </section>

          <section id="pattern-section">
            <div class="field-grid" id="pattern-steps">
              <span class="level-chips-label">Steg:</span>
              ${patternStepCheckboxes}
            </div>
            <label><input type="checkbox" id="pattern-descending" /> Tillåt nedåtgående följder</label>
            <div class="op-range">
              <label>Starttal från <input type="number" id="pattern-min" step="1" /></label>
              <label>Till <input type="number" id="pattern-max" step="1" /></label>
            </div>
            <div class="op-range">
              <label>Antal termer <input type="number" id="pattern-termCount" min="4" step="1" /></label>
              <label>Antal dolda <input type="number" id="pattern-hiddenCount" min="1" step="1" /></label>
            </div>
          </section>

          <section id="equation-section">
            <div class="field-grid" id="equation-operations">
              <span class="level-chips-label">Räknesätt (nivå Lätt):</span>
              ${equationOperationCheckboxes}
            </div>
            <div class="op-range">
              <label>Tal från <input type="number" id="equation-min" min="1" step="1" /></label>
              <label>Till <input type="number" id="equation-max" min="1" step="1" /></label>
            </div>
            <label id="equation-allowNegative-field">
              <input type="checkbox" id="equation-allowNegative" /> Tillåt negativa tal
            </label>
            <label>
              <input type="checkbox" id="equation-divisionRemainder" /> Tillåt rest vid division (visas som textuppgift)
            </label>
          </section>

          <section id="measurement-section">
            ${measurementUnitFieldsHtml}
            <div class="op-range">
              <label>Tal från <input type="number" id="measurement-min" min="1" step="1" /></label>
              <label>Till <input type="number" id="measurement-max" min="1" step="1" /></label>
            </div>
          </section>

          <section id="decimal-section">
            ${decimalFactorGroupsHtml}
            <div class="op-range">
              <label>Hela talet från <input type="number" id="decimal-min" min="1" step="1" /></label>
              <label>Till <input type="number" id="decimal-max" min="1" step="1" /></label>
            </div>
            <label>
              <input type="checkbox" id="decimal-allowDecimalAnswers" />
              Tillåt decimalsvar (t.ex. "7 × 0,25 = 1,75") i stället för bara heltal
            </label>
          </section>

          <section id="numberline-section">
            <label>Tallinjens längd
              <select id="numberline-lineMax">${numberLineLineMaxOptions}</select>
            </label>
            <div class="op-range">
              <label>Starttal från <input type="number" id="numberline-min" min="0" step="1" /></label>
              <label>Till <input type="number" id="numberline-max" min="0" step="1" /></label>
            </div>
            <label>
              <input type="checkbox" id="numberline-allowNegative" />
              Tillåt negativa tal (tallinjen sträcker sig under noll, för äldre elever) — fungerar bara med Tallinje, inte Hundrutan
            </label>
          </section>

          <section id="coordinate-section">
            <label>Rutnätets storlek
              <select id="coordinate-gridMax">${coordinateGridMaxOptions}</select>
            </label>
          </section>

          <section id="statistics-section">
            <div class="op-range">
              <label>Tal från <input type="number" id="statistics-min" min="0" step="1" /></label>
              <label>Till <input type="number" id="statistics-max" min="1" step="1" /></label>
            </div>
          </section>

          <section id="probability-section">
            <div class="op-range">
              <label>Antal föremål/val från <input type="number" id="probability-min" min="1" step="1" /></label>
              <label>Till <input type="number" id="probability-max" min="2" step="1" /></label>
            </div>
            <p class="field-hint">Gäller påsens/burkens antal föremål och kombinatorikens antal val — tärningen och lyckohjulet är opåverkade.</p>
          </section>
        </div>
      </details>

      <details class="more-group">
        <summary>Utseende</summary>
        <div class="more-body field-grid">
          <label id="columns-field">Kolumner
            <select id="columns">
              <option value="auto">Auto</option>
              <option value="1">1</option>
              <option value="2">2</option>
              <option value="3">3</option>
              <option value="4">4</option>
              <option value="5">5</option>
              <option value="6">6</option>
            </select>
          </label>
          <label>Svarsstil
            <select id="answerStyle">
              <option value="blank">Tomt streck</option>
              <option value="line">Linje</option>
              <option value="box">Ruta</option>
            </select>
          </label>
          <label>Textstorlek
            <input type="range" id="fontSize" min="10" max="32" step="1" />
            <span id="fontSize-value"></span>
          </label>
          <label id="layout-field">Uppställning
            <select id="layout">
              <option value="grid">Vågrätt (12 + 7 = __)</option>
              <option value="vertical">Stapling (tal under varandra)</option>
            </select>
          </label>
        </div>
      </details>

      <details class="more-group">
        <summary>Rubrik och text</summary>
        <div class="more-body">
          <label>Rubrik <input type="text" id="title" /></label>
          <label>Instruktion till eleven
            <input type="text" id="instructions" placeholder="t.ex. Rita visarna." />
          </label>
          <label><input type="checkbox" id="showName" /> Rad för namn</label>
          <label><input type="checkbox" id="showDate" /> Rad för datum</label>
          <label><input type="checkbox" id="exampleFirst" /> Lös första uppgiften som exempel</label>
        </div>
      </details>

      <details class="more-group">
        <summary>Avancerat</summary>
        <div class="more-body">
          <label><input type="checkbox" id="avoidDuplicates" /> Undvik att samma uppgift kommer två gånger</label>
          <label><input type="checkbox" id="showSeed" /> Visa bladets nummer i sidfoten</label>
          <label>
            Bladets nummer (samma nummer ger samma tal)
            <div class="seed-field">
              <input type="text" id="seed" inputmode="numeric" pattern="[0-9]*" readonly />
              <button type="button" id="seed-edit" class="icon-button" aria-label="Ändra bladets nummer" title="Ändra bladets nummer">
                ${EDIT_ICON_SVG}
              </button>
            </div>
          </label>
        </div>
      </details>
    </div>
  `;
}
