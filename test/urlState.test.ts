import { describe, expect, it } from 'vitest';
import { generateProblems } from '../src/core/generate';
import { validateConfig } from '../src/core/validate';
import { decodeState, encodeState } from '../src/state/urlState';
import { createDefaultState, toDocumentConfig, type AppState } from '../src/ui/state';

describe('encodeState / decodeState', () => {
  it('en avkodad standardkonfiguration återskapar exakt samma AppState', () => {
    const state = createDefaultState();
    const params = encodeState(state);
    const decoded = decodeState(`?${params.toString()}`);
    expect(decoded).toEqual(state);
  });

  it('kodar påslagna räknesätt, talområden och räknesättsspecifika val', () => {
    // Ett inaktiverat räknesätts talområde påverkar aldrig bladet, så det kodas
    // inte i URL:en (håller länken kort) — därför sätts add:s område här till
    // samma som standardkonfigurationens, så att hela AppState ändå kan
    // jämföras exakt efter en tur-och-retur.
    const state: AppState = {
      sheetType: 'arithmetic',
      generator: {
        operations: {
          add: { enabled: false, operandRange: { min: 0, max: 20 } },
          sub: { enabled: true, operandRange: { min: 5, max: 25 }, noNegative: true },
          mul: { enabled: true, operandRange: { min: 1, max: 10 }, tables: [2, 5, 10] },
          div: { enabled: true, operandRange: { min: 1, max: 12 }, allowRemainder: true },
        },
        count: 42,
        avoidDuplicates: false,
        shuffle: false,
        missingNumber: false,
        seed: 987654,
      },
      clock: createDefaultState().clock,
      fraction: createDefaultState().fraction,
      geometry: createDefaultState().geometry,
      pattern: createDefaultState().pattern,
      equation: createDefaultState().equation,
      measurement: createDefaultState().measurement,
      decimal: createDefaultState().decimal,
      numberline: createDefaultState().numberline,
      coordinate: createDefaultState().coordinate,
      statistics: createDefaultState().statistics,
      probability: createDefaultState().probability,
      graphs: createDefaultState().graphs,
      document: {
        header: { title: 'Läxa vecka 3', showName: false, showDate: true, instructions: '' },
        fontSizePt: 20,
        columns: 2,
        layout: 'vertical',
        answerStyle: 'box',
        includeAnswerKey: false,
        exampleFirst: false,
        showSeed: true,
      },
    };

    const params = encodeState(state);
    const decoded = decodeState(`?${params.toString()}`);
    expect(decoded).toEqual(state);
  });

  it('en delad länk återskapar exakt samma genererade uppgifter, oavsett inaktiverade räknesätts kvarvarande UI-tillstånd', () => {
    // Det här är den faktiska M4-kontraktet: länken ska återskapa "exakt samma
    // blad", dvs samma Problem[] — inte nödvändigtvis varenda dolt UI-fält för
    // ett räknesätt som ändå är avstängt och därmed inte påverkar bladet.
    const state: AppState = {
      sheetType: 'arithmetic',
      generator: {
        operations: {
          add: { enabled: false, operandRange: { min: 3, max: 999 } },
          sub: { enabled: true, operandRange: { min: 5, max: 25 }, noNegative: true },
          mul: { enabled: true, operandRange: { min: 1, max: 10 }, tables: [2, 5, 10] },
          div: { enabled: true, operandRange: { min: 1, max: 12 }, allowRemainder: true },
        },
        count: 42,
        avoidDuplicates: true,
        shuffle: true,
        missingNumber: true,
        seed: 987654,
      },
      clock: createDefaultState().clock,
      fraction: createDefaultState().fraction,
      geometry: createDefaultState().geometry,
      pattern: createDefaultState().pattern,
      equation: createDefaultState().equation,
      measurement: createDefaultState().measurement,
      decimal: createDefaultState().decimal,
      numberline: createDefaultState().numberline,
      coordinate: createDefaultState().coordinate,
      statistics: createDefaultState().statistics,
      probability: createDefaultState().probability,
      graphs: createDefaultState().graphs,
      document: {
        header: { title: 'Läxa vecka 3', showName: false, showDate: true, instructions: '' },
        fontSizePt: 20,
        columns: 2,
        layout: 'vertical',
        answerStyle: 'box',
        includeAnswerKey: false,
        exampleFirst: false,
        showSeed: true,
      },
    };

    const decoded = decodeState(`?${encodeState(state).toString()}`);
    expect(decoded).not.toBeNull();

    const original = generateProblems(validateConfig(state.generator).config);
    const fromLink = generateProblems(validateConfig(decoded!.generator).config);
    expect(fromLink).toEqual(original);
    expect(toDocumentConfig(decoded!)).toEqual(toDocumentConfig(state));
  });

  it('kodar "auto" antal kolumner', () => {
    const state = createDefaultState();
    state.document.columns = 'auto';
    const decoded = decodeState(`?${encodeState(state).toString()}`);
    expect(decoded?.document.columns).toBe('auto');
  });

  it('returnerar null för en tom query-sträng (ingen delad länk)', () => {
    expect(decodeState('')).toBeNull();
    expect(decodeState('?')).toBeNull();
  });

  it('inaktiverar ett räknesätt som saknas i URL:en helt', () => {
    const decoded = decodeState('?add=0:10&n=5&seed=1');
    expect(decoded?.generator.operations.sub.enabled).toBe(false);
    expect(decoded?.generator.operations.mul.enabled).toBe(false);
    expect(decoded?.generator.operations.div.enabled).toBe(false);
    expect(decoded?.generator.operations.add.enabled).toBe(true);
    expect(decoded?.generator.operations.add.operandRange).toEqual({ min: 0, max: 10 });
  });

  it('faller tillbaka till standardvärden för trasiga eller skräpvärden, utan att kasta fel', () => {
    const decoded = decodeState(
      '?add=inte-ett-tal:20&n=NaN&seed=abc&cols=noll&fs=stor&ans=okänd&facit=kanske',
    );
    const fallback = createDefaultState();
    expect(decoded).not.toBeNull();
    expect(decoded?.generator.count).toBe(fallback.generator.count);
    // seed slumpas i standardkonfigurationen, så en ny createDefaultState() ger
    // inte samma värde — kontrollera bara att en trasig seed inte blev NaN.
    expect(Number.isFinite(decoded?.generator.seed)).toBe(true);
    expect(decoded?.document.columns).toBe(fallback.document.columns);
    expect(decoded?.document.fontSizePt).toBe(fallback.document.fontSizePt);
    expect(decoded?.document.answerStyle).toBe(fallback.document.answerStyle);
    expect(decoded?.document.includeAnswerKey).toBe(fallback.document.includeAnswerKey);
  });

  it('behåller multiplikationens tabeller genom en tur-och-retur', () => {
    const state = createDefaultState();
    state.generator.operations.mul = {
      enabled: true,
      operandRange: { min: 1, max: 10 },
      tables: [3, 7],
    };
    const decoded = decodeState(`?${encodeState(state).toString()}`);
    expect(decoded?.generator.operations.mul.tables).toEqual([3, 7]);
  });

  it('behåller en gräns på svaret (resultRange), inklusive negativa tal, genom en tur-och-retur', () => {
    const state = createDefaultState();
    state.generator.operations.sub = {
      enabled: true,
      operandRange: { min: 0, max: 20 },
      resultRange: { min: -8, max: 8 },
    };
    const decoded = decodeState(`?${encodeState(state).toString()}`);
    expect(decoded?.generator.operations.sub.resultRange).toEqual({ min: -8, max: 8 });
  });

  it('utelämnad resultRange förblir odefinierad genom en tur-och-retur', () => {
    const state = createDefaultState();
    state.generator.operations.add.resultRange = undefined;
    const decoded = decodeState(`?${encodeState(state).toString()}`);
    expect(decoded?.generator.operations.add.resultRange).toBeUndefined();
  });

  it('behåller avoidTenCrossing för addition och subtraktion genom en tur-och-retur', () => {
    const state = createDefaultState();
    state.generator.operations.add.avoidTenCrossing = true;
    state.generator.operations.sub.avoidTenCrossing = true;
    const decoded = decodeState(`?${encodeState(state).toString()}`);
    expect(decoded?.generator.operations.add.avoidTenCrossing).toBe(true);
    expect(decoded?.generator.operations.sub.avoidTenCrossing).toBe(true);
  });

  it('avstängd avoidTenCrossing förblir odefinierad genom en tur-och-retur', () => {
    const state = createDefaultState();
    const decoded = decodeState(`?${encodeState(state).toString()}`);
    expect(decoded?.generator.operations.add.avoidTenCrossing).toBeUndefined();
    expect(decoded?.generator.operations.sub.avoidTenCrossing).toBeUndefined();
  });

  it('städar upp den bokstavliga texten "undefined" som instruktion i redan delade länkar', () => {
    // params.set('instr', undefined) skrev "instr=undefined" i URL:en för
    // tillstånd sparade innan fältet fanns — se decodeInstructions.
    expect(decodeState('?add=0:10&instr=undefined')?.document.header.instructions).toBe('');
    expect(decodeState('?add=0:10&instr=null')?.document.header.instructions).toBe('');
    // En instruktion som bara RÅKAR innehålla ordet ska förstås inte tömmas.
    expect(
      decodeState('?add=0:10&instr=Skriv+undefined+h%C3%A4r')?.document.header.instructions,
    ).toBe('Skriv undefined här');
  });

  it('kodar och avkodar instruktion och "löst exempel" genom en tur-och-retur', () => {
    const state = createDefaultState();
    state.document.header.instructions = 'Rita visarna.';
    state.document.exampleFirst = true;
    const decoded = decodeState(`?${encodeState(state).toString()}`);
    expect(decoded?.document.header.instructions).toBe('Rita visarna.');
    expect(decoded?.document.exampleFirst).toBe(true);
  });

  it('kodar och avkodar showSeed genom en tur-och-retur (standard är synlig)', () => {
    const defaultState = createDefaultState();
    expect(defaultState.document.showSeed).toBe(true);

    const state = createDefaultState();
    state.document.showSeed = false;
    const decoded = decodeState(`?${encodeState(state).toString()}`);
    expect(decoded?.document.showSeed).toBe(false);
  });

  it('kodar och avkodar "Saknat tal"-läget', () => {
    const state = createDefaultState();
    state.generator.missingNumber = true;
    const decoded = decodeState(`?${encodeState(state).toString()}`);
    expect(decoded?.generator.missingNumber).toBe(true);
  });

  describe('klockblad', () => {
    it('en länk utan "type" betyder alltid "arithmetic" (bakåtkompatibelt med länkar från innan klockan fanns)', () => {
      const decoded = decodeState('?add=0:10&n=5&seed=1');
      expect(decoded?.sheetType).toBe('arithmetic');
    });

    it('en avkodad standardkonfiguration för klockblad återskapar exakt samma AppState', () => {
      const state = createDefaultState();
      state.sheetType = 'clock';
      const decoded = decodeState(`?${encodeState(state).toString()}`);
      expect(decoded).toEqual(state);
    });

    it('kodar och avkodar alla klockinställningar genom en tur-och-retur', () => {
      const state = createDefaultState();
      state.sheetType = 'clock';
      state.clock = {
        steps: ['half', 'five'],
        directions: ['read', 'draw', 'digital', 'digitalDraw'],
        showNumerals: false,
        showMinuteTicks: true,
        count: 24,
        avoidDuplicates: false,
        seed: 555,
      };

      const decoded = decodeState(`?${encodeState(state).toString()}`);
      expect(decoded?.clock).toEqual(state.clock);
      expect(decoded?.sheetType).toBe('clock');
    });

    it('sätter footer-seeden från clock.seed, inte generator.seed, när sheetType är "clock"', () => {
      const state = createDefaultState();
      state.sheetType = 'clock';
      state.clock.seed = 111;
      state.generator.seed = 222;
      expect(toDocumentConfig(state).seed).toBe(111);
    });
  });

  describe('geometriblad', () => {
    it('en avkodad standardkonfiguration för geometriblad återskapar exakt samma AppState', () => {
      const state = createDefaultState();
      state.sheetType = 'geometry';
      const decoded = decodeState(`?${encodeState(state).toString()}`);
      expect(decoded).toEqual(state);
    });

    it('kodar och avkodar alla geometriinställningar genom en tur-och-retur', () => {
      const state = createDefaultState();
      state.sheetType = 'geometry';
      state.geometry = {
        shapes: ['triangle'],
        measures: ['perimeter'],
        sideRange: { min: 3, max: 15 },
        showUnits: false,
        count: 24,
        avoidDuplicates: false,
        seed: 555,
      };

      const decoded = decodeState(`?${encodeState(state).toString()}`);
      expect(decoded?.geometry).toEqual(state.geometry);
      expect(decoded?.sheetType).toBe('geometry');
    });

    it('faller tillbaka till standardvärden för skräpvärden i geometrifälten', () => {
      const fallback = createDefaultState();
      const decoded = decodeState('?add=0:10&gshape=kub&gmeasure=volym&gmin=abc');
      expect(decoded?.geometry.shapes).toEqual(fallback.geometry.shapes);
      expect(decoded?.geometry.measures).toEqual(fallback.geometry.measures);
      expect(decoded?.geometry.sideRange.min).toBe(fallback.geometry.sideRange.min);
    });

    it('sätter footer-seeden från geometry.seed när sheetType är "geometry"', () => {
      const state = createDefaultState();
      state.sheetType = 'geometry';
      state.geometry.seed = 111;
      state.generator.seed = 222;
      expect(toDocumentConfig(state).seed).toBe(111);
    });
  });

  describe('bråkblad', () => {
    it('en avkodad standardkonfiguration för bråkblad återskapar exakt samma AppState', () => {
      const state = createDefaultState();
      state.sheetType = 'fraction';
      const decoded = decodeState(`?${encodeState(state).toString()}`);
      expect(decoded).toEqual(state);
    });

    it('kodar och avkodar alla bråkinställningar genom en tur-och-retur', () => {
      const state = createDefaultState();
      state.sheetType = 'fraction';
      state.fraction = {
        denominators: [5, 8],
        shapes: ['circle', 'bar'],
        directions: ['shade'],
        showPercent: true,
        additionLevel: 'medium',
        count: 24,
        avoidDuplicates: false,
        seed: 555,
      };

      const decoded = decodeState(`?${encodeState(state).toString()}`);
      expect(decoded?.fraction).toEqual(state.fraction);
      expect(decoded?.sheetType).toBe('fraction');
    });

    it('sätter footer-seeden från fraction.seed, inte generator.seed, när sheetType är "fraction"', () => {
      const state = createDefaultState();
      state.sheetType = 'fraction';
      state.fraction.seed = 111;
      state.generator.seed = 222;
      expect(toDocumentConfig(state).seed).toBe(111);
    });
  });

  describe('mönsterblad', () => {
    it('en avkodad standardkonfiguration för mönsterblad återskapar exakt samma AppState', () => {
      const state = createDefaultState();
      state.sheetType = 'pattern';
      const decoded = decodeState(`?${encodeState(state).toString()}`);
      expect(decoded).toEqual(state);
    });

    it('kodar och avkodar alla mönsterinställningar genom en tur-och-retur', () => {
      const state = createDefaultState();
      state.sheetType = 'pattern';
      state.pattern = {
        startRange: { min: 3, max: 15 },
        steps: [2, 5],
        allowDescending: true,
        termCount: 8,
        hiddenCount: 3,
        count: 24,
        avoidDuplicates: false,
        seed: 555,
      };

      const decoded = decodeState(`?${encodeState(state).toString()}`);
      expect(decoded?.pattern).toEqual(state.pattern);
      expect(decoded?.sheetType).toBe('pattern');
    });

    it('faller tillbaka till standardvärden för skräpvärden i mönsterfälten', () => {
      const fallback = createDefaultState();
      const decoded = decodeState('?add=0:10&psteps=&pmin=abc');
      expect(decoded?.pattern.steps).toEqual(fallback.pattern.steps);
      expect(decoded?.pattern.startRange.min).toBe(fallback.pattern.startRange.min);
    });

    it('sätter footer-seeden från pattern.seed när sheetType är "pattern"', () => {
      const state = createDefaultState();
      state.sheetType = 'pattern';
      state.pattern.seed = 111;
      state.generator.seed = 222;
      expect(toDocumentConfig(state).seed).toBe(111);
    });
  });

  describe('ekvationsblad', () => {
    it('en avkodad standardkonfiguration för ekvationsblad återskapar exakt samma AppState', () => {
      const state = createDefaultState();
      state.sheetType = 'equation';
      const decoded = decodeState(`?${encodeState(state).toString()}`);
      expect(decoded).toEqual(state);
    });

    it('kodar och avkodar alla ekvationsinställningar genom en tur-och-retur', () => {
      const state = createDefaultState();
      state.sheetType = 'equation';
      state.equation = {
        operations: { add: false, sub: true, mul: true, div: false },
        operandRange: { min: 3, max: 15 },
        allowNegative: true,
        divisionRemainder: true,
        directions: ['word'],
        wordDifficulty: 'hard',
        count: 24,
        avoidDuplicates: false,
        seed: 555,
      };

      const decoded = decodeState(`?${encodeState(state).toString()}`);
      expect(decoded?.equation).toEqual(state.equation);
      expect(decoded?.sheetType).toBe('equation');
    });

    it('faller tillbaka till standardvärden för skräpvärden i ekvationsfälten', () => {
      const fallback = createDefaultState();
      const decoded = decodeState('?add=0:10&eops=&emin=abc');
      expect(decoded?.equation.operations).toEqual(fallback.equation.operations);
      expect(decoded?.equation.operandRange.min).toBe(fallback.equation.operandRange.min);
    });

    it('sätter footer-seeden från equation.seed när sheetType är "equation"', () => {
      const state = createDefaultState();
      state.sheetType = 'equation';
      state.equation.seed = 111;
      state.generator.seed = 222;
      expect(toDocumentConfig(state).seed).toBe(111);
    });
  });

  describe('enhetsbytesblad', () => {
    it('en avkodad standardkonfiguration för enhetsbytesblad återskapar exakt samma AppState', () => {
      const state = createDefaultState();
      state.sheetType = 'measurement';
      const decoded = decodeState(`?${encodeState(state).toString()}`);
      expect(decoded).toEqual(state);
    });

    it('kodar och avkodar alla enhetsbytesinställningar genom en tur-och-retur', () => {
      const state = createDefaultState();
      state.sheetType = 'measurement';
      state.measurement = {
        quantities: ['time'],
        units: {
          length: ['mm', 'cm', 'dm', 'm', 'km'],
          mass: ['g', 'hg', 'kg'],
          volume: ['ml', 'cl', 'dl', 'l'],
          time: ['min', 'h'],
        },
        valueRange: { min: 3, max: 150 },
        count: 24,
        avoidDuplicates: false,
        seed: 555,
      };

      const decoded = decodeState(`?${encodeState(state).toString()}`);
      expect(decoded?.measurement).toEqual(state.measurement);
      expect(decoded?.sheetType).toBe('measurement');
    });

    it('faller tillbaka till standardvärden för skräpvärden i enhetsbytesfälten', () => {
      const fallback = createDefaultState();
      const decoded = decodeState('?add=0:10&mq=volm&mmin=abc');
      expect(decoded?.measurement.quantities).toEqual(fallback.measurement.quantities);
      expect(decoded?.measurement.valueRange.min).toBe(fallback.measurement.valueRange.min);
    });

    it('behåller ett begränsat enhetsval per storhet genom en tur-och-retur', () => {
      const state = createDefaultState();
      state.sheetType = 'measurement';
      state.measurement.units.length = ['cm', 'm'];
      state.measurement.units.time = ['min', 'h'];

      const decoded = decodeState(`?${encodeState(state).toString()}`);
      expect(decoded?.measurement.units.length).toEqual(['cm', 'm']);
      expect(decoded?.measurement.units.time).toEqual(['min', 'h']);
      // Ej ändrade storheter ska fortfarande vara oförändrade (alla enheter).
      expect(decoded?.measurement.units.mass).toEqual(createDefaultState().measurement.units.mass);
    });

    it('faller tillbaka till alla enheter för ett ogiltigt eller otillräckligt enhetsval', () => {
      const fallback = createDefaultState();
      // "xyz" är ingen giltig längdenhet, och "cm" ensam räcker inte för att
      // bilda ett enhetspar — båda fallen ska falla tillbaka till alla enheter.
      const decoded = decodeState('?add=0:10&mulen=xyz,cm');
      expect(decoded?.measurement.units.length).toEqual(fallback.measurement.units.length);
    });

    it('sätter footer-seeden från measurement.seed när sheetType är "measurement"', () => {
      const state = createDefaultState();
      state.sheetType = 'measurement';
      state.measurement.seed = 111;
      state.generator.seed = 222;
      expect(toDocumentConfig(state).seed).toBe(111);
    });
  });

  describe('decimaltalsblad', () => {
    it('en avkodad standardkonfiguration för decimaltalsblad återskapar exakt samma AppState', () => {
      const state = createDefaultState();
      state.sheetType = 'decimal';
      const decoded = decodeState(`?${encodeState(state).toString()}`);
      expect(decoded).toEqual(state);
    });

    it('kodar och avkodar alla decimaltalsinställningar genom en tur-och-retur', () => {
      const state = createDefaultState();
      state.sheetType = 'decimal';
      state.decimal = {
        operations: { mul: true, div: false },
        factors: [0.25, 0.5],
        wholeRange: { min: 3, max: 15 },
        count: 24,
        avoidDuplicates: false,
        allowDecimalAnswers: true,
        seed: 555,
      };

      const decoded = decodeState(`?${encodeState(state).toString()}`);
      expect(decoded?.decimal).toEqual(state.decimal);
      expect(decoded?.sheetType).toBe('decimal');
    });

    it('faller tillbaka till standardvärden för skräpvärden i decimaltalsfälten', () => {
      const fallback = createDefaultState();
      const decoded = decodeState('?add=0:10&dcops=xyz&dcfactors=0.3,0.9&dcmin=abc');
      expect(decoded?.decimal.operations).toEqual(fallback.decimal.operations);
      expect(decoded?.decimal.factors).toEqual(fallback.decimal.factors);
      expect(decoded?.decimal.wholeRange.min).toBe(fallback.decimal.wholeRange.min);
    });

    it('en länk utan dcallow (delad innan inställningen fanns) ger decimalsvar PÅ, inte standardens AV', () => {
      const decoded = decodeState('?type=decimal&dcops=mul,div');
      expect(decoded?.decimal.allowDecimalAnswers).toBe(true);
    });

    it('sätter footer-seeden från decimal.seed när sheetType är "decimal"', () => {
      const state = createDefaultState();
      state.sheetType = 'decimal';
      state.decimal.seed = 111;
      state.generator.seed = 222;
      expect(toDocumentConfig(state).seed).toBe(111);
    });
  });
});
