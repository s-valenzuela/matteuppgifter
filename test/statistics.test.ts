import { describe, expect, it } from 'vitest';
import {
  DIAGRAM_STEP,
  generateStatisticsProblems,
  isStatisticsTableProblem,
} from '../src/core/statistics';
import { formatDecimal1 } from '../src/core/numberFormat';
import type { StatisticsGeneratorConfig } from '../src/types';

function baseConfig(overrides: Partial<StatisticsGeneratorConfig> = {}): StatisticsGeneratorConfig {
  return {
    directions: ['mean', 'median', 'mode', 'table', 'diagram'],
    valueRange: { min: 2, max: 20 },
    count: 8,
    avoidDuplicates: true,
    seed: 1,
    ...overrides,
  };
}

describe('generateStatisticsProblems', () => {
  it('genererar begärt antal uppgifter', () => {
    expect(generateStatisticsProblems(baseConfig({ count: 7 }))).toHaveLength(7);
  });

  it('returnerar en tom lista för count 0 eller mindre', () => {
    expect(generateStatisticsProblems(baseConfig({ count: 0 }))).toEqual([]);
    expect(generateStatisticsProblems(baseConfig({ count: -3 }))).toEqual([]);
  });

  it('samma seed ger exakt samma uppgifter, en annan seed ger andra', () => {
    const a = generateStatisticsProblems(baseConfig({ seed: 42 }));
    const b = generateStatisticsProblems(baseConfig({ seed: 42 }));
    const c = generateStatisticsProblems(baseConfig({ seed: 43 }));
    expect(a).toEqual(b);
    expect(a).not.toEqual(c);
  });

  it('bara valda uppgiftstyper förekommer', () => {
    const meanOnly = generateStatisticsProblems(
      baseConfig({ directions: ['mean'], count: 20, avoidDuplicates: false }),
    );
    expect(meanOnly.every((p) => p.direction === 'mean')).toBe(true);

    const tableOnly = generateStatisticsProblems(
      baseConfig({ directions: ['table'], count: 20, avoidDuplicates: false }),
    );
    expect(tableOnly.every((p) => p.direction === 'table')).toBe(true);
  });

  it('typvärdet har alltid ett entydigt svar', () => {
    const problems = generateStatisticsProblems(
      baseConfig({ directions: ['mode'], count: 30, avoidDuplicates: false }),
    );
    for (const p of problems) {
      if (p.direction !== 'mode') continue;
      const counts = new Map<number, number>();
      for (const v of p.values) counts.set(v, (counts.get(v) ?? 0) + 1);
      const max = Math.max(...counts.values());
      expect([...counts.values()].filter((c) => c === max)).toHaveLength(1);
      expect(
        String(max > 1 ? [...counts.entries()].find(([, c]) => c === max)![0] : p.answer),
      ).toBe(p.answer);
    }
  });

  it('medelvärdet formateras med "~" när det inte går jämnt ut', () => {
    const problems = generateStatisticsProblems(
      baseConfig({ directions: ['mean'], count: 30, avoidDuplicates: false }),
    );
    for (const p of problems) {
      if (p.direction !== 'mean') continue;
      const sum = p.values.reduce((a, b) => a + b, 0);
      expect(p.answer).toBe(formatDecimal1(sum / p.values.length));
    }
  });

  it('"flest"/"färst" pekar på den kategori som faktiskt har flest/färst', () => {
    const problems = generateStatisticsProblems(
      baseConfig({ directions: ['table', 'diagram'], count: 40, avoidDuplicates: false }),
    );
    for (const p of problems) {
      if (!isStatisticsTableProblem(p)) continue;
      if (p.question === 'most') {
        const index = p.categories.indexOf(p.answer);
        expect(p.counts[index]).toBe(Math.max(...p.counts));
      }
      if (p.question === 'least') {
        const index = p.categories.indexOf(p.answer);
        expect(p.counts[index]).toBe(Math.min(...p.counts));
      }
    }
  });

  it('diagramuppgifternas antal snäpps till en multipel av DIAGRAM_STEP', () => {
    const problems = generateStatisticsProblems(
      baseConfig({ directions: ['diagram'], count: 20, avoidDuplicates: false }),
    );
    for (const p of problems) {
      if (!isStatisticsTableProblem(p)) continue;
      for (const count of p.counts) {
        expect(count % DIAGRAM_STEP).toBe(0);
      }
    }
  });

  it('hänger inte när fler uppgifter begärs än poolen rymmer', () => {
    const problems = generateStatisticsProblems(
      baseConfig({ valueRange: { min: 2, max: 4 }, count: 100 }),
    );
    expect(problems).toHaveLength(100);
  });
});
