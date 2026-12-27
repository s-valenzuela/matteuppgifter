import { describe, expect, it } from 'vitest';
import { generateClockProblems } from '../src/core/clock';
import { DECIMAL_FACTORS, generateDecimalProblems } from '../src/core/decimals';
import { FRACTION_DENOMINATORS, generateFractionProblems } from '../src/core/fractions';
import { generateProblems } from '../src/core/generate';
import { generateEquationProblems } from '../src/core/equations';
import { generateGeometryProblems } from '../src/core/geometry';
import { generateMeasurementProblems, MEASUREMENT_UNITS } from '../src/core/measurement';
import { generateCoordinateProblems } from '../src/core/coordinates';
import { generateNumberLineProblems } from '../src/core/numberline';
import { generatePatternProblems } from '../src/core/patterns';
import { A4_METRICS, computeGridLayout, computeHeaderHeightMm } from '../src/pdf/layout';
import {
  renderClockSheetToPdf,
  renderCoordinateSheetToPdf,
  renderDecimalSheetToPdf,
  renderEquationSheetToPdf,
  renderFractionSheetToPdf,
  renderGeometrySheetToPdf,
  renderMeasurementSheetToPdf,
  renderNumberLineSheetToPdf,
  renderPatternSheetToPdf,
  renderProblemsToPdf,
  type ClockDocumentOptions,
  type FractionDocumentOptions,
  type GeometryDocumentOptions,
  type PatternDocumentOptions,
} from '../src/pdf/render';
import type {
  ClockGeneratorConfig,
  CoordinateGeneratorConfig,
  DecimalGeneratorConfig,
  DocumentConfig,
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
    // 9, inte 12 som klockans motsvarighet — bråkfigurens två textrader
    // (täljare/streck/nämnare, se drawStackedFractionText) gör varje rad
    // högre än klockans enda textrad, så en 3×3-sida (inte 3×4) ryms på ett
    // A4-blad vid standardstorleken 14pt, se computeGridLayout.
    count: 9,
    avoidDuplicates: true,
    seed: 1,
    ...overrides,
  };
}

function baseDocumentConfig(overrides: Partial<DocumentConfig> = {}): DocumentConfig {
  return {
    header: { title: 'Matteuppgifter', showName: true, showDate: true, instructions: '' },
    fontSizePt: 14,
    columns: 'auto',
    layout: 'grid',
    answerStyle: 'blank',
    includeAnswerKey: false,
    exampleFirst: false,
    seed: 1,
    showSeed: true,
    ...overrides,
  };
}

describe('renderProblemsToPdf', () => {
  it('genererar en icke-tom PDF för ett litet blad', () => {
    const problems = generateProblems(
      baseConfig({
        operations: {
          add: opConfig({ enabled: true, operandRange: { min: 0, max: 20 } }),
          sub: opConfig(),
          mul: opConfig(),
          div: opConfig(),
        },
        count: 10,
      }),
    );

    const doc = renderProblemsToPdf(problems, baseDocumentConfig());
    const bytes = doc.output('arraybuffer');
    expect(bytes.byteLength).toBeGreaterThan(0);
    expect(doc.getNumberOfPages()).toBe(1);
  });

  it('lämnar en enda tom sida med bara rubriken när inga uppgifter finns', () => {
    const doc = renderProblemsToPdf([], baseDocumentConfig());
    expect(doc.getNumberOfPages()).toBe(1);
  });

  it('döljer seeden i sidfoten när showSeed är false, utan att kasta fel — delad drawFooter, gäller alla bladtyper', () => {
    const withSeed = renderProblemsToPdf([], baseDocumentConfig({ showSeed: true }));
    const withoutSeed = renderProblemsToPdf([], baseDocumentConfig({ showSeed: false }));
    expect(withoutSeed.getNumberOfPages()).toBe(1);
    // Sidfoten blir kortare utan "· seed 12345" — en grov men tillräcklig
    // signal på att texten faktiskt skiljer sig, utan att extrahera PDF-text.
    expect(withoutSeed.output('arraybuffer').byteLength).toBeLessThan(
      withSeed.output('arraybuffer').byteLength,
    );
  });

  it('matchar sidantalet från layout-beräkningen för uppgiftssidorna', () => {
    const problems = generateProblems(
      baseConfig({
        operations: {
          add: opConfig({ enabled: true, operandRange: { min: 0, max: 100 } }),
          sub: opConfig(),
          mul: opConfig(),
          div: opConfig(),
        },
        count: 250,
      }),
    );
    const config = baseDocumentConfig({ columns: 3, fontSizePt: 14 });
    const layout = computeGridLayout({
      problemCount: problems.length,
      fontSizePt: config.fontSizePt,
      columns: config.columns,
    });

    const doc = renderProblemsToPdf(problems, config);
    expect(doc.getNumberOfPages()).toBe(layout.pageCount);
  });

  it('lägger till facit-sidor sist när includeAnswerKey är satt', () => {
    const problems = generateProblems(
      baseConfig({
        operations: {
          add: opConfig({ enabled: true, operandRange: { min: 0, max: 100 } }),
          sub: opConfig(),
          mul: opConfig(),
          div: opConfig(),
        },
        count: 250,
      }),
    );
    const config = baseDocumentConfig({ columns: 3, fontSizePt: 14 });
    const layout = computeGridLayout({
      problemCount: problems.length,
      fontSizePt: config.fontSizePt,
      columns: config.columns,
    });

    const withoutKey = renderProblemsToPdf(problems, config);
    const withKey = renderProblemsToPdf(problems, { ...config, includeAnswerKey: true });

    expect(withoutKey.getNumberOfPages()).toBe(layout.pageCount);
    expect(withKey.getNumberOfPages()).toBe(layout.pageCount * 2);
  });

  it('lägger inte till facit-sidor när det inte finns några uppgifter', () => {
    const doc = renderProblemsToPdf([], baseDocumentConfig({ includeAnswerKey: true }));
    expect(doc.getNumberOfPages()).toBe(1);
  });

  it('fungerar för alla tre svarsstilar utan att kasta fel', () => {
    const problems = generateProblems(
      baseConfig({
        operations: {
          add: opConfig({ enabled: true, operandRange: { min: 0, max: 20 } }),
          sub: opConfig(),
          mul: opConfig(),
          div: opConfig(),
        },
        count: 12,
      }),
    );

    for (const answerStyle of ['blank', 'line', 'box'] as const) {
      const doc = renderProblemsToPdf(problems, baseDocumentConfig({ answerStyle }));
      expect(doc.output('arraybuffer').byteLength).toBeGreaterThan(0);
    }
  });

  it('fungerar i uppställningsläge för alla räknesätt, svarsstilar och med facit, utan att kasta fel', () => {
    const problems = generateProblems(
      baseConfig({
        operations: {
          add: opConfig({ enabled: true, operandRange: { min: 0, max: 100 } }),
          sub: opConfig({ enabled: true, operandRange: { min: 0, max: 100 }, noNegative: true }),
          mul: opConfig({ enabled: true, operandRange: { min: 0, max: 10 } }),
          div: opConfig({ enabled: true, operandRange: { min: 1, max: 10 }, allowRemainder: true }),
        },
        count: 40,
      }),
    );

    for (const answerStyle of ['blank', 'line', 'box'] as const) {
      const doc = renderProblemsToPdf(
        problems,
        baseDocumentConfig({ layout: 'vertical', answerStyle, includeAnswerKey: true }),
      );
      expect(doc.output('arraybuffer').byteLength).toBeGreaterThan(0);
      expect(doc.getNumberOfPages()).toBeGreaterThanOrEqual(2);
    }
  });

  it('skriver bara ut rubrik, namn och datum på sektionens första sida', () => {
    const problems = generateProblems(
      baseConfig({
        operations: {
          add: opConfig({ enabled: true, operandRange: { min: 0, max: 100 } }),
          sub: opConfig(),
          mul: opConfig(),
          div: opConfig(),
        },
        count: 250,
      }),
    );
    const config = baseDocumentConfig({ columns: 3, fontSizePt: 14, includeAnswerKey: true });
    const layout = computeGridLayout({
      problemCount: problems.length,
      fontSizePt: config.fontSizePt,
      columns: config.columns,
    });

    const doc = renderProblemsToPdf(problems, config);
    // Minst 2 uppgiftssidor och minst 2 facitsidor, annars testar vi inte
    // att rubriken/namnet/datumet faktiskt UTEBLIR på en senare sida.
    expect(layout.pageCount).toBeGreaterThanOrEqual(2);
    expect(doc.getNumberOfPages()).toBe(layout.pageCount * 2);

    const dataUri = doc.output('datauristring');
    const raw = atob(dataUri.split(',')[1]);
    const countOccurrences = (needle: string) => raw.split(needle).length - 1;
    // "Namn:"/"Datum:" skrivs ut en gång per sektion (uppgifter + facit),
    // inte en gång per sida — se drawHeader i render.ts.
    expect(countOccurrences('Namn: ')).toBe(1);
    expect(countOccurrences('Datum: ')).toBe(1);
    // Rubriken skrivs ut en gång för uppgiftssidorna och en gång för
    // facit (med " — Facit" tillagt), aldrig en gång per sida.
    expect(countOccurrences(config.header.title)).toBe(2);
    // jsPDF skriver ut em-dash som WinAnsi-tecken 151, inte UTF-8.
    expect(countOccurrences(`${config.header.title} \u0097 Facit`)).toBe(1);
  });

  it('matchar sidantalet från layout-beräkningen i uppställningsläge', () => {
    const problems = generateProblems(
      baseConfig({
        operations: {
          add: opConfig({ enabled: true, operandRange: { min: 0, max: 100 } }),
          sub: opConfig(),
          mul: opConfig(),
          div: opConfig(),
        },
        count: 250,
      }),
    );
    const config = baseDocumentConfig({ columns: 3, fontSizePt: 14, layout: 'vertical' });
    const layout = computeGridLayout({
      problemCount: problems.length,
      fontSizePt: config.fontSizePt,
      columns: config.columns,
      layout: config.layout,
    });

    const doc = renderProblemsToPdf(problems, config);
    expect(doc.getNumberOfPages()).toBe(layout.pageCount);
  });

  it('rundan runt-genererar en PDF för alla fyra räknesätt tillsammans, med rest och facit', () => {
    const problems = generateProblems(
      baseConfig({
        operations: {
          add: opConfig({ enabled: true, operandRange: { min: 0, max: 20 } }),
          sub: opConfig({ enabled: true, operandRange: { min: 0, max: 20 }, noNegative: true }),
          mul: opConfig({ enabled: true, operandRange: { min: 0, max: 10 }, tables: [2, 5, 10] }),
          div: opConfig({ enabled: true, operandRange: { min: 1, max: 10 }, allowRemainder: true }),
        },
        count: 40,
        avoidDuplicates: true,
        shuffle: true,
      }),
    );

    const doc = renderProblemsToPdf(problems, baseDocumentConfig({ includeAnswerKey: true }));
    expect(doc.getNumberOfPages()).toBeGreaterThanOrEqual(2);
    expect(doc.output('arraybuffer').byteLength).toBeGreaterThan(0);
  });

  it('renderar "Saknat tal" (blankad a, b eller svar) i båda layouterna och alla svarsstilar, utan att kasta fel', () => {
    const problems = generateProblems(
      baseConfig({
        operations: {
          add: opConfig({ enabled: true, operandRange: { min: 0, max: 20 } }),
          sub: opConfig({ enabled: true, operandRange: { min: 0, max: 20 }, noNegative: true }),
          mul: opConfig({ enabled: true, operandRange: { min: 1, max: 10 } }),
          div: opConfig({ enabled: true, operandRange: { min: 1, max: 10 }, allowRemainder: true }),
        },
        count: 40,
        missingNumber: true,
        seed: 5,
      }),
    );
    // Kontrollera att alla tre platserna faktiskt förekommer i testdatan,
    // annars testar vi inte det vi tror.
    const slots = new Set(problems.map((p) => p.missingSlot));
    expect(slots.has('a')).toBe(true);
    expect(slots.has('answer')).toBe(true);

    for (const layout of ['grid', 'vertical'] as const) {
      for (const answerStyle of ['blank', 'line', 'box'] as const) {
        const doc = renderProblemsToPdf(
          problems,
          baseDocumentConfig({ layout, answerStyle, includeAnswerKey: true }),
        );
        expect(doc.output('arraybuffer').byteLength).toBeGreaterThan(0);
        expect(doc.getNumberOfPages()).toBeGreaterThanOrEqual(2);
      }
    }
  });
});

describe('renderClockSheetToPdf', () => {
  function clockOptions(overrides: Partial<ClockDocumentOptions> = {}): ClockDocumentOptions {
    return {
      showNumerals: true,
      showMinuteTicks: false,
      ...overrides,
    };
  }

  it('genererar en icke-tom PDF för ett litet klockblad', () => {
    const problems = generateClockProblems(baseClockConfig());
    const doc = renderClockSheetToPdf(problems, baseDocumentConfig(), clockOptions());
    expect(doc.output('arraybuffer').byteLength).toBeGreaterThan(0);
    expect(doc.getNumberOfPages()).toBe(1);
  });

  it('lämnar en enda tom sida med bara rubriken när inga uppgifter finns', () => {
    const doc = renderClockSheetToPdf([], baseDocumentConfig(), clockOptions());
    expect(doc.getNumberOfPages()).toBe(1);
  });

  it('matchar sidantalet från layout-beräkningen för klockläget', () => {
    const problems = generateClockProblems(baseClockConfig({ count: 60, avoidDuplicates: false }));
    const config = baseDocumentConfig({ columns: 3, fontSizePt: 14 });
    const layout = computeGridLayout({
      problemCount: problems.length,
      fontSizePt: config.fontSizePt,
      columns: config.columns,
      layout: 'clock',
    });

    const doc = renderClockSheetToPdf(problems, config, clockOptions());
    expect(doc.getNumberOfPages()).toBe(layout.pageCount);
  });

  it('lägger till facit-sidor sist när includeAnswerKey är satt', () => {
    const problems = generateClockProblems(baseClockConfig({ count: 60, avoidDuplicates: false }));
    const config = baseDocumentConfig({ columns: 3, fontSizePt: 14 });
    const layout = computeGridLayout({
      problemCount: problems.length,
      fontSizePt: config.fontSizePt,
      columns: config.columns,
      layout: 'clock',
    });

    const withoutKey = renderClockSheetToPdf(problems, config, clockOptions());
    const withKey = renderClockSheetToPdf(
      problems,
      { ...config, includeAnswerKey: true },
      clockOptions(),
    );

    expect(withoutKey.getNumberOfPages()).toBe(layout.pageCount);
    expect(withKey.getNumberOfPages()).toBe(layout.pageCount * 2);
  });

  it('fungerar för alla riktningar, svarsstilar och minutgrupper, med facit, utan att kasta fel', () => {
    for (const directions of [
      ['read'],
      ['draw'],
      ['digital'],
      ['digitalDraw'],
      ['read', 'draw', 'digital', 'digitalDraw'],
    ] as const) {
      for (const answerStyle of ['blank', 'line', 'box'] as const) {
        for (const steps of [['hour'], ['half'], ['quarter'], ['five']] as const) {
          const problems = generateClockProblems(
            baseClockConfig({ directions: [...directions], steps: [...steps], count: 20 }),
          );
          const doc = renderClockSheetToPdf(
            problems,
            baseDocumentConfig({ answerStyle, includeAnswerKey: true }),
            clockOptions(),
          );
          expect(doc.output('arraybuffer').byteLength).toBeGreaterThan(0);
        }
      }
    }
  });

  it('fungerar med siffror/minutstreck av och på, utan att kasta fel', () => {
    const problems = generateClockProblems(baseClockConfig());
    for (const showNumerals of [true, false]) {
      for (const showMinuteTicks of [true, false]) {
        const doc = renderClockSheetToPdf(
          problems,
          baseDocumentConfig(),
          clockOptions({ showNumerals, showMinuteTicks }),
        );
        expect(doc.output('arraybuffer').byteLength).toBeGreaterThan(0);
      }
    }
  });
});

describe('renderFractionSheetToPdf', () => {
  function fractionOptions(
    overrides: Partial<FractionDocumentOptions> = {},
  ): FractionDocumentOptions {
    return {
      showPercent: false,
      directions: ['identify'],
      ...overrides,
    };
  }

  it('genererar en icke-tom PDF för ett litet bråkblad', () => {
    const problems = generateFractionProblems(baseFractionConfig());
    const doc = renderFractionSheetToPdf(problems, baseDocumentConfig(), fractionOptions());
    expect(doc.output('arraybuffer').byteLength).toBeGreaterThan(0);
    expect(doc.getNumberOfPages()).toBe(1);
  });

  it('lämnar en enda tom sida med bara rubriken när inga uppgifter finns', () => {
    const doc = renderFractionSheetToPdf([], baseDocumentConfig(), fractionOptions());
    expect(doc.getNumberOfPages()).toBe(1);
  });

  it('matchar sidantalet från layout-beräkningen för bråkläget', () => {
    const problems = generateFractionProblems(
      baseFractionConfig({ count: 60, avoidDuplicates: false }),
    );
    const config = baseDocumentConfig({ columns: 3, fontSizePt: 14 });
    const layout = computeGridLayout({
      problemCount: problems.length,
      fontSizePt: config.fontSizePt,
      columns: config.columns,
      layout: 'fraction',
    });

    const doc = renderFractionSheetToPdf(problems, config, fractionOptions());
    expect(doc.getNumberOfPages()).toBe(layout.pageCount);
  });

  it('lägger till facit-sidor sist när includeAnswerKey är satt', () => {
    const problems = generateFractionProblems(
      baseFractionConfig({ count: 60, avoidDuplicates: false }),
    );
    const config = baseDocumentConfig({ columns: 3, fontSizePt: 14 });
    const layout = computeGridLayout({
      problemCount: problems.length,
      fontSizePt: config.fontSizePt,
      columns: config.columns,
      layout: 'fraction',
    });

    const withoutKey = renderFractionSheetToPdf(problems, config, fractionOptions());
    const withKey = renderFractionSheetToPdf(
      problems,
      { ...config, includeAnswerKey: true },
      fractionOptions(),
    );

    expect(withoutKey.getNumberOfPages()).toBe(layout.pageCount);
    expect(withKey.getNumberOfPages()).toBe(layout.pageCount * 2);
  });

  it('fungerar för alla figurbaserade riktningar, former, svarsstilar, nämnare och procentvisning, med facit, utan att kasta fel', () => {
    for (const directions of [
      ['identify'],
      ['shade'],
      ['identifyPercent'],
      ['identify', 'shade', 'identifyPercent'],
    ] as const) {
      for (const shapes of [['circle'], ['bar'], ['circle', 'bar']] as const) {
        for (const answerStyle of ['blank', 'line', 'box'] as const) {
          for (const showPercent of [true, false]) {
            for (const denominators of [[2], [3], [4], [5, 6], [8, 10, 12]]) {
              const problems = generateFractionProblems(
                baseFractionConfig({
                  directions: [...directions],
                  shapes: [...shapes],
                  denominators,
                  count: 20,
                }),
              );
              const doc = renderFractionSheetToPdf(
                problems,
                baseDocumentConfig({ answerStyle, includeAnswerKey: true }),
                fractionOptions({ showPercent, directions: [...directions] }),
              );
              expect(doc.output('arraybuffer').byteLength).toBeGreaterThan(0);
            }
          }
        }
      }
    }
  });

  describe('"toPercent" (utan figur)', () => {
    it('fungerar för alla svarsstilar och nämnare, med facit, utan att kasta fel', () => {
      for (const answerStyle of ['blank', 'line', 'box'] as const) {
        for (const denominators of [[2], [3], [4], [5, 6], [8, 10, 12]]) {
          const problems = generateFractionProblems(
            baseFractionConfig({ directions: ['toPercent'], denominators, count: 20 }),
          );
          const doc = renderFractionSheetToPdf(
            problems,
            baseDocumentConfig({ answerStyle, includeAnswerKey: true }),
            fractionOptions({ directions: ['toPercent'] }),
          );
          expect(doc.output('arraybuffer').byteLength).toBeGreaterThan(0);
        }
      }
    });

    it('använder layoutMode "fractionText" (tätare, ingen figur reserverad)', () => {
      const problems = generateFractionProblems(
        baseFractionConfig({ directions: ['toPercent'], count: 60, avoidDuplicates: false }),
      );
      const config = baseDocumentConfig({ columns: 3, fontSizePt: 14 });
      const layout = computeGridLayout({
        problemCount: problems.length,
        fontSizePt: config.fontSizePt,
        columns: config.columns,
        layout: 'fractionText',
      });

      const doc = renderFractionSheetToPdf(
        problems,
        config,
        fractionOptions({ directions: ['toPercent'] }),
      );
      expect(doc.getNumberOfPages()).toBe(layout.pageCount);
    });
  });

  describe('"ofNumber" (bråkdel av tal, utan figur)', () => {
    it('fungerar för alla svarsstilar och nämnare, med facit, utan att kasta fel', () => {
      for (const answerStyle of ['blank', 'line', 'box'] as const) {
        for (const denominators of [[2], [3], [4], [5, 6], [8, 10, 12]]) {
          const problems = generateFractionProblems(
            baseFractionConfig({ directions: ['ofNumber'], denominators, count: 20 }),
          );
          const doc = renderFractionSheetToPdf(
            problems,
            baseDocumentConfig({ answerStyle, includeAnswerKey: true }),
            fractionOptions({ directions: ['ofNumber'] }),
          );
          expect(doc.output('arraybuffer').byteLength).toBeGreaterThan(0);
        }
      }
    });

    it('använder layoutMode "fractionText" (tätare, ingen figur reserverad)', () => {
      const problems = generateFractionProblems(
        baseFractionConfig({ directions: ['ofNumber'], count: 60, avoidDuplicates: false }),
      );
      const config = baseDocumentConfig({ columns: 3, fontSizePt: 14 });
      const layout = computeGridLayout({
        problemCount: problems.length,
        fontSizePt: config.fontSizePt,
        columns: config.columns,
        layout: 'fractionText',
      });

      const doc = renderFractionSheetToPdf(
        problems,
        config,
        fractionOptions({ directions: ['ofNumber'] }),
      );
      expect(doc.getNumberOfPages()).toBe(layout.pageCount);
    });

    it('blandat med en figurbaserad riktning faller tillbaka till layoutMode "fraction"', () => {
      const problems = generateFractionProblems(
        baseFractionConfig({
          directions: ['identify', 'ofNumber'],
          count: 60,
          avoidDuplicates: false,
        }),
      );
      const config = baseDocumentConfig({ columns: 3, fontSizePt: 14 });
      const layout = computeGridLayout({
        problemCount: problems.length,
        fontSizePt: config.fontSizePt,
        columns: config.columns,
        layout: 'fraction',
      });

      const doc = renderFractionSheetToPdf(
        problems,
        config,
        fractionOptions({ directions: ['identify', 'ofNumber'] }),
      );
      expect(doc.getNumberOfPages()).toBe(layout.pageCount);
    });
  });

  describe('"percentOfNumber" (procent av tal, utan figur)', () => {
    it('fungerar för alla svarsstilar och nämnare, med facit, utan att kasta fel', () => {
      for (const answerStyle of ['blank', 'line', 'box'] as const) {
        for (const denominators of [[2], [3], [4], [5, 6], [8, 10, 12]]) {
          const problems = generateFractionProblems(
            baseFractionConfig({ directions: ['percentOfNumber'], denominators, count: 20 }),
          );
          const doc = renderFractionSheetToPdf(
            problems,
            baseDocumentConfig({ answerStyle, includeAnswerKey: true }),
            fractionOptions({ directions: ['percentOfNumber'] }),
          );
          expect(doc.output('arraybuffer').byteLength).toBeGreaterThan(0);
        }
      }
    });

    it('använder layoutMode "fractionText" (tätare, ingen figur reserverad)', () => {
      const problems = generateFractionProblems(
        baseFractionConfig({ directions: ['percentOfNumber'], count: 60, avoidDuplicates: false }),
      );
      const config = baseDocumentConfig({ columns: 3, fontSizePt: 14 });
      const layout = computeGridLayout({
        problemCount: problems.length,
        fontSizePt: config.fontSizePt,
        columns: config.columns,
        layout: 'fractionText',
      });

      const doc = renderFractionSheetToPdf(
        problems,
        config,
        fractionOptions({ directions: ['percentOfNumber'] }),
      );
      expect(doc.getNumberOfPages()).toBe(layout.pageCount);
    });

    it('blandat med en figurbaserad riktning faller tillbaka till layoutMode "fraction"', () => {
      const problems = generateFractionProblems(
        baseFractionConfig({
          directions: ['identify', 'percentOfNumber'],
          count: 60,
          avoidDuplicates: false,
        }),
      );
      const config = baseDocumentConfig({ columns: 3, fontSizePt: 14 });
      const layout = computeGridLayout({
        problemCount: problems.length,
        fontSizePt: config.fontSizePt,
        columns: config.columns,
        layout: 'fraction',
      });

      const doc = renderFractionSheetToPdf(
        problems,
        config,
        fractionOptions({ directions: ['identify', 'percentOfNumber'] }),
      );
      expect(doc.getNumberOfPages()).toBe(layout.pageCount);
    });
  });
});

describe('header.instructions och exampleFirst', () => {
  it('en instruktionsrad gör sidhuvudet högre och kan därmed ge fler sidor, för alla tre bladtyperna', () => {
    const arithmeticProblems = generateProblems(
      baseConfig({
        operations: {
          add: opConfig({ enabled: true, operandRange: { min: 0, max: 100 } }),
          sub: opConfig(),
          mul: opConfig(),
          div: opConfig(),
        },
        count: 200,
      }),
    );
    const clockProblems = generateClockProblems(
      baseClockConfig({ count: 200, avoidDuplicates: false }),
    );
    const fractionProblems = generateFractionProblems(
      baseFractionConfig({ count: 200, avoidDuplicates: false }),
    );

    const cases: Array<{
      layoutMode: 'grid' | 'clock' | 'fraction';
      problemCount: number;
      render: (config: DocumentConfig) => number;
    }> = [
      {
        layoutMode: 'grid',
        problemCount: arithmeticProblems.length,
        render: (config) => renderProblemsToPdf(arithmeticProblems, config).getNumberOfPages(),
      },
      {
        layoutMode: 'clock',
        problemCount: clockProblems.length,
        render: (config) =>
          renderClockSheetToPdf(clockProblems, config, {
            showNumerals: true,
            showMinuteTicks: false,
          }).getNumberOfPages(),
      },
      {
        layoutMode: 'fraction',
        problemCount: fractionProblems.length,
        render: (config) =>
          renderFractionSheetToPdf(fractionProblems, config, {
            showPercent: false,
            directions: ['identify'],
          }).getNumberOfPages(),
      },
    ];

    for (const { layoutMode, problemCount, render } of cases) {
      // exampleFirst kräver minst en uppgift för att lägga till en extra rad
      // (se headerExtraLineCount i pdf/render.ts) — problemCount > 0 här.
      const extraLineCount = 2; // instruktion + "löst exempel"-notis
      const config = baseDocumentConfig({
        columns: 3,
        fontSizePt: 14,
        header: {
          title: 'Matteuppgifter',
          showName: true,
          showDate: true,
          instructions: 'Räkna ut svaret.',
        },
        exampleFirst: true,
      });

      const expectedLayout = computeGridLayout({
        problemCount,
        fontSizePt: config.fontSizePt,
        columns: config.columns,
        layout: layoutMode,
        metrics: {
          ...A4_METRICS,
          headerHeightMm: computeHeaderHeightMm(A4_METRICS.headerHeightMm, extraLineCount),
        },
      });
      const layoutWithoutExtraLines = computeGridLayout({
        problemCount,
        fontSizePt: config.fontSizePt,
        columns: config.columns,
        layout: layoutMode,
      });

      expect(render(config)).toBe(expectedLayout.pageCount);
      // Slår fast att testet faktiskt övar den växande header-höjden.
      expect(expectedLayout.pageCount).toBeGreaterThanOrEqual(layoutWithoutExtraLines.pageCount);
    }
  });

  it('exampleFirst löser den första uppgiften på uppgiftssidan utan att påverka facit-sidantalet, för alla tre bladtyperna', () => {
    const arithmeticProblems = generateProblems(
      baseConfig({
        operations: {
          add: opConfig({ enabled: true, operandRange: { min: 0, max: 20 } }),
          sub: opConfig(),
          mul: opConfig(),
          div: opConfig(),
        },
        count: 12,
      }),
    );
    const clockProblems = generateClockProblems(baseClockConfig({ count: 12 }));
    const fractionProblems = generateFractionProblems(baseFractionConfig({ count: 9 }));

    const config = baseDocumentConfig({
      exampleFirst: true,
      includeAnswerKey: true,
      header: {
        title: 'Matteuppgifter',
        showName: true,
        showDate: true,
        instructions: 'Rita visarna.',
      },
    });

    const arithmeticDoc = renderProblemsToPdf(arithmeticProblems, config);
    const clockDoc = renderClockSheetToPdf(clockProblems, config, {
      showNumerals: true,
      showMinuteTicks: false,
    });
    const fractionDoc = renderFractionSheetToPdf(fractionProblems, config, {
      showPercent: false,
      directions: ['shade'],
    });

    for (const doc of [arithmeticDoc, clockDoc, fractionDoc]) {
      expect(doc.getNumberOfPages()).toBe(2);
      expect(doc.output('arraybuffer').byteLength).toBeGreaterThan(0);
    }
  });

  it('fungerar utan att kasta fel när det inte finns några uppgifter, även med exampleFirst och en instruktionsrad', () => {
    const config = baseDocumentConfig({
      exampleFirst: true,
      header: {
        title: 'Matteuppgifter',
        showName: true,
        showDate: true,
        instructions: 'Skriv i bråkform.',
      },
    });

    expect(renderProblemsToPdf([], config).getNumberOfPages()).toBe(1);
    expect(
      renderClockSheetToPdf([], config, {
        showNumerals: true,
        showMinuteTicks: false,
      }).getNumberOfPages(),
    ).toBe(1);
    expect(
      renderFractionSheetToPdf([], config, {
        showPercent: false,
        directions: ['identify'],
      }).getNumberOfPages(),
    ).toBe(1);
  });
});

describe('renderGeometrySheetToPdf', () => {
  function geometryOptions(
    overrides: Partial<GeometryDocumentOptions> = {},
  ): GeometryDocumentOptions {
    return { showUnits: true, ...overrides };
  }

  function baseGeometryConfig(
    overrides: Partial<GeometryGeneratorConfig> = {},
  ): GeometryGeneratorConfig {
    return {
      shapes: ['rectangle', 'triangle', 'circle'],
      measures: ['area', 'perimeter'],
      sideRange: { min: 2, max: 10 },
      showUnits: true,
      count: 9,
      avoidDuplicates: true,
      seed: 1,
      ...overrides,
    };
  }

  it('genererar en icke-tom PDF för ett litet geometriblad', () => {
    const problems = generateGeometryProblems(baseGeometryConfig());
    const doc = renderGeometrySheetToPdf(problems, baseDocumentConfig(), geometryOptions());
    expect(doc.output('arraybuffer').byteLength).toBeGreaterThan(0);
    expect(doc.getNumberOfPages()).toBe(1);
  });

  it('lämnar en enda tom sida med bara rubriken när inga uppgifter finns', () => {
    const doc = renderGeometrySheetToPdf([], baseDocumentConfig(), geometryOptions());
    expect(doc.getNumberOfPages()).toBe(1);
  });

  it('matchar sidantalet från layout-beräkningen för geometriläget', () => {
    const problems = generateGeometryProblems(
      baseGeometryConfig({ count: 60, avoidDuplicates: false }),
    );
    const config = baseDocumentConfig({ columns: 3, fontSizePt: 14 });
    const layout = computeGridLayout({
      problemCount: problems.length,
      fontSizePt: config.fontSizePt,
      columns: config.columns,
      layout: 'geometry',
    });

    const doc = renderGeometrySheetToPdf(problems, config, geometryOptions());
    expect(doc.getNumberOfPages()).toBe(layout.pageCount);
  });

  it('lägger till facit-sidor sist när includeAnswerKey är satt', () => {
    const problems = generateGeometryProblems(
      baseGeometryConfig({ count: 60, avoidDuplicates: false }),
    );
    const config = baseDocumentConfig({ columns: 3, fontSizePt: 14 });
    const layout = computeGridLayout({
      problemCount: problems.length,
      fontSizePt: config.fontSizePt,
      columns: config.columns,
      layout: 'geometry',
    });

    const withoutKey = renderGeometrySheetToPdf(problems, config, geometryOptions());
    const withKey = renderGeometrySheetToPdf(
      problems,
      { ...config, includeAnswerKey: true },
      geometryOptions(),
    );

    expect(withoutKey.getNumberOfPages()).toBe(layout.pageCount);
    expect(withKey.getNumberOfPages()).toBe(layout.pageCount * 2);
  });

  it('fungerar för alla figurer, mått, svarsstilar och enhetsval, med facit, utan att kasta fel', () => {
    for (const shapes of [
      ['rectangle'],
      ['triangle'],
      ['circle'],
      ['rectangle', 'triangle', 'circle'],
    ] as const) {
      for (const measures of [['area'], ['perimeter'], ['area', 'perimeter']] as const) {
        for (const answerStyle of ['blank', 'line', 'box'] as const) {
          for (const showUnits of [true, false]) {
            const problems = generateGeometryProblems(
              baseGeometryConfig({
                shapes: [...shapes],
                measures: [...measures],
                showUnits,
                count: 12,
              }),
            );
            const doc = renderGeometrySheetToPdf(
              problems,
              baseDocumentConfig({ answerStyle, includeAnswerKey: true }),
              geometryOptions({ showUnits }),
            );
            expect(doc.output('arraybuffer').byteLength).toBeGreaterThan(0);
          }
        }
      }
    }
  });

  it('fungerar för smala kolumner och extrema teckenstorlekar utan att kasta fel', () => {
    const problems = generateGeometryProblems(baseGeometryConfig({ count: 12 }));
    for (const columns of [1, 2, 4, 6] as const) {
      for (const fontSizePt of [10, 14, 24, 32]) {
        const doc = renderGeometrySheetToPdf(
          problems,
          baseDocumentConfig({ columns, fontSizePt }),
          geometryOptions(),
        );
        expect(doc.output('arraybuffer').byteLength).toBeGreaterThan(0);
      }
    }
  });

  it('respekterar instruktionsrad och löst exempel, precis som de andra bladtyperna', () => {
    const problems = generateGeometryProblems(baseGeometryConfig({ count: 9 }));
    const config = baseDocumentConfig({
      exampleFirst: true,
      includeAnswerKey: true,
      header: {
        title: 'Matteuppgifter',
        showName: true,
        showDate: true,
        instructions: 'Beräkna arean.',
      },
    });
    const doc = renderGeometrySheetToPdf(problems, config, geometryOptions());
    expect(doc.getNumberOfPages()).toBe(2);
    expect(doc.output('arraybuffer').byteLength).toBeGreaterThan(0);
  });
});

describe('renderNumberLineSheetToPdf', () => {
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

  it('genererar en icke-tom PDF för ett litet tallinje-/hundrutablad', () => {
    const problems = generateNumberLineProblems(baseNumberLineConfig({ count: 3 }));
    const doc = renderNumberLineSheetToPdf(problems, baseDocumentConfig());
    expect(doc.output('arraybuffer').byteLength).toBeGreaterThan(0);
    expect(doc.getNumberOfPages()).toBe(1);
  });

  it('lämnar en enda tom sida med bara rubriken när inga uppgifter finns', () => {
    const doc = renderNumberLineSheetToPdf([], baseDocumentConfig());
    expect(doc.getNumberOfPages()).toBe(1);
  });

  it('matchar sidantalet från layout-beräkningen för tallinje-/hundrutaläget', () => {
    const problems = generateNumberLineProblems(
      baseNumberLineConfig({ count: 60, avoidDuplicates: false }),
    );
    const config = baseDocumentConfig({ columns: 3, fontSizePt: 14 });
    const layout = computeGridLayout({
      problemCount: problems.length,
      fontSizePt: config.fontSizePt,
      columns: config.columns,
      layout: 'numberline',
    });

    const doc = renderNumberLineSheetToPdf(problems, config);
    expect(doc.getNumberOfPages()).toBe(layout.pageCount);
  });

  it('lägger till facit-sidor sist när includeAnswerKey är satt', () => {
    const problems = generateNumberLineProblems(
      baseNumberLineConfig({ count: 60, avoidDuplicates: false }),
    );
    const config = baseDocumentConfig({ columns: 3, fontSizePt: 14 });
    const layout = computeGridLayout({
      problemCount: problems.length,
      fontSizePt: config.fontSizePt,
      columns: config.columns,
      layout: 'numberline',
    });

    const withoutKey = renderNumberLineSheetToPdf(problems, config);
    const withKey = renderNumberLineSheetToPdf(problems, { ...config, includeAnswerKey: true });

    expect(withoutKey.getNumberOfPages()).toBe(layout.pageCount);
    expect(withKey.getNumberOfPages()).toBe(layout.pageCount * 2);
  });

  it('fungerar för alla figurer, räknesätt och svarsstilar, med facit, utan att kasta fel', () => {
    for (const figures of [['line'], ['chart'], ['line', 'chart']] as const) {
      for (const answerStyle of ['blank', 'line', 'box'] as const) {
        const problems = generateNumberLineProblems(
          baseNumberLineConfig({ figures: [...figures], count: 12 }),
        );
        const doc = renderNumberLineSheetToPdf(
          problems,
          baseDocumentConfig({ answerStyle, includeAnswerKey: true }),
        );
        expect(doc.output('arraybuffer').byteLength).toBeGreaterThan(0);
      }
    }
  });

  it('fungerar för smala kolumner och extrema teckenstorlekar utan att kasta fel', () => {
    const problems = generateNumberLineProblems(baseNumberLineConfig({ count: 12 }));
    for (const columns of [1, 2, 4, 6] as const) {
      for (const fontSizePt of [10, 14, 24, 32]) {
        const doc = renderNumberLineSheetToPdf(
          problems,
          baseDocumentConfig({ columns, fontSizePt }),
        );
        expect(doc.output('arraybuffer').byteLength).toBeGreaterThan(0);
      }
    }
  });

  it('respekterar instruktionsrad och löst exempel, precis som de andra bladtyperna', () => {
    const problems = generateNumberLineProblems(baseNumberLineConfig({ count: 3 }));
    const config = baseDocumentConfig({
      exampleFirst: true,
      includeAnswerKey: true,
      header: {
        title: 'Matteuppgifter',
        showName: true,
        showDate: true,
        instructions: 'Räkna med hjälp av tallinjen eller hundrutan.',
      },
    });
    const doc = renderNumberLineSheetToPdf(problems, config);
    expect(doc.getNumberOfPages()).toBe(2);
    expect(doc.output('arraybuffer').byteLength).toBeGreaterThan(0);
  });
});

describe('renderCoordinateSheetToPdf', () => {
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

  it('genererar en icke-tom PDF för ett litet koordinatsystemblad', () => {
    const config = baseCoordinateConfig({ count: 3 });
    const problems = generateCoordinateProblems(config);
    const doc = renderCoordinateSheetToPdf(problems, baseDocumentConfig(), config);
    expect(doc.output('arraybuffer').byteLength).toBeGreaterThan(0);
    expect(doc.getNumberOfPages()).toBe(1);
  });

  it('lämnar en enda tom sida med bara rubriken när inga uppgifter finns', () => {
    const doc = renderCoordinateSheetToPdf([], baseDocumentConfig(), baseCoordinateConfig());
    expect(doc.getNumberOfPages()).toBe(1);
  });

  it('lägger till facit-sidor sist när includeAnswerKey är satt', () => {
    const config = baseCoordinateConfig({ count: 30, avoidDuplicates: false });
    const problems = generateCoordinateProblems(config);
    const documentConfig = baseDocumentConfig({ columns: 3, fontSizePt: 14 });
    const layout = computeGridLayout({
      problemCount: problems.length,
      fontSizePt: documentConfig.fontSizePt,
      columns: documentConfig.columns,
      layout: 'coordinate',
    });

    const withoutKey = renderCoordinateSheetToPdf(problems, documentConfig, config);
    const withKey = renderCoordinateSheetToPdf(
      problems,
      { ...documentConfig, includeAnswerKey: true },
      config,
    );

    expect(withoutKey.getNumberOfPages()).toBe(layout.pageCount);
    expect(withKey.getNumberOfPages()).toBe(layout.pageCount * 2);
  });

  it('fungerar för alla uppgiftstyper, kvadranter och svarsstilar, med facit, utan att kasta fel', () => {
    for (const directions of [['read'], ['plot'], ['read', 'plot']] as const) {
      for (const quadrants of ['first', 'four'] as const) {
        for (const answerStyle of ['blank', 'line', 'box'] as const) {
          const config = baseCoordinateConfig({ directions: [...directions], quadrants });
          const problems = generateCoordinateProblems(config);
          const doc = renderCoordinateSheetToPdf(
            problems,
            baseDocumentConfig({ answerStyle, includeAnswerKey: true }),
            config,
          );
          expect(doc.output('arraybuffer').byteLength).toBeGreaterThan(0);
        }
      }
    }
  });

  it('fungerar för smala kolumner och extrema teckenstorlekar utan att kasta fel', () => {
    const config = baseCoordinateConfig({ count: 8 });
    const problems = generateCoordinateProblems(config);
    for (const columns of [1, 2, 4, 6] as const) {
      for (const fontSizePt of [10, 14, 24, 32]) {
        const doc = renderCoordinateSheetToPdf(
          problems,
          baseDocumentConfig({ columns, fontSizePt }),
          config,
        );
        expect(doc.output('arraybuffer').byteLength).toBeGreaterThan(0);
      }
    }
  });
});

describe('renderPatternSheetToPdf', () => {
  function basePatternConfig(
    overrides: Partial<PatternGeneratorConfig> = {},
  ): PatternGeneratorConfig {
    return {
      startRange: { min: 0, max: 20 },
      steps: [1, 2],
      allowDescending: false,
      termCount: 6,
      hiddenCount: 2,
      count: 9,
      avoidDuplicates: true,
      seed: 1,
      ...overrides,
    };
  }

  function patternOptions(config: PatternGeneratorConfig): PatternDocumentOptions {
    return { termCount: config.termCount };
  }

  it('genererar en icke-tom PDF för ett litet mönsterblad', () => {
    const config = basePatternConfig();
    const problems = generatePatternProblems(config);
    const doc = renderPatternSheetToPdf(problems, baseDocumentConfig(), patternOptions(config));
    expect(doc.output('arraybuffer').byteLength).toBeGreaterThan(0);
    expect(doc.getNumberOfPages()).toBe(1);
  });

  it('lämnar en enda tom sida med bara rubriken när inga uppgifter finns', () => {
    const config = basePatternConfig();
    const doc = renderPatternSheetToPdf([], baseDocumentConfig(), patternOptions(config));
    expect(doc.getNumberOfPages()).toBe(1);
  });

  it('matchar sidantalet från layout-beräkningen för mönsterläget', () => {
    const config = basePatternConfig({ count: 60, avoidDuplicates: false });
    const problems = generatePatternProblems(config);
    const docConfig = baseDocumentConfig({ columns: 3, fontSizePt: 14 });
    const layout = computeGridLayout({
      problemCount: problems.length,
      fontSizePt: docConfig.fontSizePt,
      columns: docConfig.columns,
      layout: 'pattern',
    });

    const doc = renderPatternSheetToPdf(problems, docConfig, patternOptions(config));
    expect(doc.getNumberOfPages()).toBe(layout.pageCount);
  });

  it('lägger till facit-sidor sist när includeAnswerKey är satt', () => {
    const config = basePatternConfig({ count: 60, avoidDuplicates: false });
    const problems = generatePatternProblems(config);
    const docConfig = baseDocumentConfig({ columns: 3, fontSizePt: 14 });
    const layout = computeGridLayout({
      problemCount: problems.length,
      fontSizePt: docConfig.fontSizePt,
      columns: docConfig.columns,
      layout: 'pattern',
    });

    const withoutKey = renderPatternSheetToPdf(problems, docConfig, patternOptions(config));
    const withKey = renderPatternSheetToPdf(
      problems,
      { ...docConfig, includeAnswerKey: true },
      patternOptions(config),
    );

    expect(withoutKey.getNumberOfPages()).toBe(layout.pageCount);
    expect(withKey.getNumberOfPages()).toBe(layout.pageCount * 2);
  });

  it('fungerar för olika termCount/hiddenCount, svarsstilar och stegval, med facit, utan att kasta fel', () => {
    for (const termCount of [4, 6, 10]) {
      for (const hiddenCount of [1, 2, 3]) {
        for (const answerStyle of ['blank', 'line', 'box'] as const) {
          const config = basePatternConfig({ termCount, hiddenCount, count: 12 });
          const problems = generatePatternProblems(config);
          const doc = renderPatternSheetToPdf(
            problems,
            baseDocumentConfig({ answerStyle, includeAnswerKey: true }),
            patternOptions(config),
          );
          expect(doc.output('arraybuffer').byteLength).toBeGreaterThan(0);
        }
      }
    }
  });

  it('fungerar för smala kolumner och extrema teckenstorlekar utan att kasta fel', () => {
    const config = basePatternConfig({ count: 12 });
    const problems = generatePatternProblems(config);
    for (const columns of [1, 2, 4, 6] as const) {
      for (const fontSizePt of [10, 14, 24, 32]) {
        const doc = renderPatternSheetToPdf(
          problems,
          baseDocumentConfig({ columns, fontSizePt }),
          patternOptions(config),
        );
        expect(doc.output('arraybuffer').byteLength).toBeGreaterThan(0);
      }
    }
  });

  it('respekterar instruktionsrad och löst exempel, precis som de andra bladtyperna', () => {
    const config = basePatternConfig({ count: 9 });
    const problems = generatePatternProblems(config);
    const docConfig = baseDocumentConfig({
      exampleFirst: true,
      includeAnswerKey: true,
      header: {
        title: 'Matteuppgifter',
        showName: true,
        showDate: true,
        instructions: 'Fyll i de tal som saknas i talföljden.',
      },
    });
    const doc = renderPatternSheetToPdf(problems, docConfig, patternOptions(config));
    expect(doc.getNumberOfPages()).toBe(2);
    expect(doc.output('arraybuffer').byteLength).toBeGreaterThan(0);
  });
});

describe('renderEquationSheetToPdf', () => {
  function baseEquationConfig(
    overrides: Partial<EquationGeneratorConfig> = {},
  ): EquationGeneratorConfig {
    return {
      operations: { add: true, sub: true, mul: true, div: true },
      operandRange: { min: 1, max: 20 },
      allowNegative: false,
      divisionRemainder: false,
      directions: ['symbolic'],
      wordDifficulty: 'easy',
      count: 9,
      avoidDuplicates: true,
      seed: 1,
      ...overrides,
    };
  }

  it('genererar en icke-tom PDF för ett litet ekvationsblad', () => {
    const problems = generateEquationProblems(baseEquationConfig());
    const doc = renderEquationSheetToPdf(problems, baseDocumentConfig(), {
      directions: ['symbolic'],
      wordDifficulty: 'easy',
    });
    expect(doc.output('arraybuffer').byteLength).toBeGreaterThan(0);
    expect(doc.getNumberOfPages()).toBe(1);
  });

  it('lämnar en enda tom sida med bara rubriken när inga uppgifter finns', () => {
    const doc = renderEquationSheetToPdf([], baseDocumentConfig(), {
      directions: ['symbolic'],
      wordDifficulty: 'easy',
    });
    expect(doc.getNumberOfPages()).toBe(1);
  });

  it('matchar sidantalet från layout-beräkningen för ekvationsläget', () => {
    const problems = generateEquationProblems(
      baseEquationConfig({ count: 60, avoidDuplicates: false }),
    );
    const config = baseDocumentConfig({ columns: 3, fontSizePt: 14 });
    const layout = computeGridLayout({
      problemCount: problems.length,
      fontSizePt: config.fontSizePt,
      columns: config.columns,
      layout: 'equation',
    });

    const doc = renderEquationSheetToPdf(problems, config, {
      directions: ['symbolic'],
      wordDifficulty: 'easy',
    });
    expect(doc.getNumberOfPages()).toBe(layout.pageCount);
  });

  it('lägger till facit-sidor sist när includeAnswerKey är satt', () => {
    const problems = generateEquationProblems(
      baseEquationConfig({ count: 60, avoidDuplicates: false }),
    );
    const config = baseDocumentConfig({ columns: 3, fontSizePt: 14 });
    const layout = computeGridLayout({
      problemCount: problems.length,
      fontSizePt: config.fontSizePt,
      columns: config.columns,
      layout: 'equation',
    });

    const withoutKey = renderEquationSheetToPdf(problems, config, {
      directions: ['symbolic'],
      wordDifficulty: 'easy',
    });
    const withKey = renderEquationSheetToPdf(
      problems,
      { ...config, includeAnswerKey: true },
      { directions: ['symbolic'], wordDifficulty: 'easy' },
    );

    expect(withoutKey.getNumberOfPages()).toBe(layout.pageCount);
    expect(withKey.getNumberOfPages()).toBe(layout.pageCount * 2);
  });

  it('fungerar för alla räknesätt, svarsstilar och negativa tal, med facit, utan att kasta fel', () => {
    for (const op of ['add', 'sub', 'mul', 'div'] as const) {
      for (const answerStyle of ['blank', 'line', 'box'] as const) {
        for (const allowNegative of [true, false]) {
          const operations = { add: false, sub: false, mul: false, div: false };
          operations[op] = true;
          const problems = generateEquationProblems(
            baseEquationConfig({ operations, allowNegative, count: 12 }),
          );
          const doc = renderEquationSheetToPdf(
            problems,
            baseDocumentConfig({ answerStyle, includeAnswerKey: true }),
            { directions: ['symbolic'], wordDifficulty: 'easy' },
          );
          expect(doc.output('arraybuffer').byteLength).toBeGreaterThan(0);
        }
      }
    }
  });

  it('fungerar för smala kolumner och extrema teckenstorlekar utan att kasta fel', () => {
    const problems = generateEquationProblems(baseEquationConfig({ count: 12 }));
    for (const columns of [1, 2, 4, 6] as const) {
      for (const fontSizePt of [10, 14, 24, 32]) {
        const doc = renderEquationSheetToPdf(
          problems,
          baseDocumentConfig({ columns, fontSizePt }),
          { directions: ['symbolic'], wordDifficulty: 'easy' },
        );
        expect(doc.output('arraybuffer').byteLength).toBeGreaterThan(0);
      }
    }
  });

  it('respekterar instruktionsrad och löst exempel, precis som de andra bladtyperna', () => {
    const problems = generateEquationProblems(baseEquationConfig({ count: 9 }));
    const config = baseDocumentConfig({
      exampleFirst: true,
      includeAnswerKey: true,
      header: {
        title: 'Matteuppgifter',
        showName: true,
        showDate: true,
        instructions: 'Lös ekvationerna. Skriv värdet på x.',
      },
    });
    const doc = renderEquationSheetToPdf(problems, config, {
      directions: ['symbolic'],
      wordDifficulty: 'easy',
    });
    expect(doc.getNumberOfPages()).toBe(2);
    expect(doc.output('arraybuffer').byteLength).toBeGreaterThan(0);
  });

  describe('direction: "word" (textuppgifter)', () => {
    it('genererar en icke-tom PDF, i både vågrätt reserverat utrymme och med facit, utan att kasta fel', () => {
      for (const op of ['add', 'sub', 'mul', 'div'] as const) {
        for (const answerStyle of ['blank', 'line', 'box'] as const) {
          const operations = { add: false, sub: false, mul: false, div: false };
          operations[op] = true;
          const problems = generateEquationProblems(
            baseEquationConfig({ operations, directions: ['word'], count: 12 }),
          );
          const doc = renderEquationSheetToPdf(
            problems,
            baseDocumentConfig({ answerStyle, includeAnswerKey: true }),
            { directions: ['word'], wordDifficulty: 'easy' },
          );
          expect(doc.output('arraybuffer').byteLength).toBeGreaterThan(0);
        }
      }
    });

    it('matchar sidantalet från layout-beräkningen för "equationWord"-läget', () => {
      const problems = generateEquationProblems(
        baseEquationConfig({ directions: ['word'], count: 40, avoidDuplicates: false }),
      );
      const config = baseDocumentConfig({ columns: 2, fontSizePt: 14 });
      const layout = computeGridLayout({
        problemCount: problems.length,
        fontSizePt: config.fontSizePt,
        columns: config.columns,
        layout: 'equationWord',
      });

      const doc = renderEquationSheetToPdf(problems, config, {
        directions: ['word'],
        wordDifficulty: 'easy',
      });
      expect(doc.getNumberOfPages()).toBe(layout.pageCount);
    });

    it('fungerar för smala kolumner och extrema teckenstorlekar (långa textrader) utan att kasta fel', () => {
      const problems = generateEquationProblems(
        baseEquationConfig({ directions: ['word'], count: 12 }),
      );
      for (const columns of [1, 2, 3, 6] as const) {
        for (const fontSizePt of [10, 14, 24, 32]) {
          const doc = renderEquationSheetToPdf(
            problems,
            baseDocumentConfig({ columns, fontSizePt }),
            { directions: ['word'], wordDifficulty: 'easy' },
          );
          expect(doc.output('arraybuffer').byteLength).toBeGreaterThan(0);
        }
      }
    });
  });

  describe('wordDifficulty: "medium"/"hard" (svårare textuppgifter)', () => {
    for (const wordDifficulty of ['medium', 'hard'] as const) {
      it(`genererar en icke-tom PDF för wordDifficulty "${wordDifficulty}", med facit, utan att kasta fel`, () => {
        const problems = generateEquationProblems(
          baseEquationConfig({ directions: ['word'], wordDifficulty, count: 12 }),
        );
        for (const answerStyle of ['blank', 'line', 'box'] as const) {
          const doc = renderEquationSheetToPdf(
            problems,
            baseDocumentConfig({ answerStyle, includeAnswerKey: true }),
            { directions: ['word'], wordDifficulty },
          );
          expect(doc.output('arraybuffer').byteLength).toBeGreaterThan(0);
        }
      });

      it(`matchar sidantalet från layout-beräkningen för wordDifficulty "${wordDifficulty}"`, () => {
        const problems = generateEquationProblems(
          baseEquationConfig({
            directions: ['word'],
            wordDifficulty,
            count: 40,
            avoidDuplicates: false,
          }),
        );
        const config = baseDocumentConfig({ columns: 2, fontSizePt: 14 });
        const layout = computeGridLayout({
          problemCount: problems.length,
          fontSizePt: config.fontSizePt,
          columns: config.columns,
          layout: wordDifficulty === 'hard' ? 'equationWordHard' : 'equationWordMedium',
        });

        const doc = renderEquationSheetToPdf(problems, config, {
          directions: ['word'],
          wordDifficulty,
        });
        expect(doc.getNumberOfPages()).toBe(layout.pageCount);
      });

      it(`fungerar för smala kolumner och extrema teckenstorlekar för wordDifficulty "${wordDifficulty}" utan att kasta fel`, () => {
        const problems = generateEquationProblems(
          baseEquationConfig({ directions: ['word'], wordDifficulty, count: 12 }),
        );
        for (const columns of [1, 2, 3, 6] as const) {
          for (const fontSizePt of [10, 14, 24, 32]) {
            const doc = renderEquationSheetToPdf(
              problems,
              baseDocumentConfig({ columns, fontSizePt }),
              { directions: ['word'], wordDifficulty },
            );
            expect(doc.output('arraybuffer').byteLength).toBeGreaterThan(0);
          }
        }
      });
    }
  });
});

describe('renderMeasurementSheetToPdf', () => {
  function baseMeasurementConfig(
    overrides: Partial<MeasurementGeneratorConfig> = {},
  ): MeasurementGeneratorConfig {
    return {
      quantities: ['length', 'mass', 'volume', 'time'],
      units: {
        length: [...MEASUREMENT_UNITS.length],
        mass: [...MEASUREMENT_UNITS.mass],
        volume: [...MEASUREMENT_UNITS.volume],
        time: [...MEASUREMENT_UNITS.time],
      },
      valueRange: { min: 1, max: 200 },
      count: 9,
      avoidDuplicates: true,
      seed: 1,
      ...overrides,
    };
  }

  it('genererar en icke-tom PDF för ett litet enhetsbytesblad', () => {
    const problems = generateMeasurementProblems(baseMeasurementConfig());
    const doc = renderMeasurementSheetToPdf(problems, baseDocumentConfig());
    expect(doc.output('arraybuffer').byteLength).toBeGreaterThan(0);
    expect(doc.getNumberOfPages()).toBe(1);
  });

  it('lämnar en enda tom sida med bara rubriken när inga uppgifter finns', () => {
    const doc = renderMeasurementSheetToPdf([], baseDocumentConfig());
    expect(doc.getNumberOfPages()).toBe(1);
  });

  it('matchar sidantalet från layout-beräkningen för enhetsbytesläget', () => {
    const problems = generateMeasurementProblems(
      baseMeasurementConfig({ count: 60, avoidDuplicates: false }),
    );
    const config = baseDocumentConfig({ columns: 3, fontSizePt: 14 });
    const layout = computeGridLayout({
      problemCount: problems.length,
      fontSizePt: config.fontSizePt,
      columns: config.columns,
      layout: 'measurement',
    });

    const doc = renderMeasurementSheetToPdf(problems, config);
    expect(doc.getNumberOfPages()).toBe(layout.pageCount);
  });

  it('lägger till facit-sidor sist när includeAnswerKey är satt', () => {
    const problems = generateMeasurementProblems(
      baseMeasurementConfig({ count: 60, avoidDuplicates: false }),
    );
    const config = baseDocumentConfig({ columns: 3, fontSizePt: 14 });
    const layout = computeGridLayout({
      problemCount: problems.length,
      fontSizePt: config.fontSizePt,
      columns: config.columns,
      layout: 'measurement',
    });

    const withoutKey = renderMeasurementSheetToPdf(problems, config);
    const withKey = renderMeasurementSheetToPdf(problems, { ...config, includeAnswerKey: true });

    expect(withoutKey.getNumberOfPages()).toBe(layout.pageCount);
    expect(withKey.getNumberOfPages()).toBe(layout.pageCount * 2);
  });

  it('fungerar för alla storheter och svarsstilar, med facit, utan att kasta fel', () => {
    for (const quantities of [
      ['length'],
      ['mass'],
      ['volume'],
      ['time'],
      ['length', 'mass', 'volume', 'time'],
    ] as const) {
      for (const answerStyle of ['blank', 'line', 'box'] as const) {
        const problems = generateMeasurementProblems(
          baseMeasurementConfig({ quantities: [...quantities], count: 12 }),
        );
        const doc = renderMeasurementSheetToPdf(
          problems,
          baseDocumentConfig({ answerStyle, includeAnswerKey: true }),
        );
        expect(doc.output('arraybuffer').byteLength).toBeGreaterThan(0);
      }
    }
  });

  it('fungerar för smala kolumner och extrema teckenstorlekar utan att kasta fel', () => {
    const problems = generateMeasurementProblems(baseMeasurementConfig({ count: 12 }));
    for (const columns of [1, 2, 4, 6] as const) {
      for (const fontSizePt of [10, 14, 24, 32]) {
        const doc = renderMeasurementSheetToPdf(
          problems,
          baseDocumentConfig({ columns, fontSizePt }),
        );
        expect(doc.output('arraybuffer').byteLength).toBeGreaterThan(0);
      }
    }
  });

  it('respekterar instruktionsrad och löst exempel, precis som de andra bladtyperna', () => {
    const problems = generateMeasurementProblems(baseMeasurementConfig({ count: 9 }));
    const config = baseDocumentConfig({
      exampleFirst: true,
      includeAnswerKey: true,
      header: {
        title: 'Matteuppgifter',
        showName: true,
        showDate: true,
        instructions: 'Räkna om till rätt enhet.',
      },
    });
    const doc = renderMeasurementSheetToPdf(problems, config);
    expect(doc.getNumberOfPages()).toBe(2);
    expect(doc.output('arraybuffer').byteLength).toBeGreaterThan(0);
  });
});

describe('renderDecimalSheetToPdf', () => {
  function baseDecimalConfig(
    overrides: Partial<DecimalGeneratorConfig> = {},
  ): DecimalGeneratorConfig {
    return {
      operations: { mul: true, div: true },
      factors: DECIMAL_FACTORS.map((f) => f.value),
      wholeRange: { min: 1, max: 12 },
      count: 9,
      avoidDuplicates: true,
      allowDecimalAnswers: true,
      seed: 1,
      ...overrides,
    };
  }

  it('genererar en icke-tom PDF för ett litet decimaltalsblad', () => {
    const problems = generateDecimalProblems(baseDecimalConfig());
    const doc = renderDecimalSheetToPdf(problems, baseDocumentConfig());
    expect(doc.output('arraybuffer').byteLength).toBeGreaterThan(0);
    expect(doc.getNumberOfPages()).toBe(1);
  });

  it('lämnar en enda tom sida med bara rubriken när inga uppgifter finns', () => {
    const doc = renderDecimalSheetToPdf([], baseDocumentConfig());
    expect(doc.getNumberOfPages()).toBe(1);
  });

  it('matchar sidantalet från layout-beräkningen, i både vågrätt och uppställningsläge', () => {
    const problems = generateDecimalProblems(
      baseDecimalConfig({ count: 60, avoidDuplicates: false }),
    );
    for (const layoutMode of ['grid', 'vertical'] as const) {
      const config = baseDocumentConfig({ columns: 3, fontSizePt: 14, layout: layoutMode });
      const layout = computeGridLayout({
        problemCount: problems.length,
        fontSizePt: config.fontSizePt,
        columns: config.columns,
        layout: layoutMode,
      });

      const doc = renderDecimalSheetToPdf(problems, config);
      expect(doc.getNumberOfPages()).toBe(layout.pageCount);
    }
  });

  it('lägger till facit-sidor sist när includeAnswerKey är satt', () => {
    const problems = generateDecimalProblems(
      baseDecimalConfig({ count: 60, avoidDuplicates: false }),
    );
    const config = baseDocumentConfig({ columns: 3, fontSizePt: 14 });
    const layout = computeGridLayout({
      problemCount: problems.length,
      fontSizePt: config.fontSizePt,
      columns: config.columns,
      layout: 'grid',
    });

    const withoutKey = renderDecimalSheetToPdf(problems, config);
    const withKey = renderDecimalSheetToPdf(problems, { ...config, includeAnswerKey: true });

    expect(withoutKey.getNumberOfPages()).toBe(layout.pageCount);
    expect(withKey.getNumberOfPages()).toBe(layout.pageCount * 2);
  });

  it('fungerar för båda räknesätten, båda uppställningslägena och alla svarsstilar, med facit, utan att kasta fel', () => {
    for (const operations of [
      { mul: true, div: false },
      { mul: false, div: true },
      { mul: true, div: true },
    ]) {
      for (const layoutMode of ['grid', 'vertical'] as const) {
        for (const answerStyle of ['blank', 'line', 'box'] as const) {
          const problems = generateDecimalProblems(baseDecimalConfig({ operations, count: 12 }));
          const doc = renderDecimalSheetToPdf(
            problems,
            baseDocumentConfig({ answerStyle, includeAnswerKey: true, layout: layoutMode }),
          );
          expect(doc.output('arraybuffer').byteLength).toBeGreaterThan(0);
        }
      }
    }
  });

  it('fungerar för smala kolumner och extrema teckenstorlekar utan att kasta fel', () => {
    const problems = generateDecimalProblems(baseDecimalConfig({ count: 12 }));
    for (const layoutMode of ['grid', 'vertical'] as const) {
      for (const columns of [1, 2, 4, 6] as const) {
        for (const fontSizePt of [10, 14, 24, 32]) {
          const doc = renderDecimalSheetToPdf(
            problems,
            baseDocumentConfig({ columns, fontSizePt, layout: layoutMode }),
          );
          expect(doc.output('arraybuffer').byteLength).toBeGreaterThan(0);
        }
      }
    }
  });

  it('respekterar instruktionsrad och löst exempel, precis som de andra bladtyperna', () => {
    const problems = generateDecimalProblems(baseDecimalConfig({ count: 9 }));
    const config = baseDocumentConfig({
      exampleFirst: true,
      includeAnswerKey: true,
      header: {
        title: 'Matteuppgifter',
        showName: true,
        showDate: true,
        instructions: '',
      },
    });
    const doc = renderDecimalSheetToPdf(problems, config);
    expect(doc.getNumberOfPages()).toBe(2);
    expect(doc.output('arraybuffer').byteLength).toBeGreaterThan(0);
  });
});
