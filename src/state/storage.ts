import { CLOCK_DIRECTIONS } from '../core/clock';
import { EQUATION_DIRECTIONS } from '../core/equations';
import { FRACTION_DIRECTIONS, FRACTION_SHAPES } from '../core/fractions';
import { GEOMETRY_MEASURES, GEOMETRY_SHAPES } from '../core/geometry';
import { MEASUREMENT_QUANTITIES } from '../core/measurement';
import type { SheetType } from '../types';
import { decodeChoices } from './urlState';
import { createDefaultState, type AppState } from '../ui/state';

const STORAGE_KEY = 'matteuppgifter:state:v1';

/** Nyckeln bumpas medvetet INTE när nya fält tillkommer — normalizeState
 * nedan fyller på det som saknas, så användarens sparade inställningar
 * överlever i stället för att kastas bort vid varje ny funktion. */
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

/**
 * Läser senast sparade AppState från localStorage. Skyddad med try/catch
 * eftersom localStorage kan sakna (privat läge i vissa webbläsare), vara
 * fullt, eller innehålla skräp/gammalt schema — appen ska starta med
 * standardvärden i stället för att krascha om något av detta inträffar.
 */
export function loadState(): AppState | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    return isAppState(parsed) ? normalizeState(parsed) : null;
  } catch {
    return null;
  }
}

/**
 * Fyller på fält som inte fanns när tillståndet sparades — isAppState() nedan
 * är en medvetet ytlig kontroll som INTE känner av dem, så ett äldre sparat
 * tillstånd passar igenom den och skulle annars komma tillbaka med de nyare
 * fälten som undefined.
 *
 * Gäller både hela bladtyper (clock/fraction lades till efter räknesätten)
 * OCH enskilda fält inuti `document` — därför slås `document` och dess
 * `header` ihop med standardvärdena i stället för att skickas vidare rakt av.
 * Ett tillstånd sparat innan header.instructions fanns gav annars
 * `instructions: undefined`, vilket i sin tur skrev ut den bokstavliga texten
 * "undefined" i formuläret och på bladet (och kastade TypeError i
 * headerExtraLineCount, som anropar .trim() på fältet).
 */
function normalizeState(state: AppState): AppState {
  const fallback = createDefaultState();
  const clock = state.clock ? { ...fallback.clock, ...state.clock } : fallback.clock;
  const fraction = state.fraction ? { ...fallback.fraction, ...state.fraction } : fallback.fraction;
  const geometry = state.geometry ? { ...fallback.geometry, ...state.geometry } : fallback.geometry;
  // equation.direction tillkom efter att ekvationsbladet redan fanns, så
  // ett sparat tillstånd kan ha hela `equation` men sakna enskilda fält —
  // samma "fyll på det som saknas"-behov ett steg djupare som
  // measurement.units nedan.
  const equation = state.equation ? { ...fallback.equation, ...state.equation } : fallback.equation;
  // measurement.units tillkom efter att enhetsbytesbladet redan fanns, så
  // ett sparat tillstånd kan ha hela `measurement` men sakna just `units`
  // (till skillnad från clock/fraction/... ovan, som helt saknas hos ett
  // tillstånd sparat innan DE fanns) — samma "fyll på det som saknas"-behov
  // som document.header nedan, bara ett steg djupare.
  const measurement = state.measurement
    ? {
        ...fallback.measurement,
        ...state.measurement,
        units: state.measurement.units ?? fallback.measurement.units,
      }
    : fallback.measurement;

  // Uppgiftstyperna var förr ett enda val per blad (t.ex. `direction`, med
  // 'mixed' för "Blandat") och är nu en lista (`directions`) — gamla sparade
  // inställningar översätts här, samma tolkning som för gamla länkar.
  clock.directions = migrateChoices(
    state.clock,
    'directions',
    'direction',
    CLOCK_DIRECTIONS,
    fallback.clock.directions,
  );
  fraction.shapes = migrateChoices(
    state.fraction,
    'shapes',
    'shape',
    FRACTION_SHAPES,
    fallback.fraction.shapes,
  );
  fraction.directions = migrateChoices(
    state.fraction,
    'directions',
    'direction',
    FRACTION_DIRECTIONS,
    fallback.fraction.directions,
    FRACTION_DIRECTIONS.filter(
      (d) => d !== 'toPercent' && d !== 'ofNumber' && d !== 'percentOfNumber' && d !== 'addSub',
    ),
  );
  geometry.shapes = migrateChoices(
    state.geometry,
    'shapes',
    'shape',
    GEOMETRY_SHAPES,
    fallback.geometry.shapes,
  );
  geometry.measures = migrateChoices(
    state.geometry,
    'measures',
    'measure',
    GEOMETRY_MEASURES,
    fallback.geometry.measures,
  );
  equation.directions = migrateChoices(
    state.equation,
    'directions',
    'direction',
    EQUATION_DIRECTIONS,
    fallback.equation.directions,
  );
  measurement.quantities = migrateChoices(
    state.measurement,
    'quantities',
    'quantity',
    MEASUREMENT_QUANTITIES,
    fallback.measurement.quantities,
  );
  for (const [config, oldKey] of [
    [clock, 'direction'],
    [fraction, 'shape'],
    [fraction, 'direction'],
    [geometry, 'shape'],
    [geometry, 'measure'],
    [equation, 'direction'],
    [measurement, 'quantity'],
  ] as const) {
    delete (config as unknown as Record<string, unknown>)[oldKey];
  }

  return {
    sheetType: SHEET_TYPES.includes(state.sheetType) ? state.sheetType : 'arithmetic',
    generator: state.generator,
    clock,
    fraction,
    geometry,
    pattern: state.pattern ?? fallback.pattern,
    equation,
    measurement,
    // allowDecimalAnswers saknas i sparat state från innan inställningen
    // fanns — tolkas då som PÅ (gammalt beteende), inte fallbackens nya
    // standard AV, se motsvarande kommentar i state/urlState.ts.
    decimal: state.decimal
      ? {
          ...fallback.decimal,
          ...state.decimal,
          allowDecimalAnswers: state.decimal.allowDecimalAnswers ?? true,
        }
      : fallback.decimal,
    numberline: state.numberline ?? fallback.numberline,
    coordinate: state.coordinate ?? fallback.coordinate,
    statistics: state.statistics ?? fallback.statistics,
    probability: state.probability ?? fallback.probability,
    graphs: state.graphs ?? fallback.graphs,
    document: {
      ...fallback.document,
      ...state.document,
      header: { ...fallback.document.header, ...state.document.header },
    },
  };
}

/** Läser listan `listKey` ur det SPARADE objektet om den finns och är
 * giltig, annars det gamla enkelvalet `oldKey` (tolkat som en gammal länk,
 * se decodeChoices), annars standardvärdet. */
function migrateChoices<T extends string>(
  saved: object | undefined,
  listKey: string,
  oldKey: string,
  all: readonly T[],
  fallback: T[],
  mixedMeaning: readonly T[] = all,
): T[] {
  if (!saved) return fallback;
  const record = saved as Record<string, unknown>;
  const list = record[listKey];
  if (Array.isArray(list)) {
    const valid = all.filter((value) => list.includes(value));
    return valid.length > 0 ? valid : fallback;
  }
  const old = record[oldKey];
  return typeof old === 'string' ? decodeChoices(old, all, fallback, mixedMeaning) : fallback;
}
export function saveState(state: AppState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Kvot full eller localStorage otillgängligt — då sparas bara inte.
  }
}

export function clearState(): void {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Se saveState.
  }
}

/** Ytlig formkontroll — räcker för att avvisa skräp eller ett äldre schema utan att krascha. */
function isAppState(value: unknown): value is AppState {
  if (typeof value !== 'object' || value === null) return false;
  const obj = value as Record<string, unknown>;
  const generator = obj.generator;
  const document = obj.document;
  if (typeof generator !== 'object' || generator === null) return false;
  if (typeof document !== 'object' || document === null) return false;

  const gen = generator as Record<string, unknown>;
  const ops = gen.operations;
  if (typeof ops !== 'object' || ops === null) return false;
  const opsObj = ops as Record<string, unknown>;
  for (const key of ['add', 'sub', 'mul', 'div']) {
    if (typeof opsObj[key] !== 'object' || opsObj[key] === null) return false;
  }

  return (
    typeof gen.count === 'number' &&
    typeof gen.seed === 'number' &&
    typeof (document as Record<string, unknown>).header === 'object'
  );
}
