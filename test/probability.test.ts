import { describe, expect, it } from 'vitest';
import {
  generateProbabilityProblems,
  isProbabilitySpinnerProblem,
  PROBABILITY_DIRECTIONS,
} from '../src/core/probability';
import type { ProbabilityGeneratorConfig } from '../src/types';

function baseConfig(
  overrides: Partial<ProbabilityGeneratorConfig> = {},
): ProbabilityGeneratorConfig {
  return {
    directions: ['dice', 'bag', 'spinner', 'combinatorics'],
    valueRange: { min: 2, max: 8 },
    count: 8,
    avoidDuplicates: true,
    seed: 1,
    ...overrides,
  };
}

function fractionParts(answer: string): [number, number] {
  const [num, den] = answer.split('/').map(Number);
  return [num, den];
}

describe('generateProbabilityProblems', () => {
  it('genererar begärt antal uppgifter', () => {
    expect(generateProbabilityProblems(baseConfig({ count: 7 }))).toHaveLength(7);
  });

  it('returnerar en tom lista för count 0 eller mindre', () => {
    expect(generateProbabilityProblems(baseConfig({ count: 0 }))).toEqual([]);
    expect(generateProbabilityProblems(baseConfig({ count: -3 }))).toEqual([]);
  });

  it('samma seed ger exakt samma uppgifter, en annan seed ger andra', () => {
    const a = generateProbabilityProblems(baseConfig({ seed: 42 }));
    const b = generateProbabilityProblems(baseConfig({ seed: 42 }));
    const c = generateProbabilityProblems(baseConfig({ seed: 43 }));
    expect(a).toEqual(b);
    expect(a).not.toEqual(c);
  });

  it('bara valda uppgiftstyper förekommer', () => {
    for (const direction of PROBABILITY_DIRECTIONS) {
      const problems = generateProbabilityProblems(
        baseConfig({ directions: [direction], count: 20, avoidDuplicates: false }),
      );
      expect(problems.every((p) => p.direction === direction)).toBe(true);
    }
  });

  it('tärninguppgifternas svar är ett bråk med nämnaren 6 (förkortat)', () => {
    const problems = generateProbabilityProblems(
      baseConfig({ directions: ['dice'], count: 40, avoidDuplicates: false }),
    );
    for (const p of problems) {
      const [num, den] = fractionParts(p.answer);
      expect(den).toBeLessThanOrEqual(6);
      expect(num).toBeGreaterThan(0);
      expect(num).toBeLessThanOrEqual(den);
    }
  });

  it('påsuppgifternas bråk är redan förkortat (täljare/nämnare saknar gemensam faktor > 1)', () => {
    const problems = generateProbabilityProblems(
      baseConfig({ directions: ['bag'], count: 60, avoidDuplicates: false }),
    );
    for (const p of problems) {
      const [num, den] = fractionParts(p.answer);
      expect(num).toBeGreaterThanOrEqual(0);
      expect(den).toBeGreaterThan(0);
      expect(gcd(num, den)).toBe(num === 0 ? den : 1);
    }
  });

  it('lyckohjulets fält summerar till nämnaren i svaret', () => {
    const problems = generateProbabilityProblems(
      baseConfig({ directions: ['spinner'], count: 30, avoidDuplicates: false }),
    );
    for (const p of problems) {
      if (!isProbabilitySpinnerProblem(p)) continue;
      const total = p.sectors.reduce((sum, s) => sum + s.count, 0);
      const favorable = p.sectors[p.targetIndex].count;
      expect(p.answer).toBe(reduced(favorable, total));
      expect(p.sectors.length).toBeGreaterThanOrEqual(2);
      expect(p.sectors.length).toBeLessThanOrEqual(4);
    }
  });

  it('kombinatorikens svar är produkten av de två antalen i frågetexten', () => {
    const problems = generateProbabilityProblems(
      baseConfig({ directions: ['combinatorics'], count: 30, avoidDuplicates: false }),
    );
    for (const p of problems) {
      const numbers = [...p.questionText.matchAll(/\d+/g)].map((m) => Number(m[0]));
      // De två första talen i texten är de två kategoriernas antal.
      expect(Number(p.answer)).toBe(numbers[0] * numbers[1]);
    }
  });

  it('hänger inte när fler uppgifter begärs än poolen rymmer', () => {
    const problems = generateProbabilityProblems(
      baseConfig({ directions: ['dice'], valueRange: { min: 2, max: 2 }, count: 100 }),
    );
    expect(problems).toHaveLength(100);
  });
});

function gcd(a: number, b: number): number {
  return b === 0 ? a : gcd(b, a % b);
}

function reduced(numerator: number, denominator: number): string {
  const divisor = gcd(numerator, denominator) || 1;
  return `${numerator / divisor}/${denominator / divisor}`;
}
