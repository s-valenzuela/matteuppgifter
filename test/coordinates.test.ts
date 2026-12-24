import { describe, expect, it } from 'vitest';
import { coordinatePoolSize, generateCoordinateProblems } from '../src/core/coordinates';
import type { CoordinateGeneratorConfig } from '../src/types';

function baseConfig(overrides: Partial<CoordinateGeneratorConfig> = {}): CoordinateGeneratorConfig {
  return {
    directions: ['read', 'plot'],
    quadrants: 'first',
    gridMax: 10,
    count: 8,
    avoidDuplicates: true,
    seed: 1,
    ...overrides,
  };
}

describe('generateCoordinateProblems', () => {
  it('genererar begärt antal uppgifter', () => {
    expect(generateCoordinateProblems(baseConfig({ count: 7 }))).toHaveLength(7);
  });

  it('returnerar en tom lista för count 0 eller mindre', () => {
    expect(generateCoordinateProblems(baseConfig({ count: 0 }))).toEqual([]);
    expect(generateCoordinateProblems(baseConfig({ count: -3 }))).toEqual([]);
  });

  it('samma seed ger exakt samma uppgifter, en annan seed ger andra', () => {
    const a = generateCoordinateProblems(baseConfig({ seed: 42 }));
    const b = generateCoordinateProblems(baseConfig({ seed: 42 }));
    const c = generateCoordinateProblems(baseConfig({ seed: 43 }));
    expect(a).toEqual(b);
    expect(a).not.toEqual(c);
  });

  it('kvadranter "first" håller x/y inom 0..gridMax', () => {
    const problems = generateCoordinateProblems(
      baseConfig({ quadrants: 'first', gridMax: 10, count: 50, avoidDuplicates: false }),
    );
    for (const p of problems) {
      expect(p.x).toBeGreaterThanOrEqual(0);
      expect(p.x).toBeLessThanOrEqual(10);
      expect(p.y).toBeGreaterThanOrEqual(0);
      expect(p.y).toBeLessThanOrEqual(10);
    }
  });

  it('kvadranter "four" tillåter negativa tal inom -gridMax..gridMax', () => {
    const problems = generateCoordinateProblems(
      baseConfig({ quadrants: 'four', gridMax: 10, count: 50, avoidDuplicates: false }),
    );
    for (const p of problems) {
      expect(p.x).toBeGreaterThanOrEqual(-10);
      expect(p.x).toBeLessThanOrEqual(10);
      expect(p.y).toBeGreaterThanOrEqual(-10);
      expect(p.y).toBeLessThanOrEqual(10);
    }
    expect(problems.some((p) => p.x < 0 || p.y < 0)).toBe(true);
  });

  it('bara valda uppgiftstyper förekommer', () => {
    const readOnly = generateCoordinateProblems(
      baseConfig({ directions: ['read'], count: 30, avoidDuplicates: false }),
    );
    expect(readOnly.every((p) => p.direction === 'read')).toBe(true);

    const plotOnly = generateCoordinateProblems(
      baseConfig({ directions: ['plot'], count: 30, avoidDuplicates: false }),
    );
    expect(plotOnly.every((p) => p.direction === 'plot')).toBe(true);
  });

  it('varje punkt märks med en bokstav, i ordning', () => {
    const problems = generateCoordinateProblems(baseConfig({ count: 5 }));
    expect(problems.map((p) => p.label)).toEqual(['A', 'B', 'C', 'D', 'E']);
  });

  it('hänger inte när fler uppgifter begärs än poolen rymmer', () => {
    const problems = generateCoordinateProblems(
      baseConfig({ gridMax: 5, quadrants: 'first', count: 100 }),
    );
    expect(problems).toHaveLength(100);
  });
});

describe('coordinatePoolSize', () => {
  it('växer med rutnätets storlek', () => {
    const small = coordinatePoolSize(baseConfig({ gridMax: 5 }));
    const large = coordinatePoolSize(baseConfig({ gridMax: 10 }));
    expect(large).toBeGreaterThan(small);
  });

  it('är större för fyra kvadranter än för bara positiva tal, givet samma gridMax', () => {
    const first = coordinatePoolSize(baseConfig({ quadrants: 'first', gridMax: 10 }));
    const four = coordinatePoolSize(baseConfig({ quadrants: 'four', gridMax: 10 }));
    expect(four).toBeGreaterThan(first);
  });
});
