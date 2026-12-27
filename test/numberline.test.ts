import { describe, expect, it } from 'vitest';
import { generateNumberLineProblems, numberLinePoolSize } from '../src/core/numberline';
import type { NumberLineGeneratorConfig } from '../src/types';

function baseConfig(overrides: Partial<NumberLineGeneratorConfig> = {}): NumberLineGeneratorConfig {
  return {
    figures: ['line', 'chart'],
    operations: { add: true, sub: true },
    lineMax: 20,
    operandRange: { min: 1, max: 9 },
    count: 12,
    avoidDuplicates: true,
    seed: 1,
    ...overrides,
  };
}

function crossesTen(op: 'add' | 'sub', a: number, b: number): boolean {
  const onesA = ((a % 10) + 10) % 10;
  const onesB = ((b % 10) + 10) % 10;
  return op === 'add' ? onesA + onesB >= 10 : onesA < onesB;
}

describe('generateNumberLineProblems', () => {
  it('genererar begärt antal uppgifter', () => {
    expect(generateNumberLineProblems(baseConfig({ count: 7 }))).toHaveLength(7);
  });

  it('returnerar en tom lista för count 0 eller mindre', () => {
    expect(generateNumberLineProblems(baseConfig({ count: 0 }))).toEqual([]);
    expect(generateNumberLineProblems(baseConfig({ count: -3 }))).toEqual([]);
  });

  it('returnerar en tom lista om inget räknesätt är påslaget', () => {
    expect(
      generateNumberLineProblems(baseConfig({ operations: { add: false, sub: false } })),
    ).toEqual([]);
  });

  it('samma seed ger exakt samma uppgifter, en annan seed ger andra', () => {
    const a = generateNumberLineProblems(baseConfig({ seed: 42 }));
    const b = generateNumberLineProblems(baseConfig({ seed: 42 }));
    const c = generateNumberLineProblems(baseConfig({ seed: 43 }));
    expect(a).toEqual(b);
    expect(a).not.toEqual(c);
  });

  it('varje uppgift kräver tiotalsövergång', () => {
    const problems = generateNumberLineProblems(baseConfig({ count: 50, avoidDuplicates: false }));
    for (const p of problems) {
      expect(crossesTen(p.op, p.a, p.b)).toBe(true);
    }
  });

  it('subtraktion korsar faktiskt en tia (minuenden är tvåsiffrig)', () => {
    // Regression: med standardintervallet operandRange 1–9 kunde a och b
    // tidigare bli ensiffriga båda två, vilket gör en äkta tiotalsövergång
    // matematiskt omöjlig vid subtraktion (se core/numberline.ts).
    const problems = generateNumberLineProblems(
      baseConfig({
        figures: ['line'],
        operations: { add: false, sub: true },
        count: 30,
        avoidDuplicates: false,
      }),
    );
    expect(problems.length).toBeGreaterThan(0);
    for (const p of problems) {
      expect(p.a).toBeGreaterThanOrEqual(10);
    }
  });

  it('svaret stämmer med räknesättet', () => {
    const problems = generateNumberLineProblems(baseConfig({ count: 50, avoidDuplicates: false }));
    for (const p of problems) {
      expect(p.answer).toBe(p.op === 'add' ? p.a + p.b : p.a - p.b);
    }
  });

  it('bara valda figurer förekommer', () => {
    const lineOnly = generateNumberLineProblems(
      baseConfig({ figures: ['line'], count: 30, avoidDuplicates: false }),
    );
    expect(lineOnly.every((p) => p.figure === 'line')).toBe(true);

    const chartOnly = generateNumberLineProblems(
      baseConfig({ figures: ['chart'], count: 30, avoidDuplicates: false }),
    );
    expect(chartOnly.every((p) => p.figure === 'chart')).toBe(true);
  });

  it('bara valda räknesätt förekommer', () => {
    const addOnly = generateNumberLineProblems(
      baseConfig({ operations: { add: true, sub: false }, count: 30, avoidDuplicates: false }),
    );
    expect(addOnly.every((p) => p.op === 'add')).toBe(true);
  });

  it('figure "line" håller sig inom lineMax och har lineMax satt', () => {
    const problems = generateNumberLineProblems(
      baseConfig({ figures: ['line'], lineMax: 20, count: 40, avoidDuplicates: false }),
    );
    for (const p of problems) {
      expect(p.lineMax).toBe(20);
      expect(p.a).toBeGreaterThanOrEqual(0);
      expect(p.a).toBeLessThanOrEqual(20);
      expect(p.answer).toBeGreaterThanOrEqual(0);
      expect(p.answer).toBeLessThanOrEqual(20);
    }
  });

  it('figure "chart" håller sig inom 1–100 och saknar lineMax', () => {
    const problems = generateNumberLineProblems(
      baseConfig({
        figures: ['chart'],
        operandRange: { min: 1, max: 90 },
        count: 40,
        avoidDuplicates: false,
      }),
    );
    for (const p of problems) {
      expect(p.lineMax).toBeUndefined();
      expect(p.answer).toBeGreaterThanOrEqual(1);
      expect(p.answer).toBeLessThanOrEqual(100);
    }
  });

  it('en ogiltig lineMax rätas ut till 20', () => {
    const problems = generateNumberLineProblems(
      baseConfig({ figures: ['line'], lineMax: 17, count: 10, avoidDuplicates: false }),
    );
    expect(problems.every((p) => p.lineMax === 20)).toBe(true);
  });

  it('hänger inte när fler uppgifter begärs än poolen rymmer', () => {
    const problems = generateNumberLineProblems(
      baseConfig({ operandRange: { min: 1, max: 2 }, count: 30 }),
    );
    expect(problems).toHaveLength(30);
  });

  it('allowNegative: lineMin blir -lineMax och svaret kan bli negativt', () => {
    const problems = generateNumberLineProblems(
      baseConfig({
        figures: ['line'],
        operations: { add: false, sub: true },
        lineMax: 20,
        allowNegative: true,
        count: 60,
        avoidDuplicates: false,
      }),
    );
    expect(problems.length).toBeGreaterThan(0);
    for (const p of problems) {
      expect(p.lineMin).toBe(-20);
      expect(p.answer).toBeGreaterThanOrEqual(-20);
      expect(p.answer).toBeLessThanOrEqual(20);
    }
    expect(problems.some((p) => p.answer < 0)).toBe(true);
  });

  it('allowNegative satt men utan "line" bland figurerna ger lineMin 0 (hundrutan påverkas inte)', () => {
    const problems = generateNumberLineProblems(
      baseConfig({
        figures: ['chart'],
        allowNegative: true,
        count: 20,
        avoidDuplicates: false,
      }),
    );
    for (const p of problems) {
      expect(p.lineMin).toBeUndefined();
      expect(p.answer).toBeGreaterThanOrEqual(1);
    }
  });

  it('allowNegative av (standard) håller svaret icke-negativt som förut', () => {
    const problems = generateNumberLineProblems(
      baseConfig({
        figures: ['line'],
        operations: { add: false, sub: true },
        count: 40,
        avoidDuplicates: false,
      }),
    );
    for (const p of problems) {
      expect(p.lineMin).toBe(0);
      expect(p.answer).toBeGreaterThanOrEqual(0);
    }
  });
});

describe('numberLinePoolSize', () => {
  it('växer med talområdet', () => {
    const small = numberLinePoolSize(baseConfig({ operandRange: { min: 1, max: 3 } }));
    const large = numberLinePoolSize(baseConfig({ operandRange: { min: 1, max: 9 } }));
    expect(large).toBeGreaterThan(small);
  });
});
