import { describe, expect, it } from 'vitest';
import { generateGraphsProblems, graphsPoolSize } from '../src/core/graphs';
import { renderGraphsSheetToPdf } from '../src/pdf/render';
import type { DocumentConfig, GraphsGeneratorConfig, GraphsProblem } from '../src/types';

function baseConfig(overrides: Partial<GraphsGeneratorConfig> = {}): GraphsGeneratorConfig {
  return {
    kinds: ['single', 'compare', 'pause'],
    directions: ['forward', 'inverse', 'rate'],
    count: 20,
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
    answerStyle: 'line',
    includeAnswerKey: false,
    exampleFirst: false,
    seed: 1,
    showSeed: true,
    ...overrides,
  };
}

/** Kontrollerar att en punkt landar exakt på rutnätets hjälplinjer: x ska
 * vara ett heltal (x-axeln har alltid steg 1), y en heltalsmultipel av
 * problemets yStep. */
function expectOnGrid(problem: GraphsProblem, point: { x: number; y: number }): void {
  expect(Number.isInteger(point.x)).toBe(true);
  expect(point.y % problem.yStep).toBe(0);
}

describe('generateGraphsProblems', () => {
  it('genererar begärt antal uppgifter', () => {
    expect(generateGraphsProblems(baseConfig({ count: 7 }))).toHaveLength(7);
  });

  it('returnerar en tom lista för count 0 eller mindre', () => {
    expect(generateGraphsProblems(baseConfig({ count: 0 }))).toEqual([]);
    expect(generateGraphsProblems(baseConfig({ count: -3 }))).toEqual([]);
  });

  it('samma seed ger exakt samma uppgifter, en annan seed ger andra', () => {
    const a = generateGraphsProblems(baseConfig({ seed: 42 }));
    const b = generateGraphsProblems(baseConfig({ seed: 42 }));
    const c = generateGraphsProblems(baseConfig({ seed: 43 }));
    expect(a).toEqual(b);
    expect(a).not.toEqual(c);
  });

  it('hänger inte när fler uppgifter begärs än poolen rymmer', () => {
    const problems = generateGraphsProblems(baseConfig({ kinds: ['single'], count: 300 }));
    expect(problems).toHaveLength(300);
  });

  it('bara valda grafformer förekommer', () => {
    const singleOnly = generateGraphsProblems(
      baseConfig({ kinds: ['single'], count: 30, avoidDuplicates: false }),
    );
    expect(singleOnly.every((p) => p.kind === 'single')).toBe(true);

    const compareOnly = generateGraphsProblems(
      baseConfig({ kinds: ['compare'], count: 30, avoidDuplicates: false }),
    );
    expect(compareOnly.every((p) => p.kind === 'compare')).toBe(true);

    const pauseOnly = generateGraphsProblems(
      baseConfig({ kinds: ['pause'], count: 30, avoidDuplicates: false }),
    );
    expect(pauseOnly.every((p) => p.kind === 'pause')).toBe(true);
  });

  describe('avlästa svar landar alltid exakt på en rutnätslinje', () => {
    it('kind "single"', () => {
      const problems = generateGraphsProblems(
        baseConfig({ kinds: ['single'], count: 100, avoidDuplicates: false }),
      );
      for (const problem of problems) {
        expect(problem.lines).toHaveLength(1);
        for (const point of problem.highlightPoints) {
          expectOnGrid(problem, point);
        }
        // Linjens egna hörnpunkter ska också alltid ligga på rutnätet —
        // garanterar att HELA linjen (inte bara den avlästa punkten) är
        // uppbyggd av heltalsmultiplar av yStep.
        for (const point of problem.lines[0].points) {
          expectOnGrid(problem, point);
        }
      }
    });

    it('kind "pause" har ett platt mittparti och en entydig paustid', () => {
      const problems = generateGraphsProblems(
        baseConfig({ kinds: ['pause'], count: 100, avoidDuplicates: false }),
      );
      for (const problem of problems) {
        expect(problem.lines).toHaveLength(1);
        const [p0, p1, p2, p3] = problem.lines[0].points;
        expect(p1.y).toBe(p2.y);
        expect(p2.x).toBeGreaterThan(p1.x);
        expect(p1.x).toBeGreaterThan(p0.x);
        expect(p3.x).toBeGreaterThan(p2.x);
        for (const point of problem.lines[0].points) {
          expectOnGrid(problem, point);
        }
        for (const point of problem.highlightPoints) {
          expectOnGrid(problem, point);
        }
      }
    });

    it('kind "compare" har två skilda linjer och ett entydigt svar', () => {
      const problems = generateGraphsProblems(
        baseConfig({ kinds: ['compare'], count: 100, avoidDuplicates: false }),
      );
      for (const problem of problems) {
        expect(problem.lines).toHaveLength(2);
        expect(problem.lines[0].label).toBeTruthy();
        expect(problem.lines[1].label).toBeTruthy();
        expect(problem.lines[0].label).not.toBe(problem.lines[1].label);
        // Svaret ska vara en av de två linjernas etikett.
        expect([problem.lines[0].label, problem.lines[1].label]).toContain(problem.answer);
        for (const line of problem.lines) {
          for (const point of line.points) {
            expectOnGrid(problem, point);
          }
        }
        for (const point of problem.highlightPoints) {
          expectOnGrid(problem, point);
        }
      }
    });
  });

  describe('bara valda avläsningsriktningar förekommer för kind "single"', () => {
    it('forward', () => {
      const problems = generateGraphsProblems(
        baseConfig({
          kinds: ['single'],
          directions: ['forward'],
          count: 30,
          avoidDuplicates: false,
        }),
      );
      expect(problems).toHaveLength(30);
      // En forward-fråga har exakt en avläst punkt.
      expect(problems.every((p) => p.highlightPoints.length === 1)).toBe(true);
    });

    it('inverse', () => {
      const problems = generateGraphsProblems(
        baseConfig({
          kinds: ['single'],
          directions: ['inverse'],
          count: 30,
          avoidDuplicates: false,
        }),
      );
      expect(problems.every((p) => p.highlightPoints.length === 1)).toBe(true);
    });

    it('rate läser av startpunkten och ytterligare en punkt', () => {
      const problems = generateGraphsProblems(
        baseConfig({ kinds: ['single'], directions: ['rate'], count: 30, avoidDuplicates: false }),
      );
      expect(problems.every((p) => p.highlightPoints.length === 2)).toBe(true);
      expect(problems.every((p) => p.highlightPoints.some((pt) => pt.x === 0))).toBe(true);
    });
  });
});

describe('graphsPoolSize', () => {
  it('ger ett positivt tal', () => {
    expect(graphsPoolSize(baseConfig())).toBeGreaterThan(0);
  });
});

describe('renderGraphsSheetToPdf', () => {
  it('genererar en icke-tom PDF för ett litet grafblad', () => {
    const config = baseConfig({ count: 3 });
    const problems = generateGraphsProblems(config);
    const doc = renderGraphsSheetToPdf(problems, baseDocumentConfig());
    expect(doc.output('arraybuffer').byteLength).toBeGreaterThan(0);
    expect(doc.getNumberOfPages()).toBe(1);
  });

  it('lämnar en enda tom sida med bara rubriken när inga uppgifter finns', () => {
    const doc = renderGraphsSheetToPdf([], baseDocumentConfig());
    expect(doc.getNumberOfPages()).toBe(1);
  });

  it('lägger till facit-sidor sist när includeAnswerKey är satt', () => {
    const problems = generateGraphsProblems(baseConfig({ count: 12, avoidDuplicates: false }));
    const withoutKey = renderGraphsSheetToPdf(problems, baseDocumentConfig());
    const withKey = renderGraphsSheetToPdf(
      problems,
      baseDocumentConfig({ includeAnswerKey: true }),
    );
    expect(withKey.getNumberOfPages()).toBe(withoutKey.getNumberOfPages() * 2);
  });

  it('fungerar för alla grafformer, svarsstilar och teckenstorlekar utan att kasta fel', () => {
    for (const kind of ['single', 'compare', 'pause'] as const) {
      const problems = generateGraphsProblems(baseConfig({ kinds: [kind], count: 6 }));
      for (const answerStyle of ['blank', 'line', 'box'] as const) {
        for (const fontSizePt of [10, 14, 24]) {
          const doc = renderGraphsSheetToPdf(
            problems,
            baseDocumentConfig({ answerStyle, fontSizePt, includeAnswerKey: true }),
          );
          expect(doc.output('arraybuffer').byteLength).toBeGreaterThan(0);
        }
      }
    }
  });
});
