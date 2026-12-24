import { beforeEach, describe, expect, it, vi } from 'vitest';
import { clearState, loadState, saveState } from '../src/state/storage';
import { createDefaultState } from '../src/ui/state';

describe('saveState / loadState', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('sparar och läser tillbaka exakt samma tillstånd', () => {
    const state = createDefaultState();
    saveState(state);
    expect(loadState()).toEqual(state);
  });

  it('returnerar null när inget är sparat', () => {
    expect(loadState()).toBeNull();
  });

  it('returnerar null och kraschar inte för skräp i localStorage', () => {
    localStorage.setItem('matteuppgifter:state:v1', '{ det här är inte json');
    expect(loadState()).toBeNull();
  });

  it('returnerar null för JSON som saknar förväntad form (t.ex. äldre schema)', () => {
    localStorage.setItem('matteuppgifter:state:v1', JSON.stringify({ foo: 'bar' }));
    expect(loadState()).toBeNull();
  });

  it('översätter gamla enkelval (med "Blandat") till listor', () => {
    const legacy = createDefaultState() as unknown as Record<string, Record<string, unknown>>;
    for (const [section, oldKey, newKey, value] of [
      ['clock', 'direction', 'directions', 'mixed'],
      ['fraction', 'shape', 'shapes', 'bar'],
      ['fraction', 'direction', 'directions', 'mixed'],
      ['geometry', 'shape', 'shapes', 'triangle'],
      ['geometry', 'measure', 'measures', 'mixed'],
      ['equation', 'direction', 'directions', 'word'],
      ['measurement', 'quantity', 'quantities', 'mixed'],
    ] as const) {
      delete legacy[section][newKey];
      legacy[section][oldKey] = value;
    }
    localStorage.setItem('matteuppgifter:state:v1', JSON.stringify(legacy));

    const loaded = loadState()!;
    expect(loaded.clock.directions).toEqual(['read', 'draw', 'digital', 'digitalDraw']);
    expect(loaded.fraction.shapes).toEqual(['bar']);
    expect(loaded.fraction.directions).toEqual(['identify', 'shade', 'identifyPercent']);
    expect(loaded.geometry.shapes).toEqual(['triangle']);
    expect(loaded.geometry.measures).toEqual(['area', 'perimeter', 'angle', 'angleSum']);
    expect(loaded.equation.directions).toEqual(['word']);
    expect(loaded.measurement.quantities).toEqual(['length', 'mass', 'volume', 'time']);
    expect('direction' in loaded.clock).toBe(false);
    expect('quantity' in loaded.measurement).toBe(false);
  });

  it('clearState tar bort sparat tillstånd', () => {
    saveState(createDefaultState());
    clearState();
    expect(loadState()).toBeNull();
  });

  it('saveState kraschar inte om localStorage.setItem kastar (t.ex. full kvot)', () => {
    const spy = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('QuotaExceededError');
    });
    expect(() => saveState(createDefaultState())).not.toThrow();
    spy.mockRestore();
  });

  it('fyller på sheetType och clock för ett tillstånd sparat innan klockfunktionen fanns', () => {
    // isAppState() är en medvetet ytlig kontroll som inte känner av
    // sheetType/clock — ett äldre sparat tillstånd (utan de fälten) ska ändå
    // laddas, med sheetType/clock påfyllda till sina standardvärden, i
    // stället för att komma tillbaka med dem som undefined.
    const legacyState = createDefaultState();
    // @ts-expect-error simulerar JSON sparat innan sheetType/clock fanns
    delete legacyState.sheetType;
    // @ts-expect-error se ovan
    delete legacyState.clock;
    localStorage.setItem('matteuppgifter:state:v1', JSON.stringify(legacyState));

    const loaded = loadState();
    expect(loaded?.sheetType).toBe('arithmetic');
    expect(loaded?.clock).toBeDefined();
    expect(loaded?.clock.steps).toEqual(createDefaultState().clock.steps);
  });

  it('fyller på nyare document-fält för ett tillstånd sparat innan de fanns', () => {
    // Samma klass av problem som klock-testet ovan, men ETT STEG NER: fälten
    // saknas inuti `document`/`document.header`, inte på toppnivån. Ett
    // tillstånd sparat innan instructions/exampleFirst fanns gav annars
    // `instructions: undefined`, vilket skrev ut den bokstavliga texten
    // "undefined" i formuläret och i bladets sidhuvud.
    const legacyState = createDefaultState();
    // @ts-expect-error simulerar JSON sparat innan header.instructions fanns
    delete legacyState.document.header.instructions;
    // @ts-expect-error se ovan
    delete legacyState.document.exampleFirst;
    // @ts-expect-error simulerar JSON sparat innan showSeed fanns
    delete legacyState.document.showSeed;
    localStorage.setItem('matteuppgifter:state:v1', JSON.stringify(legacyState));

    const loaded = loadState();
    expect(loaded?.document.header.instructions).toBe('');
    expect(loaded?.document.exampleFirst).toBe(false);
    expect(loaded?.document.showSeed).toBe(true);
    // Fälten som FANNS ska inte skrivas över av standardvärdena.
    expect(loaded?.document.header.title).toBe(legacyState.document.header.title);
  });

  it('fyller på pattern för ett tillstånd sparat innan mönsterbladet fanns', () => {
    // Samma klass av problem som klock-testet ovan, men för fältet som
    // tillkom med mönsterbladet.
    const legacyState = createDefaultState();
    // @ts-expect-error simulerar JSON sparat innan pattern fanns
    delete legacyState.pattern;
    localStorage.setItem('matteuppgifter:state:v1', JSON.stringify(legacyState));

    const loaded = loadState();
    expect(loaded?.pattern).toBeDefined();
    expect(loaded?.pattern.steps).toEqual(createDefaultState().pattern.steps);
  });

  it('fyller på equation för ett tillstånd sparat innan ekvationsbladet fanns', () => {
    const legacyState = createDefaultState();
    // @ts-expect-error simulerar JSON sparat innan equation fanns
    delete legacyState.equation;
    localStorage.setItem('matteuppgifter:state:v1', JSON.stringify(legacyState));

    const loaded = loadState();
    expect(loaded?.equation).toBeDefined();
    expect(loaded?.equation.operations).toEqual(createDefaultState().equation.operations);
  });

  it('fyller på measurement för ett tillstånd sparat innan enhetsbytesbladet fanns', () => {
    const legacyState = createDefaultState();
    // @ts-expect-error simulerar JSON sparat innan measurement fanns
    delete legacyState.measurement;
    localStorage.setItem('matteuppgifter:state:v1', JSON.stringify(legacyState));

    const loaded = loadState();
    expect(loaded?.measurement).toBeDefined();
    expect(loaded?.measurement.quantities).toEqual(createDefaultState().measurement.quantities);
  });

  it('fyller på decimal för ett tillstånd sparat innan decimaltalsbladet fanns', () => {
    const legacyState = createDefaultState();
    // @ts-expect-error simulerar JSON sparat innan decimal fanns
    delete legacyState.decimal;
    localStorage.setItem('matteuppgifter:state:v1', JSON.stringify(legacyState));

    const loaded = loadState();
    expect(loaded?.decimal).toBeDefined();
    expect(loaded?.decimal.factors).toEqual(createDefaultState().decimal.factors);
  });

  it('fyller på decimal.allowDecimalAnswers som PÅ för ett sparat tillstånd från innan inställningen fanns', () => {
    const legacyState = createDefaultState();
    // @ts-expect-error simulerar JSON sparat innan allowDecimalAnswers fanns
    delete legacyState.decimal.allowDecimalAnswers;
    localStorage.setItem('matteuppgifter:state:v1', JSON.stringify(legacyState));

    const loaded = loadState();
    // Standarden för NYA blad är AV (heltalssvar), men ett tillstånd sparat
    // innan inställningen fanns hade det gamla, obegränsade beteendet och
    // ska fortsätta ge exakt samma blad, se state/storage.ts.
    expect(loaded?.decimal.allowDecimalAnswers).toBe(true);
  });

  it('fyller på numberline för ett tillstånd sparat innan tallinje-/hundrutabladet fanns', () => {
    const legacyState = createDefaultState();
    // @ts-expect-error simulerar JSON sparat innan numberline fanns
    delete legacyState.numberline;
    localStorage.setItem('matteuppgifter:state:v1', JSON.stringify(legacyState));

    const loaded = loadState();
    expect(loaded?.numberline).toBeDefined();
    expect(loaded?.numberline.figures).toEqual(createDefaultState().numberline.figures);
  });

  it('fyller på coordinate för ett tillstånd sparat innan koordinatsystembladet fanns', () => {
    const legacyState = createDefaultState();
    // @ts-expect-error simulerar JSON sparat innan coordinate fanns
    delete legacyState.coordinate;
    localStorage.setItem('matteuppgifter:state:v1', JSON.stringify(legacyState));

    const loaded = loadState();
    expect(loaded?.coordinate).toBeDefined();
    expect(loaded?.coordinate.quadrants).toEqual(createDefaultState().coordinate.quadrants);
  });

  it('fyller på measurement.units för ett tillstånd sparat innan enhetsvalet fanns', () => {
    const legacyState = createDefaultState();
    legacyState.measurement.quantities = ['mass'];
    // @ts-expect-error simulerar JSON sparat innan measurement.units fanns
    delete legacyState.measurement.units;
    localStorage.setItem('matteuppgifter:state:v1', JSON.stringify(legacyState));

    const loaded = loadState();
    expect(loaded?.measurement.units).toEqual(createDefaultState().measurement.units);
    // Övriga fält (t.ex. quantities) ska inte skrivas över av standardvärdena.
    expect(loaded?.measurement.quantities).toEqual(['mass']);
  });

  it('behåller egna document-värden som skiljer sig från standardvärdena', () => {
    const state = createDefaultState();
    state.document.header.title = 'Läxa vecka 7';
    state.document.header.instructions = 'Rita visarna.';
    state.document.exampleFirst = true;
    state.document.fontSizePt = 20;
    saveState(state);

    expect(loadState()).toEqual(state);
  });
});
