import { describe, expect, it } from 'vitest';
import { generateClockProblems } from '../src/core/clock';
import { generateEquationProblems } from '../src/core/equations';
import { generateFractionProblems } from '../src/core/fractions';
import { generateGeometryProblems } from '../src/core/geometry';
import { generateMeasurementProblems } from '../src/core/measurement';
import { orderedSelection, pickChoice, mulberry32 } from '../src/core/rng';
import { validateEquationConfig } from '../src/core/validate';
import { renderEquationSheetToPdf, renderFractionSheetToPdf } from '../src/pdf/render';
import { decodeChoices, decodeState, encodeState } from '../src/state/urlState';
import { createDefaultState, toDocumentConfig } from '../src/ui/state';

describe('orderedSelection / pickChoice', () => {
  it('behåller den kanoniska ordningen och faller tillbaka till alla för en tom lista', () => {
    expect(orderedSelection(['c', 'a'], ['a', 'b', 'c'])).toEqual(['a', 'c']);
    expect(orderedSelection([], ['a', 'b'])).toEqual(['a', 'b']);
  });

  it('drar inget slumptal när bara ett val finns', () => {
    const rng = mulberry32(1);
    const untouched = mulberry32(1);
    expect(pickChoice(rng, ['x'])).toBe('x');
    expect(rng()).toBe(untouched());
  });
});

describe('decodeChoices', () => {
  const ALL = ['a', 'b', 'c'] as const;
  it('läser kommaseparerade listor, enkelvärden och gamla "mixed"', () => {
    expect(decodeChoices('c,a', ALL, ['b'])).toEqual(['a', 'c']);
    expect(decodeChoices('b', ALL, ['a'])).toEqual(['b']);
    expect(decodeChoices('mixed', ALL, ['a'])).toEqual(['a', 'b', 'c']);
    expect(decodeChoices('mixed', ALL, ['a'], ['a', 'b'])).toEqual(['a', 'b']);
  });

  it('faller tillbaka vid saknat eller skräpvärde', () => {
    expect(decodeChoices(null, ALL, ['b'])).toEqual(['b']);
    expect(decodeChoices('x,y', ALL, ['b'])).toEqual(['b']);
  });
});

describe('gamla länkar ger exakt samma blad som före flervalet', () => {
  // Facit framtaget med koden före ändringen (ett val per blad, med "Blandat").
  it('bråk med "Blandat" form och uppgift', () => {
    const state = decodeState('?type=fraction&fdir=mixed&fshape=mixed&fseed=5&fn=20')!;
    expect(state.fraction.directions).toEqual(['identify', 'shade', 'identifyPercent']);
    expect(generateFractionProblems(state.fraction).slice(0, 4)).toEqual([
      { numerator: 1, denominator: 4, shape: 'bar', direction: 'shade' },
      { numerator: 2, denominator: 3, shape: 'circle', direction: 'shade' },
      { numerator: 1, denominator: 2, shape: 'bar', direction: 'identifyPercent' },
      { numerator: 1, denominator: 4, shape: 'circle', direction: 'identifyPercent' },
    ]);
  });

  it('klocka med "Blandat"', () => {
    const state = decodeState('?type=clock&cdir=mixed&cseed=11&cn=20')!;
    expect(generateClockProblems(state.clock).slice(0, 4)).toEqual([
      { hour: 7, minute: 30, direction: 'digital' },
      { hour: 8, minute: 45, direction: 'digital' },
      { hour: 1, minute: 30, direction: 'digital' },
      { hour: 6, minute: 15, direction: 'digitalDraw' },
    ]);
  });

  it('enhetsbyten med "Blandat"', () => {
    const state = decodeState('?type=measurement&mq=mixed&mseed=9&mn=20')!;
    expect(generateMeasurementProblems(state.measurement).slice(0, 3)).toEqual([
      { quantity: 'length', fromValue: 29, fromUnit: 'km', toUnit: 'm', answerText: '29000' },
      { quantity: 'volume', fromValue: 53, fromUnit: 'l', toUnit: 'dl', answerText: '530' },
      { quantity: 'length', fromValue: 140, fromUnit: 'm', toUnit: 'dm', answerText: '1400' },
    ]);
  });
});

describe('flera valda uppgiftstyper', () => {
  it('bråk: "Läs av" och "Färglägg" ger båda, och inget annat', () => {
    const config = {
      ...createDefaultState().fraction,
      directions: ['identify', 'shade'] as const,
      count: 40,
      avoidDuplicates: false,
      seed: 3,
    };
    const problems = generateFractionProblems({ ...config, directions: [...config.directions] });
    expect(new Set(problems.map((p) => p.direction))).toEqual(new Set(['identify', 'shade']));
  });

  it('klocka, geometri och enhetsbyten håller sig till de valda typerna', () => {
    const base = createDefaultState();
    const clock = generateClockProblems({
      ...base.clock,
      directions: ['read', 'draw'],
      count: 40,
      seed: 1,
    });
    expect(new Set(clock.map((p) => p.direction))).toEqual(new Set(['read', 'draw']));

    const geometry = generateGeometryProblems({
      ...base.geometry,
      shapes: ['triangle', 'circle'],
      measures: ['area'],
      count: 40,
      avoidDuplicates: false,
      seed: 1,
    });
    expect(new Set(geometry.map((p) => p.shape))).toEqual(new Set(['triangle', 'circle']));
    expect(new Set(geometry.map((p) => p.measure))).toEqual(new Set(['area']));

    const measurement = generateMeasurementProblems({
      ...base.measurement,
      quantities: ['mass', 'time'],
      count: 40,
      avoidDuplicates: false,
      seed: 1,
    });
    expect(new Set(measurement.map((p) => p.quantity))).toEqual(new Set(['mass', 'time']));
  });

  it('ekvationer: symboler och textuppgifter blandas, och negativa tal stängs av', () => {
    const base = createDefaultState().equation;
    const { config } = validateEquationConfig({
      ...base,
      directions: ['symbolic', 'word'],
      allowNegative: true,
      count: 30,
      seed: 2,
    });
    expect(config.allowNegative).toBe(false);
    const problems = generateEquationProblems(config);
    expect(new Set(problems.map((p) => p.direction))).toEqual(new Set(['symbolic', 'word']));

    const doc = renderEquationSheetToPdf(
      problems,
      { ...toDocumentConfig(createDefaultState()), includeAnswerKey: true },
      { directions: config.directions, wordDifficulty: config.wordDifficulty },
    );
    expect(doc.output('arraybuffer').byteLength).toBeGreaterThan(0);
  });

  it('ekvationer Medel/Svår blir alltid textuppgifter', () => {
    const base = createDefaultState().equation;
    const problems = generateEquationProblems({
      ...base,
      directions: ['symbolic', 'word'],
      wordDifficulty: 'medium',
      count: 10,
    });
    expect(problems.every((p) => p.direction === 'word')).toBe(true);
  });

  it('bråk: procent utan figur kan blandas med figuruppgifter', () => {
    const fraction = {
      ...createDefaultState().fraction,
      directions: ['shade' as const, 'toPercent' as const],
      count: 20,
      avoidDuplicates: false,
    };
    const problems = generateFractionProblems(fraction);
    const doc = renderFractionSheetToPdf(
      problems,
      { ...toDocumentConfig(createDefaultState()), includeAnswerKey: true },
      { showPercent: false, directions: fraction.directions },
    );
    expect(doc.output('arraybuffer').byteLength).toBeGreaterThan(0);
  });

  it('flera val överlever en delad länk', () => {
    const state = createDefaultState();
    state.sheetType = 'fraction';
    state.fraction.directions = ['identify', 'shade'];
    state.fraction.shapes = ['circle', 'bar'];
    state.clock.directions = ['draw', 'digitalDraw'];
    state.geometry.measures = ['area', 'perimeter'];
    state.equation.directions = ['symbolic', 'word'];
    state.measurement.quantities = ['length', 'time'];
    const params = encodeState(state);
    expect(params.get('fdir')).toBe('identify,shade');
    const decoded = decodeState(`?${params.toString()}`)!;
    expect(decoded.fraction).toEqual(state.fraction);
    expect(decoded.clock).toEqual(state.clock);
    expect(decoded.geometry).toEqual(state.geometry);
    expect(decoded.equation).toEqual(state.equation);
    expect(decoded.measurement).toEqual(state.measurement);
  });
});
