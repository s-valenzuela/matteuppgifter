import { describe, expect, it } from 'vitest';
import { DECIMAL_FACTORS } from '../src/core/decimals';
import { FRACTION_DENOMINATORS } from '../src/core/fractions';
import { MEASUREMENT_UNITS } from '../src/core/measurement';
import {
  validateClockConfig,
  validateConfig,
  validateCoordinateConfig,
  validateDecimalConfig,
  validateEquationConfig,
  validateFractionConfig,
  validateGeometryConfig,
  validateMeasurementConfig,
  validateNumberLineConfig,
  validatePatternConfig,
} from '../src/core/validate';
import type {
  ClockGeneratorConfig,
  CoordinateGeneratorConfig,
  DecimalGeneratorConfig,
  EquationGeneratorConfig,
  FractionGeneratorConfig,
  GeometryGeneratorConfig,
  MeasurementGeneratorConfig,
  NumberLineGeneratorConfig,
  PatternGeneratorConfig,
} from '../src/types';
import { baseConfig, opConfig } from './helpers';

function baseClockConfig(overrides: Partial<ClockGeneratorConfig> = {}): ClockGeneratorConfig {
  return {
    steps: ['hour', 'half', 'quarter', 'five'],
    directions: ['read'],
    showNumerals: true,
    showMinuteTicks: false,
    count: 12,
    avoidDuplicates: true,
    seed: 1,
    ...overrides,
  };
}

function baseFractionConfig(
  overrides: Partial<FractionGeneratorConfig> = {},
): FractionGeneratorConfig {
  return {
    denominators: [...FRACTION_DENOMINATORS],
    shapes: ['circle', 'bar'],
    directions: ['identify'],
    showPercent: false,
    additionLevel: 'easy',
    count: 12,
    avoidDuplicates: true,
    seed: 1,
    ...overrides,
  };
}

describe('validateConfig', () => {
  it('varnar när inget räknesätt är valt', () => {
    const { warnings } = validateConfig(baseConfig());
    expect(warnings.some((w) => w.includes('Inget räknesätt'))).toBe(true);
  });

  it('rätar ut ett omvänt talområde', () => {
    const config = baseConfig({
      operations: {
        add: opConfig({ enabled: true, operandRange: { min: 10, max: 2 } }),
        sub: opConfig(),
        mul: opConfig(),
        div: opConfig(),
      },
    });

    const { config: normalized } = validateConfig(config);
    expect(normalized.operations.add.operandRange).toEqual({ min: 2, max: 10 });
  });

  it('rätar ut ett omvänt resultRange', () => {
    const config = baseConfig({
      operations: {
        add: opConfig({
          enabled: true,
          operandRange: { min: 0, max: 10 },
          resultRange: { min: 8, max: 3 },
        }),
        sub: opConfig(),
        mul: opConfig(),
        div: opConfig(),
      },
    });

    const { config: normalized } = validateConfig(config);
    expect(normalized.operations.add.resultRange).toEqual({ min: 3, max: 8 });
  });

  it('normaliserar ett negativt eller icke-heltaligt antal till 0 och varnar', () => {
    const config = baseConfig({ count: -5 });
    const { config: normalized, warnings } = validateConfig(config);
    expect(normalized.count).toBe(0);
    expect(warnings.some((w) => w.includes('Antalet uppgifter'))).toBe(true);
  });

  it('lämnar ett giltigt positivt heltalsantal orört utan varning', () => {
    const config = baseConfig({
      operations: {
        add: opConfig({ enabled: true }),
        sub: opConfig(),
        mul: opConfig(),
        div: opConfig(),
      },
      count: 30,
    });
    const { config: normalized, warnings } = validateConfig(config);
    expect(normalized.count).toBe(30);
    expect(warnings.some((w) => w.includes('Antalet uppgifter'))).toBe(false);
  });

  it('varnar när avoidDuplicates inte kan tillgodoses för det begärda antalet', () => {
    const config = baseConfig({
      operations: {
        add: opConfig({ enabled: true, operandRange: { min: 0, max: 1 } }),
        sub: opConfig(),
        mul: opConfig(),
        div: opConfig(),
      },
      count: 50,
      avoidDuplicates: true,
    });

    const { warnings } = validateConfig(config);
    expect(warnings.some((w) => w.includes('addition'))).toBe(true);
  });

  it('varnar inte när talområdet räcker till för avoidDuplicates', () => {
    const config = baseConfig({
      operations: {
        add: opConfig({ enabled: true, operandRange: { min: 0, max: 50 } }),
        sub: opConfig(),
        mul: opConfig(),
        div: opConfig(),
      },
      count: 30,
      avoidDuplicates: true,
    });

    const { warnings } = validateConfig(config);
    expect(warnings).toHaveLength(0);
  });
});

describe('validateClockConfig', () => {
  it('normaliserar ett negativt antal till 0 och varnar', () => {
    const { config, warnings } = validateClockConfig(baseClockConfig({ count: -3 }));
    expect(config.count).toBe(0);
    expect(warnings.some((w) => w.includes('Antalet uppgifter'))).toBe(true);
  });

  it('varnar när avoidDuplicates inte kan tillgodoses av de ikryssade grupperna', () => {
    const { warnings } = validateClockConfig(baseClockConfig({ steps: ['hour'], count: 30 }));
    expect(warnings.some((w) => w.includes('12 unika klockslag'))).toBe(true);
  });

  it('varnar inte när de ikryssade grupperna rymmer tillräckligt många unika klockslag', () => {
    const { warnings } = validateClockConfig(
      baseClockConfig({ steps: ['hour', 'half', 'quarter', 'five'], count: 30 }),
    );
    expect(warnings).toHaveLength(0);
  });

  it('varnar inte när avoidDuplicates är avstängt, oavsett antal', () => {
    const { warnings } = validateClockConfig(
      baseClockConfig({ steps: ['hour'], count: 100, avoidDuplicates: false }),
    );
    expect(warnings).toHaveLength(0);
  });

  it('faller tillbaka till "hour" och varnar när inga grupper är ikryssade', () => {
    const { config, warnings } = validateClockConfig(baseClockConfig({ steps: [] }));
    expect(config.steps).toEqual(['hour']);
    expect(warnings.some((w) => w.includes('tidsgrupp'))).toBe(true);
  });
});

describe('validateFractionConfig', () => {
  it('normaliserar ett negativt antal till 0 och varnar', () => {
    const { config, warnings } = validateFractionConfig(baseFractionConfig({ count: -3 }));
    expect(config.count).toBe(0);
    expect(warnings.some((w) => w.includes('Antalet uppgifter'))).toBe(true);
  });

  it('varnar när avoidDuplicates inte kan tillgodoses av de ikryssade nämnarna', () => {
    const { warnings } = validateFractionConfig(
      baseFractionConfig({ denominators: [2], shapes: ['circle'], count: 30 }),
    );
    expect(warnings.some((w) => w.includes('unika bråk'))).toBe(true);
  });

  it('varnar inte när de ikryssade nämnarna rymmer tillräckligt många unika bråk', () => {
    const { warnings } = validateFractionConfig(
      baseFractionConfig({
        denominators: [...FRACTION_DENOMINATORS],
        shapes: ['circle', 'bar'],
        count: 30,
      }),
    );
    expect(warnings).toHaveLength(0);
  });

  it('varnar inte när avoidDuplicates är avstängt, oavsett antal', () => {
    const { warnings } = validateFractionConfig(
      baseFractionConfig({ denominators: [2], count: 100, avoidDuplicates: false }),
    );
    expect(warnings).toHaveLength(0);
  });

  it('faller tillbaka till alla nämnare och varnar när inga är ikryssade', () => {
    const { config, warnings } = validateFractionConfig(baseFractionConfig({ denominators: [] }));
    expect(config.denominators).toEqual([...FRACTION_DENOMINATORS]);
    expect(warnings.some((w) => w.includes('nämnare'))).toBe(true);
  });
});

describe('validateGeometryConfig', () => {
  function baseGeometryConfig(
    overrides: Partial<GeometryGeneratorConfig> = {},
  ): GeometryGeneratorConfig {
    return {
      shapes: ['rectangle'],
      measures: ['area'],
      sideRange: { min: 2, max: 10 },
      showUnits: true,
      count: 12,
      avoidDuplicates: true,
      seed: 1,
      ...overrides,
    };
  }

  it('rätar ut ett negativt antal uppgifter och varnar', () => {
    const { config, warnings } = validateGeometryConfig(baseGeometryConfig({ count: -3 }));
    expect(config.count).toBe(0);
    expect(warnings.some((w) => w.includes('Antalet uppgifter'))).toBe(true);
  });

  it('höjer mått under 1 cm till 1 och varnar — en sida på 0 cm ger ingen figur', () => {
    const { config, warnings } = validateGeometryConfig(
      baseGeometryConfig({ sideRange: { min: -4, max: 0 } }),
    );
    expect(config.sideRange.min).toBeGreaterThanOrEqual(1);
    expect(config.sideRange.max).toBeGreaterThanOrEqual(1);
    expect(warnings.some((w) => w.includes('Måtten'))).toBe(true);
  });

  it('vänder ett omvänt intervall rätt', () => {
    const { config } = validateGeometryConfig(
      baseGeometryConfig({ sideRange: { min: 12, max: 3 } }),
    );
    expect(config.sideRange.min).toBeLessThanOrEqual(config.sideRange.max);
  });

  it('varnar när fler unika uppgifter begärs än inställningarna rymmer', () => {
    const { warnings } = validateGeometryConfig(
      baseGeometryConfig({
        shapes: ['circle'],
        measures: ['area'],
        sideRange: { min: 1, max: 3 },
        count: 40,
      }),
    );
    expect(warnings.some((w) => w.includes('unika uppgifter'))).toBe(true);
  });

  it('varnar inte för en rimlig konfiguration', () => {
    const { warnings } = validateGeometryConfig(baseGeometryConfig());
    expect(warnings).toEqual([]);
  });
});

describe('validatePatternConfig', () => {
  function basePatternConfig(
    overrides: Partial<PatternGeneratorConfig> = {},
  ): PatternGeneratorConfig {
    return {
      startRange: { min: 0, max: 20 },
      steps: [1, 2],
      allowDescending: false,
      termCount: 6,
      hiddenCount: 2,
      count: 10,
      avoidDuplicates: true,
      seed: 1,
      ...overrides,
    };
  }

  it('rätar ut ett negativt antal uppgifter och varnar', () => {
    const { config, warnings } = validatePatternConfig(basePatternConfig({ count: -3 }));
    expect(config.count).toBe(0);
    expect(warnings.some((w) => w.includes('Antalet uppgifter'))).toBe(true);
  });

  it('faller tillbaka till steget [1] och varnar när ingen är ikryssad', () => {
    const { config, warnings } = validatePatternConfig(basePatternConfig({ steps: [] }));
    expect(config.steps).toEqual([1]);
    expect(warnings.some((w) => w.includes('steg'))).toBe(true);
  });

  it('höjer termCount till minst 4 och varnar', () => {
    const { config, warnings } = validatePatternConfig(basePatternConfig({ termCount: 2 }));
    expect(config.termCount).toBeGreaterThanOrEqual(4);
    expect(warnings.some((w) => w.includes('termer'))).toBe(true);
  });

  it('klämmer hiddenCount mellan 1 och termCount - 2, och varnar', () => {
    const { config, warnings } = validatePatternConfig(
      basePatternConfig({ termCount: 6, hiddenCount: 99 }),
    );
    expect(config.hiddenCount).toBeLessThanOrEqual(4);
    expect(config.hiddenCount).toBeGreaterThanOrEqual(1);
    expect(warnings.some((w) => w.includes('dolda termer'))).toBe(true);

    const zero = validatePatternConfig(basePatternConfig({ termCount: 6, hiddenCount: 0 }));
    expect(zero.config.hiddenCount).toBeGreaterThanOrEqual(1);
  });

  it('vänder ett omvänt startRange rätt', () => {
    const { config } = validatePatternConfig(
      basePatternConfig({ startRange: { min: 12, max: 3 } }),
    );
    expect(config.startRange.min).toBeLessThanOrEqual(config.startRange.max);
  });

  it('varnar när fler unika talföljder begärs än inställningarna rymmer', () => {
    const { warnings } = validatePatternConfig(
      basePatternConfig({ startRange: { min: 1, max: 3 }, steps: [1], count: 40 }),
    );
    expect(warnings.some((w) => w.includes('unika talföljder'))).toBe(true);
  });

  it('varnar inte för en rimlig konfiguration', () => {
    const { warnings } = validatePatternConfig(basePatternConfig());
    expect(warnings).toEqual([]);
  });
});

describe('validateEquationConfig', () => {
  function baseEquationConfig(
    overrides: Partial<EquationGeneratorConfig> = {},
  ): EquationGeneratorConfig {
    return {
      operations: { add: true, sub: true, mul: false, div: false },
      operandRange: { min: 1, max: 20 },
      allowNegative: false,
      divisionRemainder: false,
      directions: ['symbolic'],
      wordDifficulty: 'easy',
      count: 12,
      avoidDuplicates: true,
      seed: 1,
      ...overrides,
    };
  }

  it('rätar ut ett negativt antal uppgifter och varnar', () => {
    const { config, warnings } = validateEquationConfig(baseEquationConfig({ count: -3 }));
    expect(config.count).toBe(0);
    expect(warnings.some((w) => w.includes('Antalet uppgifter'))).toBe(true);
  });

  it('faller tillbaka till addition och varnar när inget räknesätt är valt', () => {
    const { config, warnings } = validateEquationConfig(
      baseEquationConfig({ operations: { add: false, sub: false, mul: false, div: false } }),
    );
    expect(config.operations.add).toBe(true);
    expect(warnings.some((w) => w.includes('räknesätt'))).toBe(true);
  });

  it('höjer talområdet under 1 till 1 och varnar', () => {
    const { config, warnings } = validateEquationConfig(
      baseEquationConfig({ operandRange: { min: -4, max: 0 } }),
    );
    expect(config.operandRange.min).toBeGreaterThanOrEqual(1);
    expect(config.operandRange.max).toBeGreaterThanOrEqual(1);
    expect(warnings.some((w) => w.includes('Talområdet'))).toBe(true);
  });

  it('vänder ett omvänt intervall rätt', () => {
    const { config } = validateEquationConfig(
      baseEquationConfig({ operandRange: { min: 12, max: 3 } }),
    );
    expect(config.operandRange.min).toBeLessThanOrEqual(config.operandRange.max);
  });

  it('varnar när fler unika ekvationer begärs än inställningarna rymmer', () => {
    const { warnings } = validateEquationConfig(
      baseEquationConfig({
        operations: { add: true, sub: false, mul: false, div: false },
        operandRange: { min: 1, max: 2 },
        count: 40,
      }),
    );
    expect(warnings.some((w) => w.includes('unika ekvationer'))).toBe(true);
  });

  it('varnar inte för en rimlig konfiguration', () => {
    const { warnings } = validateEquationConfig(baseEquationConfig());
    expect(warnings).toEqual([]);
  });

  it('stänger av negativa tal och varnar för textuppgifter', () => {
    const { config, warnings } = validateEquationConfig(
      baseEquationConfig({ directions: ['word'], allowNegative: true }),
    );
    expect(config.allowNegative).toBe(false);
    expect(warnings.some((w) => w.includes('Negativa tal'))).toBe(true);
  });

  it('varnar inte för negativa tal när textuppgifter redan har dem avstängda', () => {
    const { warnings } = validateEquationConfig(
      baseEquationConfig({ directions: ['word'], allowNegative: false }),
    );
    expect(warnings.some((w) => w.includes('Negativa tal'))).toBe(false);
  });

  it('tvingar visningsläget till textuppgift för svårighetsgraderna medel och svår, och varnar', () => {
    for (const wordDifficulty of ['medium', 'hard'] as const) {
      const { config, warnings } = validateEquationConfig(
        baseEquationConfig({ directions: ['symbolic'], wordDifficulty }),
      );
      expect(config.directions).toEqual(['word']);
      expect(warnings.some((w) => w.includes('Medel och Svår'))).toBe(true);
    }
  });

  it('varnar inte om visningsläget redan var textuppgift för medel/svår', () => {
    const { warnings } = validateEquationConfig(
      baseEquationConfig({ directions: ['word'], wordDifficulty: 'hard' }),
    );
    expect(warnings.some((w) => w.includes('Medel och Svår'))).toBe(false);
  });

  it('varnar inte om "unika ekvationer" för medel/svår, oavsett talområde', () => {
    const { warnings } = validateEquationConfig(
      baseEquationConfig({
        directions: ['word'],
        wordDifficulty: 'hard',
        operandRange: { min: 1, max: 2 },
        count: 200,
      }),
    );
    expect(warnings.some((w) => w.includes('unika ekvationer'))).toBe(false);
  });
});

describe('validateMeasurementConfig', () => {
  function baseMeasurementConfig(
    overrides: Partial<MeasurementGeneratorConfig> = {},
  ): MeasurementGeneratorConfig {
    return {
      quantities: ['length'],
      units: {
        length: [...MEASUREMENT_UNITS.length],
        mass: [...MEASUREMENT_UNITS.mass],
        volume: [...MEASUREMENT_UNITS.volume],
        time: [...MEASUREMENT_UNITS.time],
      },
      valueRange: { min: 1, max: 200 },
      count: 10,
      avoidDuplicates: true,
      seed: 1,
      ...overrides,
    };
  }

  it('rätar ut ett negativt antal uppgifter och varnar', () => {
    const { config, warnings } = validateMeasurementConfig(baseMeasurementConfig({ count: -3 }));
    expect(config.count).toBe(0);
    expect(warnings.some((w) => w.includes('Antalet uppgifter'))).toBe(true);
  });

  it('höjer talområdet under 1 till 1 och varnar', () => {
    const { config, warnings } = validateMeasurementConfig(
      baseMeasurementConfig({ valueRange: { min: -4, max: 0 } }),
    );
    expect(config.valueRange.min).toBeGreaterThanOrEqual(1);
    expect(config.valueRange.max).toBeGreaterThanOrEqual(1);
    expect(warnings.some((w) => w.includes('Talområdet'))).toBe(true);
  });

  it('vänder ett omvänt intervall rätt', () => {
    const { config } = validateMeasurementConfig(
      baseMeasurementConfig({ valueRange: { min: 12, max: 3 } }),
    );
    expect(config.valueRange.min).toBeLessThanOrEqual(config.valueRange.max);
  });

  it('varnar när fler unika uppgifter begärs än inställningarna rymmer', () => {
    const { warnings } = validateMeasurementConfig(
      baseMeasurementConfig({ quantities: ['mass'], valueRange: { min: 1, max: 2 }, count: 40 }),
    );
    expect(warnings.some((w) => w.includes('unika uppgifter'))).toBe(true);
  });

  it('varnar inte för en rimlig konfiguration', () => {
    const { warnings } = validateMeasurementConfig(baseMeasurementConfig());
    expect(warnings).toEqual([]);
  });

  it('behåller ett giltigt, begränsat enhetsval oförändrat', () => {
    const { config, warnings } = validateMeasurementConfig(
      baseMeasurementConfig({ units: { ...baseMeasurementConfig().units, length: ['cm', 'm'] } }),
    );
    expect(config.units.length).toEqual(['cm', 'm']);
    expect(warnings).toEqual([]);
  });

  it('faller tillbaka till alla enheter och varnar när den valda storheten har färre än två ikryssade', () => {
    const { config, warnings } = validateMeasurementConfig(
      baseMeasurementConfig({
        quantities: ['length'],
        units: { ...baseMeasurementConfig().units, length: ['cm'] },
      }),
    );
    expect(config.units.length).toEqual([...MEASUREMENT_UNITS.length]);
    expect(warnings.some((w) => w.includes('längd'))).toBe(true);
  });

  it('varnar inte för en ostört storhets ogiltiga enhetsval (rättar till det tyst)', () => {
    const { config, warnings } = validateMeasurementConfig(
      baseMeasurementConfig({
        quantities: ['length'],
        units: { ...baseMeasurementConfig().units, mass: ['g'] },
      }),
    );
    expect(config.units.mass).toEqual([...MEASUREMENT_UNITS.mass]);
    expect(warnings).toEqual([]);
  });

  it('varnar för varje otillräckligt ikryssad storhet i "blandat"-läge', () => {
    const { warnings } = validateMeasurementConfig(
      baseMeasurementConfig({
        quantities: ['length', 'mass', 'volume', 'time'],
        units: { ...baseMeasurementConfig().units, mass: ['g'], time: ['s'] },
      }),
    );
    expect(warnings.some((w) => w.includes('massa'))).toBe(true);
    expect(warnings.some((w) => w.includes('tid'))).toBe(true);
  });
});

describe('validateDecimalConfig', () => {
  function baseDecimalConfig(
    overrides: Partial<DecimalGeneratorConfig> = {},
  ): DecimalGeneratorConfig {
    return {
      operations: { mul: true, div: true },
      factors: DECIMAL_FACTORS.map((f) => f.value),
      wholeRange: { min: 1, max: 12 },
      count: 12,
      avoidDuplicates: true,
      allowDecimalAnswers: false,
      seed: 1,
      ...overrides,
    };
  }

  it('rätar ut ett negativt antal uppgifter och varnar', () => {
    const { config, warnings } = validateDecimalConfig(baseDecimalConfig({ count: -3 }));
    expect(config.count).toBe(0);
    expect(warnings.some((w) => w.includes('Antalet uppgifter'))).toBe(true);
  });

  it('höjer talområdet under 1 till 1 och varnar', () => {
    const { config, warnings } = validateDecimalConfig(
      baseDecimalConfig({ wholeRange: { min: -4, max: 0 } }),
    );
    expect(config.wholeRange.min).toBeGreaterThanOrEqual(1);
    expect(config.wholeRange.max).toBeGreaterThanOrEqual(1);
    expect(warnings.some((w) => w.includes('Talområdet'))).toBe(true);
  });

  it('faller tillbaka till multiplikation och varnar när inget räknesätt är valt', () => {
    const { config, warnings } = validateDecimalConfig(
      baseDecimalConfig({ operations: { mul: false, div: false } }),
    );
    expect(config.operations).toEqual({ mul: true, div: false });
    expect(warnings.some((w) => w.includes('räknesätt'))).toBe(true);
  });

  it('behåller ett giltigt, begränsat faktorval oförändrat', () => {
    const { config, warnings } = validateDecimalConfig(baseDecimalConfig({ factors: [0.25, 0.5] }));
    expect(config.factors).toEqual([0.25, 0.5]);
    expect(warnings).toEqual([]);
  });

  it('faller tillbaka till alla faktorer och varnar när ingen giltig faktor är ikryssad', () => {
    const { config, warnings } = validateDecimalConfig(baseDecimalConfig({ factors: [] }));
    expect(config.factors).toEqual(DECIMAL_FACTORS.map((f) => f.value));
    expect(warnings.some((w) => w.includes('decimalfaktor'))).toBe(true);
  });

  it('filtrerar bort ogiltiga faktorvärden ur ett sparat/delat val', () => {
    const { config, warnings } = validateDecimalConfig(
      baseDecimalConfig({ factors: [0.25, 0.3, 0.5] }),
    );
    expect(config.factors).toEqual([0.25, 0.5]);
    expect(warnings).toEqual([]);
  });

  it('varnar när fler unika uppgifter begärs än inställningarna rymmer', () => {
    const { warnings } = validateDecimalConfig(
      baseDecimalConfig({
        operations: { mul: true, div: false },
        factors: [0.5],
        wholeRange: { min: 1, max: 2 },
        count: 40,
      }),
    );
    expect(warnings.some((w) => w.includes('unika uppgifter'))).toBe(true);
  });

  it('varnar inte för en rimlig konfiguration', () => {
    const { warnings } = validateDecimalConfig(baseDecimalConfig());
    expect(warnings).toEqual([]);
  });
});

describe('validateNumberLineConfig', () => {
  function baseNumberLineConfig(
    overrides: Partial<NumberLineGeneratorConfig> = {},
  ): NumberLineGeneratorConfig {
    return {
      figures: ['line', 'chart'],
      operations: { add: true, sub: true },
      lineMax: 20,
      operandRange: { min: 1, max: 9 },
      count: 10,
      avoidDuplicates: true,
      seed: 1,
      ...overrides,
    };
  }

  it('rätar ut ett negativt antal uppgifter och varnar', () => {
    const { config, warnings } = validateNumberLineConfig(baseNumberLineConfig({ count: -3 }));
    expect(config.count).toBe(0);
    expect(warnings.some((w) => w.includes('Antalet uppgifter'))).toBe(true);
  });

  it('faller tillbaka till tallinje och varnar när ingen figur är vald', () => {
    const { config, warnings } = validateNumberLineConfig(baseNumberLineConfig({ figures: [] }));
    expect(config.figures).toEqual(['line']);
    expect(warnings.some((w) => w.includes('figur'))).toBe(true);
  });

  it('faller tillbaka till addition och varnar när inget räknesätt är valt', () => {
    const { config, warnings } = validateNumberLineConfig(
      baseNumberLineConfig({ operations: { add: false, sub: false } }),
    );
    expect(config.operations).toEqual({ add: true, sub: false });
    expect(warnings.some((w) => w.includes('räknesätt'))).toBe(true);
  });

  it('rätar ut en ogiltig lineMax till 20 och varnar', () => {
    const { config, warnings } = validateNumberLineConfig(baseNumberLineConfig({ lineMax: 17 }));
    expect(config.lineMax).toBe(20);
    expect(warnings.some((w) => w.includes('längd'))).toBe(true);
  });

  it('behåller en giltig lineMax oförändrad', () => {
    const { config, warnings } = validateNumberLineConfig(baseNumberLineConfig({ lineMax: 30 }));
    expect(config.lineMax).toBe(30);
    expect(warnings).toEqual([]);
  });

  it('varnar när fler unika uppgifter begärs än inställningarna rymmer', () => {
    const { warnings } = validateNumberLineConfig(
      baseNumberLineConfig({ operandRange: { min: 1, max: 2 }, count: 40 }),
    );
    expect(warnings.some((w) => w.includes('unika uppgifter'))).toBe(true);
  });

  it('varnar inte för en rimlig konfiguration', () => {
    const { warnings } = validateNumberLineConfig(baseNumberLineConfig());
    expect(warnings).toEqual([]);
  });

  it('filtrerar bort hundrutan och varnar när negativa tal är tillåtna', () => {
    const { config, warnings } = validateNumberLineConfig(
      baseNumberLineConfig({ figures: ['line', 'chart'], allowNegative: true }),
    );
    expect(config.figures).toEqual(['line']);
    expect(warnings.some((w) => w.includes('Hundrutan'))).toBe(true);
  });

  it('negativa tal med bara hundrutan vald faller tillbaka till tallinje', () => {
    const { config, warnings } = validateNumberLineConfig(
      baseNumberLineConfig({ figures: ['chart'], allowNegative: true }),
    );
    expect(config.figures).toEqual(['line']);
    expect(warnings.some((w) => w.includes('Hundrutan'))).toBe(true);
  });

  it('negativa tal med bara tallinjen vald varnar inte', () => {
    const { config, warnings } = validateNumberLineConfig(
      baseNumberLineConfig({ figures: ['line'], allowNegative: true }),
    );
    expect(config.figures).toEqual(['line']);
    expect(warnings).toEqual([]);
  });
});

describe('validateCoordinateConfig', () => {
  function baseCoordinateConfig(
    overrides: Partial<CoordinateGeneratorConfig> = {},
  ): CoordinateGeneratorConfig {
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

  it('rätar ut ett negativt antal uppgifter och varnar', () => {
    const { config, warnings } = validateCoordinateConfig(baseCoordinateConfig({ count: -3 }));
    expect(config.count).toBe(0);
    expect(warnings.some((w) => w.includes('Antalet uppgifter'))).toBe(true);
  });

  it('faller tillbaka till "Läs av" och varnar när ingen uppgiftstyp är vald', () => {
    const { config, warnings } = validateCoordinateConfig(baseCoordinateConfig({ directions: [] }));
    expect(config.directions).toEqual(['read']);
    expect(warnings.some((w) => w.includes('uppgiftstyp'))).toBe(true);
  });

  it('rätar ut en ogiltig gridMax till 10 och varnar', () => {
    const { config, warnings } = validateCoordinateConfig(baseCoordinateConfig({ gridMax: 7 }));
    expect(config.gridMax).toBe(10);
    expect(warnings.some((w) => w.includes('Rutnätets storlek'))).toBe(true);
  });

  it('behåller en giltig gridMax oförändrad', () => {
    const { config, warnings } = validateCoordinateConfig(baseCoordinateConfig({ gridMax: 5 }));
    expect(config.gridMax).toBe(5);
    expect(warnings).toEqual([]);
  });

  it('varnar när fler unika uppgifter begärs än inställningarna rymmer', () => {
    const { warnings } = validateCoordinateConfig(
      baseCoordinateConfig({ gridMax: 5, quadrants: 'first', count: 100 }),
    );
    expect(warnings.some((w) => w.includes('unika punkter'))).toBe(true);
  });

  it('varnar inte för en rimlig konfiguration', () => {
    const { warnings } = validateCoordinateConfig(baseCoordinateConfig());
    expect(warnings).toEqual([]);
  });
});
