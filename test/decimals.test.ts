import { describe, expect, it } from 'vitest';
import { DECIMAL_FACTORS, decimalPoolSize, generateDecimalProblems } from '../src/core/decimals';
import type { DecimalGeneratorConfig } from '../src/types';

const ALL_FACTOR_VALUES = DECIMAL_FACTORS.map((f) => f.value);

function baseConfig(overrides: Partial<DecimalGeneratorConfig> = {}): DecimalGeneratorConfig {
  return {
    operations: { mul: true, div: true },
    factors: [...ALL_FACTOR_VALUES],
    wholeRange: { min: 1, max: 12 },
    count: 12,
    avoidDuplicates: true,
    allowDecimalAnswers: true,
    seed: 1,
    ...overrides,
  };
}

describe('generateDecimalProblems', () => {
  it('genererar begärt antal uppgifter', () => {
    expect(generateDecimalProblems(baseConfig({ count: 7 }))).toHaveLength(7);
  });

  it('returnerar en tom lista för count 0 eller mindre', () => {
    expect(generateDecimalProblems(baseConfig({ count: 0 }))).toEqual([]);
    expect(generateDecimalProblems(baseConfig({ count: -3 }))).toEqual([]);
  });

  it('returnerar en tom lista när inget räknesätt är valt', () => {
    const problems = generateDecimalProblems(
      baseConfig({ operations: { mul: false, div: false } }),
    );
    expect(problems).toEqual([]);
  });

  it('returnerar en tom lista när ingen decimalfaktor är ikryssad', () => {
    const problems = generateDecimalProblems(baseConfig({ factors: [] }));
    expect(problems).toEqual([]);
  });

  it('samma seed ger exakt samma uppgifter, en annan seed ger andra', () => {
    const a = generateDecimalProblems(baseConfig({ seed: 42 }));
    const b = generateDecimalProblems(baseConfig({ seed: 42 }));
    const c = generateDecimalProblems(baseConfig({ seed: 43 }));
    expect(a).toEqual(b);
    expect(a).not.toEqual(c);
  });

  it('respekterar vilka räknesätt som är valda', () => {
    for (const op of ['mul', 'div'] as const) {
      const operations = { mul: false, div: false };
      operations[op] = true;
      const problems = generateDecimalProblems(baseConfig({ operations, count: 30 }));
      expect(problems.length).toBeGreaterThan(0);
      expect(problems.every((p) => p.op === op)).toBe(true);
    }
  });

  it('b är alltid en av de ikryssade decimalfaktorerna, aldrig en fri slumpad decimal', () => {
    const factors = [0.25, 0.5];
    const problems = generateDecimalProblems(
      baseConfig({ factors, count: 60, avoidDuplicates: false }),
    );
    for (const p of problems) {
      expect(factors).toContain(p.b);
    }
  });

  it('multiplikation: a är alltid ett heltal inom wholeRange, svaret = a × b', () => {
    const problems = generateDecimalProblems(
      baseConfig({
        operations: { mul: true, div: false },
        wholeRange: { min: 1, max: 20 },
        count: 60,
        avoidDuplicates: false,
      }),
    );
    expect(problems.length).toBeGreaterThan(0);
    for (const p of problems) {
      expect(Number.isInteger(p.a)).toBe(true);
      expect(p.a).toBeGreaterThanOrEqual(1);
      expect(p.a).toBeLessThanOrEqual(20);
      expect(p.answer).toBeCloseTo(p.a * p.b, 9);
    }
  });

  it('division: svaret är alltid ett rent heltal inom wholeRange, a = svaret × b', () => {
    const problems = generateDecimalProblems(
      baseConfig({
        operations: { mul: false, div: true },
        wholeRange: { min: 1, max: 20 },
        count: 60,
        avoidDuplicates: false,
      }),
    );
    expect(problems.length).toBeGreaterThan(0);
    for (const p of problems) {
      expect(Number.isInteger(p.answer)).toBe(true);
      expect(p.answer).toBeGreaterThanOrEqual(1);
      expect(p.answer).toBeLessThanOrEqual(20);
      expect(p.a).toBeCloseTo(p.answer * p.b, 9);
    }
  });

  it('ger inget flyttalsbrus — svaret har aldrig fler decimaler än faktorn', () => {
    // Klassikern 7 × 0,1 === 0.7000000000000001 i rå JS-flyttalsmultiplikation
    // — generatorn ska aldrig producera ett sådant brusigt värde, se
    // multiplyByFactor i core/decimals.ts.
    const problems = generateDecimalProblems(
      baseConfig({
        operations: { mul: true, div: false },
        factors: [0.1],
        wholeRange: { min: 1, max: 20 },
        count: 20,
        avoidDuplicates: false,
      }),
    );
    for (const p of problems) {
      const text = String(p.answer);
      const decimalsInText = text.includes('.') ? text.split('.')[1].length : 0;
      expect(decimalsInText).toBeLessThanOrEqual(1);
    }
  });

  it('undviker dubbletter så länge poolen räcker till', () => {
    const problems = generateDecimalProblems(
      baseConfig({
        operations: { mul: true, div: false },
        factors: [...ALL_FACTOR_VALUES],
        wholeRange: { min: 1, max: 20 },
        count: 20,
      }),
    );
    const keys = problems.map((p) => `${p.op}:${p.a}:${p.b}`);
    expect(new Set(keys).size).toBe(keys.length);
  });

  it('allowDecimalAnswers: false tvingar multiplikationens svar till ett rent heltal', () => {
    const problems = generateDecimalProblems(
      baseConfig({
        operations: { mul: true, div: false },
        factors: [...ALL_FACTOR_VALUES],
        wholeRange: { min: 1, max: 40 },
        count: 60,
        avoidDuplicates: false,
        allowDecimalAnswers: false,
      }),
    );
    expect(problems.length).toBeGreaterThan(0);
    for (const p of problems) {
      expect(Number.isInteger(p.answer)).toBe(true);
    }
  });

  it('allowDecimalAnswers: true tillåter decimalsvar vid multiplikation (gammalt beteende)', () => {
    const problems = generateDecimalProblems(
      baseConfig({
        operations: { mul: true, div: false },
        factors: [0.25],
        wholeRange: { min: 1, max: 20 },
        count: 60,
        avoidDuplicates: false,
        allowDecimalAnswers: true,
      }),
    );
    expect(problems.some((p) => !Number.isInteger(p.answer))).toBe(true);
  });

  it('hänger inte när fler uppgifter begärs än poolen rymmer', () => {
    const problems = generateDecimalProblems(
      baseConfig({
        operations: { mul: true, div: false },
        factors: [0.5],
        wholeRange: { min: 1, max: 2 },
        count: 30,
      }),
    );
    expect(problems).toHaveLength(30);
  });
});

describe('decimalPoolSize', () => {
  it('växer med talområdet, antalet räknesätt och antalet ikryssade faktorer', () => {
    const small = decimalPoolSize(
      baseConfig({ wholeRange: { min: 1, max: 2 }, operations: { mul: true, div: false } }),
    );
    const large = decimalPoolSize(baseConfig({ wholeRange: { min: 1, max: 20 } }));
    expect(large).toBeGreaterThan(small);
  });

  it('är alltid minst 1, även för ett urartat talområde', () => {
    const size = decimalPoolSize(baseConfig({ wholeRange: { min: 0, max: 0 } }));
    expect(size).toBeGreaterThanOrEqual(1);
  });
});
