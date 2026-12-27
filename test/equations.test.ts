import { describe, expect, it } from 'vitest';
import { equationAnswer, equationPoolSize, generateEquationProblems } from '../src/core/equations';
import type { EquationGeneratorConfig } from '../src/types';

function baseConfig(overrides: Partial<EquationGeneratorConfig> = {}): EquationGeneratorConfig {
  return {
    operations: { add: true, sub: true, mul: true, div: true },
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

describe('generateEquationProblems', () => {
  it('genererar begärt antal uppgifter', () => {
    expect(generateEquationProblems(baseConfig({ count: 7 }))).toHaveLength(7);
  });

  it('returnerar en tom lista för count 0 eller mindre', () => {
    expect(generateEquationProblems(baseConfig({ count: 0 }))).toEqual([]);
    expect(generateEquationProblems(baseConfig({ count: -3 }))).toEqual([]);
  });

  it('returnerar en tom lista när inget räknesätt är valt', () => {
    const problems = generateEquationProblems(
      baseConfig({ operations: { add: false, sub: false, mul: false, div: false } }),
    );
    expect(problems).toEqual([]);
  });

  it('samma seed ger exakt samma uppgifter, en annan seed ger andra', () => {
    const a = generateEquationProblems(baseConfig({ seed: 42 }));
    const b = generateEquationProblems(baseConfig({ seed: 42 }));
    const c = generateEquationProblems(baseConfig({ seed: 43 }));
    expect(a).toEqual(b);
    expect(a).not.toEqual(c);
  });

  it('respekterar vilka räknesätt som är valda', () => {
    for (const op of ['add', 'sub', 'mul', 'div'] as const) {
      const operations = { add: false, sub: false, mul: false, div: false };
      operations[op] = true;
      const problems = generateEquationProblems(baseConfig({ operations, count: 15 }));
      expect(problems.every((p) => p.op === op)).toBe(true);
    }
  });

  it('varje uppgift löser sig korrekt: op(a, b) === result', () => {
    const problems = generateEquationProblems(baseConfig({ count: 80, avoidDuplicates: false }));
    for (const p of problems) {
      const expected =
        p.op === 'add'
          ? p.a + p.b
          : p.op === 'sub'
            ? p.a - p.b
            : p.op === 'mul'
              ? p.a * p.b
              : p.a / p.b;
      expect(p.result).toBe(expected);
    }
  });

  it('equationAnswer motsvarar rätt operand beroende på unknownSlot', () => {
    const problems = generateEquationProblems(baseConfig({ count: 40, avoidDuplicates: false }));
    for (const p of problems) {
      const expected = p.unknownSlot === 'a' ? p.a : p.b;
      expect(equationAnswer(p)).toBe(expected);
    }
  });

  it('division döljer alltid dividenden (a), aldrig divisorn (b)', () => {
    const problems = generateEquationProblems(
      baseConfig({
        operations: { add: false, sub: false, mul: false, div: true },
        count: 40,
        avoidDuplicates: false,
      }),
    );
    expect(problems.length).toBeGreaterThan(0);
    for (const p of problems) {
      expect(p.unknownSlot).toBe('a');
      expect(p.b).toBeGreaterThan(0);
    }
  });

  it('division ger aldrig en rest — a är alltid delbart med b', () => {
    const problems = generateEquationProblems(
      baseConfig({
        operations: { add: false, sub: false, mul: false, div: true },
        count: 40,
        avoidDuplicates: false,
      }),
    );
    for (const p of problems) {
      expect(p.a % p.b).toBe(0);
    }
  });

  it('multiplikation döljer aldrig en operand vars motpart är 0', () => {
    const problems = generateEquationProblems(
      baseConfig({
        operations: { add: false, sub: false, mul: true, div: false },
        operandRange: { min: 0, max: 5 },
        count: 60,
        avoidDuplicates: false,
      }),
    );
    for (const p of problems) {
      if (p.unknownSlot === 'a') expect(p.b).not.toBe(0);
      if (p.unknownSlot === 'b') expect(p.a).not.toBe(0);
    }
  });

  it('utan allowNegative blir subtraktionens a/b aldrig negativa', () => {
    const problems = generateEquationProblems(
      baseConfig({
        operations: { add: false, sub: true, mul: false, div: false },
        allowNegative: false,
        count: 40,
        avoidDuplicates: false,
      }),
    );
    for (const p of problems) {
      expect(p.a).toBeGreaterThanOrEqual(0);
      expect(p.b).toBeGreaterThanOrEqual(0);
      expect(p.result).toBeGreaterThanOrEqual(0);
    }
  });

  it('undviker dubbletter så länge poolen räcker till', () => {
    const problems = generateEquationProblems(
      baseConfig({
        operations: { add: true, sub: false, mul: false, div: false },
        operandRange: { min: 1, max: 20 },
        count: 15,
      }),
    );
    const keys = problems.map((p) => `${p.op}:${p.a}:${p.b}:${p.unknownSlot}`);
    expect(new Set(keys).size).toBe(keys.length);
  });

  it('hänger inte när fler uppgifter begärs än poolen rymmer', () => {
    const problems = generateEquationProblems(
      baseConfig({
        operations: { add: true, sub: false, mul: false, div: false },
        operandRange: { min: 1, max: 2 },
        count: 30,
      }),
    );
    expect(problems).toHaveLength(30);
  });
});

describe('textuppgifter (problem.word)', () => {
  it('finns alltid, oavsett konfigurerad direction', () => {
    for (const direction of ['symbolic', 'word'] as const) {
      const problems = generateEquationProblems(baseConfig({ directions: [direction], count: 20 }));
      for (const p of problems) {
        expect(p.word.question.length).toBeGreaterThan(0);
        expect(p.word.answerLine.length).toBeGreaterThan(0);
      }
    }
  });

  it('frågan nämner aldrig det obekanta talet som en siffra', () => {
    const problems = generateEquationProblems(baseConfig({ count: 200, avoidDuplicates: false }));
    for (const p of problems) {
      const unknownValue = equationAnswer(p);
      const knownValues = p.unknownSlot === 'a' ? [p.b, p.result] : [p.a, p.result];
      // Hoppa över de (sällsynta) fall där ett KÄNT tal råkar sammanfalla med
      // det obekanta talets värde — då dyker siffran ändå upp i texten, men
      // det är inte ett läckage av svaret.
      if (knownValues.includes(unknownValue)) continue;
      const digitsOnlyBoundary = new RegExp(`(?<!\\d)${unknownValue}(?!\\d)`);
      expect(p.word.question).not.toMatch(digitsOnlyBoundary);
    }
  });

  it('svarsraden motsvarar equationAnswer, korrekt böjd', () => {
    const problems = generateEquationProblems(baseConfig({ count: 200, avoidDuplicates: false }));
    for (const p of problems) {
      expect(p.word.answerLine).toContain('Svar:');
      expect(p.word.answerLine).toContain(String(equationAnswer(p)));
    }
  });

  it('samma seed ger exakt samma textuppgifter (deterministiskt)', () => {
    const a = generateEquationProblems(baseConfig({ seed: 7, count: 10 }));
    const b = generateEquationProblems(baseConfig({ seed: 7, count: 10 }));
    expect(a.map((p) => p.word)).toEqual(b.map((p) => p.word));
  });

  it('alla sju op:unknownSlot-kombinationer går att nå', () => {
    const problems = generateEquationProblems(
      baseConfig({ count: 500, avoidDuplicates: false, operandRange: { min: 1, max: 20 } }),
    );
    const seenKeys = new Set(problems.map((p) => `${p.op}:${p.unknownSlot}`));
    for (const key of ['add:a', 'add:b', 'sub:a', 'sub:b', 'mul:a', 'mul:b', 'div:a']) {
      expect(seenKeys.has(key)).toBe(true);
    }
  });

  it('åldersmallen (pappa/mamma) ger aldrig ett barn som är äldre än, eller inte tydligt yngre än, sin förälder', () => {
    const problems = generateEquationProblems(
      baseConfig({
        operations: { add: true, sub: false, mul: false, div: false },
        operandRange: { min: 1, max: 80 },
        directions: ['word'],
        count: 500,
        avoidDuplicates: false,
      }),
    );
    const ageProblems = problems.filter((p) => /pappa är|mamma är/.test(p.word.question));
    // Med ett brett talområde (1–80) ska åldersmallen faktiskt förekomma —
    // annars testar vi inget.
    expect(ageProblems.length).toBeGreaterThan(0);
    for (const p of ageProblems) {
      const child = p.a;
      const parent = p.b;
      expect(child).toBeGreaterThanOrEqual(1);
      expect(child).toBeLessThanOrEqual(20);
      expect(parent - child).toBeGreaterThanOrEqual(20);
    }
  });

  it('dubblettkontroll bryr sig bara om op/a/b/unknownSlot, inte textformuleringen', () => {
    const problems = generateEquationProblems(
      baseConfig({
        operations: { add: true, sub: false, mul: false, div: false },
        operandRange: { min: 1, max: 20 },
        count: 15,
      }),
    );
    const keys = problems.map((p) => `${p.op}:${p.a}:${p.b}:${p.unknownSlot}`);
    expect(new Set(keys).size).toBe(keys.length);
  });
});

describe('division med rest (divisionRemainder)', () => {
  it('a = b * resultat + rest för varje division, och rest < divisor', () => {
    const problems = generateEquationProblems(
      baseConfig({
        operations: { add: false, sub: false, mul: false, div: true },
        operandRange: { min: 2, max: 10 },
        divisionRemainder: true,
        directions: ['word'],
        count: 100,
        avoidDuplicates: false,
      }),
    );
    for (const p of problems) {
      expect(p.a).toBe(p.b * p.result + (p.remainder ?? 0));
      if (p.remainder !== undefined) {
        expect(p.remainder).toBeGreaterThanOrEqual(0);
        expect(p.remainder).toBeLessThan(p.b);
      }
    }
    // Med ett brett talområde ska både rest > 0 och jämn division (rest 0
    // eller inget remainder-fält) faktiskt förekomma.
    expect(problems.some((p) => (p.remainder ?? 0) > 0)).toBe(true);
    expect(problems.some((p) => (p.remainder ?? 0) === 0)).toBe(true);
  });

  it('tvingar fram textuppgift när divisionen får en rest, oavsett valda directions', () => {
    const problems = generateEquationProblems(
      baseConfig({
        operations: { add: false, sub: false, mul: false, div: true },
        operandRange: { min: 2, max: 10 },
        divisionRemainder: true,
        directions: ['symbolic'],
        count: 100,
        avoidDuplicates: false,
      }),
    );
    const withRemainder = problems.filter((p) => (p.remainder ?? 0) > 0);
    expect(withRemainder.length).toBeGreaterThan(0);
    for (const p of withRemainder) {
      expect(p.direction).toBe('word');
      expect(p.word.answerLine).toContain(String(p.result));
      expect(p.word.answerLine).toContain(String(p.remainder));
    }
  });

  it('utan divisionRemainder förekommer aldrig en rest', () => {
    const problems = generateEquationProblems(
      baseConfig({
        operations: { add: false, sub: false, mul: false, div: true },
        operandRange: { min: 2, max: 10 },
        divisionRemainder: false,
        count: 100,
        avoidDuplicates: false,
      }),
    );
    for (const p of problems) {
      expect(p.remainder).toBeUndefined();
      expect(p.a).toBe(p.b * p.result);
    }
  });
});

function gcdOf(a: number, b: number): number {
  return b === 0 ? a : gcdOf(b, a % b);
}

describe('textuppgifter: wordDifficulty "medium" (tvåsteg)', () => {
  it('genererar frågor med rätt form och en konsekvent svarsrad', () => {
    const problems = generateEquationProblems(
      baseConfig({ wordDifficulty: 'medium', count: 100, avoidDuplicates: false }),
    );
    for (const p of problems) {
      expect(p.word.question).toMatch(/hade ett antal/);
      expect(p.word.question).toMatch(/Till slut hade/);
      expect(p.word.question).toMatch(/Hur många/);
      expect(p.word.answerLine).toMatch(/^Svar: \d+ /);
    }
  });

  it('samma seed ger exakt samma tvåstegsuppgifter (deterministiskt)', () => {
    const a = generateEquationProblems(
      baseConfig({ wordDifficulty: 'medium', seed: 9, count: 10 }),
    );
    const b = generateEquationProblems(
      baseConfig({ wordDifficulty: 'medium', seed: 9, count: 10 }),
    );
    expect(a).toEqual(b);
  });

  it('ignorerar räknesätt/talområde/allowNegative — genererar ändå uppgifter', () => {
    const problems = generateEquationProblems(
      baseConfig({
        wordDifficulty: 'medium',
        operations: { add: false, sub: false, mul: false, div: false },
        operandRange: { min: 1, max: 2 },
        allowNegative: true,
        count: 10,
      }),
    );
    expect(problems).toHaveLength(10);
  });

  it('undviker dubbletter precis som den enkla nivån', () => {
    const problems = generateEquationProblems(
      baseConfig({ wordDifficulty: 'medium', count: 20, avoidDuplicates: true }),
    );
    const keys = problems.map((p) => `${p.op}:${p.a}:${p.b}:${p.unknownSlot}`);
    expect(new Set(keys).size).toBe(keys.length);
  });
});

describe('textuppgifter: wordDifficulty "hard" (summa delad mellan tre personer)', () => {
  it('nämner tre olika namn och en bråkdel, och ger en korrekt, förkortad svarsrad', () => {
    const allProblems = generateEquationProblems(
      baseConfig({ wordDifficulty: 'hard', count: 100, avoidDuplicates: false }),
    );
    // Gäller bara de tre bråkbaserade scenarierna — 'iceCreamScoops' delar
    // inte en summa mellan tre personer och nämner ingen bråkdel, se egen
    // beskrivning nedan.
    const problems = allProblems.filter((p) => !p.word.question.includes('glasstrut'));
    for (const p of problems) {
      const names = p.word.question.match(/^(\S+), (\S+) och (\S+) /);
      expect(names).not.toBeNull();
      const [, nameA, nameB, nameC] = names!;
      expect(new Set([nameA, nameB, nameC]).size).toBe(3);

      // 'ratioAndDifference' delar INTE en summa pengar med bråk (se egen
      // beskrivning nedan) — övriga tre scenarier gör det, kollas här.
      if (/gånger så många/.test(p.word.question)) {
        expect(p.op).toBe('add');
        expect(p.a + p.b).toBe(p.result);
        expect(p.word.answerLine).toContain(`Svar: ${p.a}`);
        continue;
      }

      expect(p.word.question).toMatch(/\d+\/\d+ av (pengarna|summan)/);

      const fractionMatch = p.word.answerLine.match(/\((\d+)\/(\d+) av pengarna\)/);
      expect(fractionMatch).not.toBeNull();
      const [, numeratorStr, denominatorStr] = fractionMatch!;
      const numerator = Number(numeratorStr);
      const denominator = Number(denominatorStr);

      // Bråket ska redan vara förkortat till lägsta termer.
      expect(gcdOf(numerator, denominator)).toBe(1);

      // Bråket ska faktiskt motsvara svarets andel av TOTALEN (inte
      // nödvändigtvis p.a — för 'cascadingFractions' är p.a bara resten
      // efter första personens andel, se buildCascadingFractionsHardWord).
      // Totalen nämns ordagrant i frågans avslutande "av de X kronorna"-fras
      // i alla tre scenarier.
      const totalMatch = p.word.question.match(/av de (\d+) kronorna/);
      expect(totalMatch).not.toBeNull();
      const total = Number(totalMatch![1]);
      expect(numerator * total).toBe(denominator * p.result);

      expect(p.word.answerLine).toContain(`Svar: ${p.result}`);
      expect(p.op).toBe('sub');
      expect(p.a - p.b).toBe(p.result);
      expect(p.result).toBeGreaterThan(0);
    }
  });

  it('inkluderar scenariot "ratioAndDifference" (en obekant, en "x gånger så många" och en "x fler/färre")', () => {
    const problems = generateEquationProblems(
      baseConfig({ wordDifficulty: 'hard', count: 300, avoidDuplicates: false }),
    );
    const ratioProblems = problems.filter((p) => /gånger så många/.test(p.word.question));
    expect(ratioProblems.length).toBeGreaterThan(0);

    for (const p of ratioProblems) {
      expect(p.word.question).toMatch(/\d+ gånger så många \S+ som/);
      expect(p.word.question).toMatch(/\d+ (fler|färre) \S+ än/);
      expect(p.word.question).not.toMatch(/\d+\/\d+/);
      expect(p.a).toBeGreaterThan(0);
      expect(p.a + p.b).toBe(p.result);
    }
  });

  it('samma seed ger exakt samma svåra uppgifter (deterministiskt)', () => {
    const a = generateEquationProblems(baseConfig({ wordDifficulty: 'hard', seed: 3, count: 10 }));
    const b = generateEquationProblems(baseConfig({ wordDifficulty: 'hard', seed: 3, count: 10 }));
    expect(a).toEqual(b);
  });

  it('väljer mellan alla fem scenarierna (fractionPlusFixed/twoFractions/cascadingFractions/ratioAndDifference/iceCreamScoops)', () => {
    const problems = generateEquationProblems(
      baseConfig({ wordDifficulty: 'hard', count: 300, avoidDuplicates: false }),
    );
    const ratioAndDifference = problems.filter((p) => /gånger så många/.test(p.word.question));
    expect(ratioAndDifference.length).toBeGreaterThan(0);

    const iceCream = problems.filter((p) => p.word.question.includes('glasstrut'));
    expect(iceCream.length).toBeGreaterThan(0);

    const fractionBased = problems.filter(
      (p) => !/gånger så många/.test(p.word.question) && !p.word.question.includes('glasstrut'),
    );
    const fractionCounts = fractionBased.map(
      (p) => (p.word.question.match(/\d+\/\d+/g) ?? []).length,
    );
    // fractionPlusFixed nämner bara EN bråkdel (den andra personen får ett
    // fast kronbelopp i stället) — twoFractions/cascadingFractions nämner
    // alltid TVÅ.
    const fractionPlusFixed = fractionBased.filter((_p, i) => fractionCounts[i] === 1);
    const twoFractionMentions = fractionBased.filter((_p, i) => fractionCounts[i] === 2);
    expect(fractionPlusFixed.length).toBeGreaterThan(0);
    expect(twoFractionMentions.length).toBeGreaterThan(0);

    // Av de som nämner två bråkdelar: cascadingFractions särskiljs genom att
    // den andra bråkdelen uttryckligen tas av RESTEN, inte av totalen.
    const cascading = twoFractionMentions.filter((p) =>
      /Av (det som blir kvar|resten)/.test(p.word.question),
    );
    const twoFractionsOnly = twoFractionMentions.filter(
      (p) => !/Av (det som blir kvar|resten)/.test(p.word.question),
    );
    expect(cascading.length).toBeGreaterThan(0);
    expect(twoFractionsOnly.length).toBeGreaterThan(0);
  });

  it('iceCreamScoops: nämner två olika namn, inget bråk, och svaret stämmer med totalsumman', () => {
    const problems = generateEquationProblems(
      baseConfig({ wordDifficulty: 'hard', count: 300, avoidDuplicates: false }),
    ).filter((p) => p.word.question.includes('glasstrut'));
    expect(problems.length).toBeGreaterThan(0);

    for (const p of problems) {
      expect(p.word.question).not.toMatch(/\d+\/\d+/);

      const names = p.word.question.match(/(\S+) och (\S+) köper varsin glasstrut/);
      expect(names).not.toBeNull();
      const [, nameA, nameB] = names!;
      expect(nameA).not.toBe(nameB);

      const amounts = p.word.question.match(
        /strut kostar (\d+) kronor, och varje kula kostar (\d+) kronor extra.*?betalar de (\d+) kronor.*?har (\d+) kul(?:a|or)/s,
      );
      expect(amounts).not.toBeNull();
      const [, basePriceStr, scoopPriceStr, totalStr, knownScoopsStr] = amounts!;
      const basePrice = Number(basePriceStr);
      const scoopPrice = Number(scoopPriceStr);
      const total = Number(totalStr);
      const knownScoops = Number(knownScoopsStr);

      const answerMatch = p.word.answerLine.match(/Svar: (\d+)/);
      expect(answerMatch).not.toBeNull();
      const unknownScoops = Number(answerMatch![1]);

      expect(unknownScoops).not.toBe(knownScoops);
      expect(2 * basePrice + scoopPrice * (knownScoops + unknownScoops)).toBe(total);
      expect(p.result).toBe(unknownScoops);
    }
  });

  it('ignorerar räknesätt/talområde/allowNegative — genererar ändå uppgifter', () => {
    const problems = generateEquationProblems(
      baseConfig({
        wordDifficulty: 'hard',
        operations: { add: false, sub: false, mul: false, div: false },
        operandRange: { min: 1, max: 2 },
        allowNegative: true,
        count: 10,
      }),
    );
    expect(problems).toHaveLength(10);
  });
});

describe('equationPoolSize', () => {
  it('växer med talområdet och antalet räknesätt', () => {
    const small = equationPoolSize(
      baseConfig({
        operandRange: { min: 1, max: 4 },
        operations: { add: true, sub: false, mul: false, div: false },
      }),
    );
    const large = equationPoolSize(baseConfig({ operandRange: { min: 1, max: 20 } }));
    expect(large).toBeGreaterThan(small);
  });

  it('är alltid minst 1, även för ett urartat talområde', () => {
    const size = equationPoolSize(baseConfig({ operandRange: { min: 0, max: 0 } }));
    expect(size).toBeGreaterThanOrEqual(1);
  });
});
