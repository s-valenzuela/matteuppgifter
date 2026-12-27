import { computeDefaultInstructions, createDefaultState, type AppState } from './state';

export interface Preset {
  id: string;
  label: string;
  /** Årskurser bladet passar för, se GRADE_LABELS. */
  grades: Grade[];
  description: string;
  /** Två exempelrader till bladets miniatyr i galleriet. */
  sample: string[];
  /**
   * En post per årskurs (3 och/eller 6) vars nationella prov i matematik
   * (PRIM-gruppens frisläppta delprov, se national-test-mapping.md i
   * projektminnet för vilka delprov/år som faktiskt lästs) återkommande
   * tränar en färdighet som bladet övar. Medvetet utan årtal — provet
   * ändras år för år och markeringen ska visa att färdigheten är relevant
   * för NP generellt, inte peka ut ett enskilt provtillfälle. note
   * beskriver vilken uppgiftstyp som matchade.
   */
  nationalTest?: { grade: '3' | '6'; note: string }[];
  build: () => AppState;
}

export type Grade = 'F-1' | '2-3' | '4-6';

export const GRADE_LABELS: Record<Grade, string> = {
  'F-1': 'F–1',
  '2-3': '2–3',
  '4-6': '4–6',
};

export const PRESETS: Preset[] = [
  {
    id: 'add-0-10',
    grades: ['F-1'],
    description: 'Plus med tal upp till 10.',
    sample: ['3 + 5 = ___', '7 + 2 = ___'],
    label: 'Addition 0–10',
    build: () => {
      const state = createDefaultState();
      state.generator.operations = {
        add: { enabled: true, operandRange: { min: 0, max: 10 } },
        sub: { enabled: false, operandRange: { min: 0, max: 10 } },
        mul: { enabled: false, operandRange: { min: 0, max: 10 } },
        div: { enabled: false, operandRange: { min: 1, max: 10 } },
      };
      state.document.header.title = 'Addition 0–10';
      state.document.header.instructions = computeDefaultInstructions(state);
      return state;
    },
  },
  {
    id: 'add-sub-no-ten-crossing',
    grades: ['2-3'],
    description: 'Plus och minus där man aldrig behöver växla.',
    sample: ['23 + 14 = ___', '47 − 25 = ___'],
    label: 'Plus och minus utan tiotalsövergång',
    build: () => {
      const state = createDefaultState();
      state.generator.operations = {
        add: { enabled: true, operandRange: { min: 0, max: 20 }, avoidTenCrossing: true },
        sub: {
          enabled: true,
          operandRange: { min: 0, max: 20 },
          noNegative: true,
          avoidTenCrossing: true,
        },
        mul: { enabled: false, operandRange: { min: 0, max: 10 } },
        div: { enabled: false, operandRange: { min: 1, max: 10 } },
      };
      state.document.header.title = 'Addition och subtraktion utan tiotalsövergång';
      state.document.header.instructions = computeDefaultInstructions(state);
      return state;
    },
  },
  {
    id: 'multiplication-tables',
    grades: ['2-3', '4-6'],
    description: 'Hela gångertabellen 1–10.',
    sample: ['6 × 7 = ___', '9 × 4 = ___'],
    label: 'Multiplikationstabeller',
    nationalTest: [
      {
        grade: '3',
        note: 'Multiplikationstabellerna (särskilt 2, 3 och 6) förekommer återkommande i nationella provet.',
      },
    ],
    build: () => {
      const state = createDefaultState();
      state.generator.operations = {
        add: { enabled: false, operandRange: { min: 0, max: 10 } },
        sub: { enabled: false, operandRange: { min: 0, max: 10 } },
        mul: {
          enabled: true,
          operandRange: { min: 1, max: 10 },
          tables: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10],
        },
        div: { enabled: false, operandRange: { min: 1, max: 10 } },
      };
      state.document.header.title = 'Multiplikationstabeller';
      state.document.header.instructions = computeDefaultInstructions(state);
      return state;
    },
  },
  {
    id: 'mixed-0-100',
    grades: ['4-6'],
    description: 'Alla fyra räknesätten blandade.',
    sample: ['64 + 27 = ___', '56 ÷ 8 = ___'],
    label: 'Blandat 0–100',
    nationalTest: [
      {
        grade: '6',
        note: 'Grundläggande huvudräkning och uppställning med de fyra räknesätten förekommer återkommande i nationella provet.',
      },
    ],
    build: () => {
      const state = createDefaultState();
      state.generator.operations = {
        add: { enabled: true, operandRange: { min: 0, max: 100 } },
        sub: { enabled: true, operandRange: { min: 0, max: 100 }, noNegative: true },
        mul: { enabled: true, operandRange: { min: 0, max: 10 } },
        div: { enabled: true, operandRange: { min: 1, max: 10 } },
      };
      state.document.header.title = 'Blandat 0–100';
      state.document.header.instructions = computeDefaultInstructions(state);
      return state;
    },
  },
  {
    id: 'clock-hour-half',
    grades: ['F-1'],
    description: 'Läs av klockan, hel och halv timme.',
    sample: ['Halv tre', 'Klockan sju'],
    label: 'Klockan – hel och halv',
    build: () => {
      const state = createDefaultState();
      state.sheetType = 'clock';
      state.clock.steps = ['hour', 'half'];
      state.document.header.title = 'Klockan — hel och halv';
      state.document.header.instructions = computeDefaultInstructions(state);
      return state;
    },
  },
  {
    id: 'clock-quarter',
    grades: ['2-3'],
    description: 'Läs av klockan med kvart över och kvart i.',
    sample: ['Kvart över fyra', 'Kvart i nio'],
    label: 'Klockan – kvart',
    nationalTest: [
      {
        grade: '3',
        note: 'Klockan (bl.a. att räkna med kvart eller halvtimme, eller räkna ut minuter till ett klockslag) förekommer återkommande i nationella provet.',
      },
    ],
    build: () => {
      const state = createDefaultState();
      state.sheetType = 'clock';
      state.clock.steps = ['hour', 'half', 'quarter'];
      state.document.header.title = 'Klockan — kvart';
      state.document.header.instructions = computeDefaultInstructions(state);
      return state;
    },
  },
  {
    id: 'clock-five',
    grades: ['2-3', '4-6'],
    description: 'Läs av klockan på fem minuter när.',
    sample: ['Tjugo över två', 'Fem i halv sex'],
    label: 'Klockan – alla minuter',
    nationalTest: [{ grade: '6', note: 'Tidsberäkning förekommer i nationella provet.' }],
    build: () => {
      const state = createDefaultState();
      state.sheetType = 'clock';
      state.clock.steps = ['hour', 'half', 'quarter', 'five'];
      state.document.header.title = 'Klockan — alla minuter';
      state.document.header.instructions = computeDefaultInstructions(state);
      return state;
    },
  },
  {
    id: 'fraction-circle',
    grades: ['2-3'],
    description: 'Skriv vilket bråk som är färglagt.',
    sample: ['Hur stor del är färglagd?', 'Svar: ___ / ___'],
    label: 'Bråk – läs av',
    nationalTest: [
      { grade: '3', note: 'Att läsa av bråk i en bild förekommer i nationella provet.' },
    ],
    build: () => {
      const state = createDefaultState();
      state.sheetType = 'fraction';
      state.fraction.denominators = [2, 3, 4];
      state.fraction.shapes = ['circle'];
      state.fraction.directions = ['identify'];
      state.document.answerStyle = 'box';
      state.document.header.title = 'Bråk — cirkel';
      state.document.header.instructions = computeDefaultInstructions(state);
      return state;
    },
  },
  {
    id: 'fraction-shade',
    grades: ['2-3', '4-6'],
    description: 'Färglägg rätt del av figuren.',
    sample: ['Färglägg 2/3', 'Färglägg 3/4'],
    label: 'Bråk – färglägg',
    nationalTest: [
      { grade: '3', note: 'Att läsa av bråk i en bild förekommer i nationella provet.' },
    ],
    build: () => {
      const state = createDefaultState();
      state.sheetType = 'fraction';
      state.fraction.denominators = [2, 3, 4, 5, 6];
      state.fraction.shapes = ['circle', 'bar'];
      state.fraction.directions = ['shade'];
      state.document.answerStyle = 'box';
      state.document.header.title = 'Bråk — färglägg';
      state.document.header.instructions = computeDefaultInstructions(state);
      return state;
    },
  },
  {
    id: 'fraction-of-number',
    grades: ['4-6'],
    description: 'Räkna ut bråkdelen av ett tal.',
    sample: ['2/5 av 240 = ___', '3/4 av 128 = ___'],
    label: 'Bråk – bråkdel av tal',
    nationalTest: [
      {
        grade: '3',
        note: 'Bråkdel av ett antal (t.ex. en fjärdedel av 20) förekommer i nationella provet — delvis matchning, provets tal är ofta mindre.',
      },
      {
        grade: '6',
        note: 'Bråkuppgifter utan figur (bråkdel av ett tal, eller bråk till procent) förekommer återkommande i nationella provet — exakt form (bråkdel av mängd/tid, likvärdighet) varierar.',
      },
    ],
    build: () => {
      const state = createDefaultState();
      state.sheetType = 'fraction';
      state.fraction.denominators = [2, 3, 4, 5, 6, 8, 10];
      state.fraction.directions = ['ofNumber'];
      state.document.answerStyle = 'line';
      state.document.header.title = 'Bråk — bråkdel av tal';
      state.document.header.instructions = computeDefaultInstructions(state);
      return state;
    },
  },
  {
    id: 'fraction-percent-of-number',
    grades: ['4-6'],
    description: 'Räkna ut procentandelen av ett tal.',
    sample: ['20 % av 150 = ___', '75 % av 80 = ___'],
    label: 'Bråk – procent av tal',
    nationalTest: [
      {
        grade: '6',
        note: 'Bråkuppgifter utan figur (bråkdel av ett tal, eller bråk till procent) förekommer återkommande i nationella provet — exakt form (bråkdel av mängd/tid, likvärdighet) varierar.',
      },
    ],
    build: () => {
      const state = createDefaultState();
      state.sheetType = 'fraction';
      state.fraction.directions = ['percentOfNumber'];
      state.document.answerStyle = 'line';
      state.document.header.title = 'Bråk — procent av tal';
      state.document.header.instructions = computeDefaultInstructions(state);
      return state;
    },
  },
  {
    id: 'fraction-add-sub',
    grades: ['4-6'],
    description: 'Addera och subtrahera bråk, även med olika nämnare.',
    sample: ['1/2 + 1/4 = ___', '3/4 + 6/4 = ___'],
    label: 'Bråk – addition/subtraktion',
    build: () => {
      const state = createDefaultState();
      state.sheetType = 'fraction';
      state.fraction.denominators = [2, 3, 4, 6, 8];
      state.fraction.directions = ['addSub'];
      state.fraction.additionLevel = 'medium';
      state.document.answerStyle = 'line';
      state.document.header.title = 'Bråk — addition och subtraktion';
      state.document.header.instructions = computeDefaultInstructions(state);
      return state;
    },
  },
  {
    id: 'geometry-area',
    grades: ['4-6'],
    description: 'Räkna ut arean av rektanglar.',
    sample: ['6 cm × 4 cm', 'Area = ___ cm²'],
    label: 'Area – rektangel',
    nationalTest: [
      {
        grade: '6',
        note: 'Areauppgifter (bl.a. där arean är given och en sida ska räknas ut, eller area kopplad till ett mönster/en formel) förekommer i nationella provet.',
      },
    ],
    build: () => {
      const state = createDefaultState();
      state.sheetType = 'geometry';
      state.geometry.shapes = ['rectangle'];
      state.geometry.measures = ['area'];
      state.document.answerStyle = 'line';
      state.document.header.title = 'Area — rektangel';
      state.document.header.instructions = computeDefaultInstructions(state);
      return state;
    },
  },
  {
    id: 'geometry-perimeter-mixed',
    grades: ['4-6'],
    description: 'Omkrets av rektanglar, trianglar och cirklar.',
    sample: ['Omkrets = ___ cm', 'Omkrets = ___ cm'],
    label: 'Omkrets – blandade figurer',
    nationalTest: [
      {
        grade: '6',
        note: 'Omkretsuppgifter (bl.a. omkretsen av en kvadrat, eller omkrets kopplad till ett mönster/en formel) förekommer i nationella provet.',
      },
    ],
    build: () => {
      const state = createDefaultState();
      state.sheetType = 'geometry';
      state.geometry.shapes = ['rectangle', 'triangle', 'circle'];
      state.geometry.measures = ['perimeter'];
      state.document.answerStyle = 'line';
      state.document.header.title = 'Omkrets — blandade figurer';
      state.document.header.instructions = computeDefaultInstructions(state);
      return state;
    },
  },
  {
    id: 'geometry-angle-measure',
    grades: ['4-6'],
    description: 'Mät vinklar med gradskiva.',
    sample: ['Vinkeln = ___ °', 'Vinkeln = ___ °'],
    label: 'Mät vinklar',
    nationalTest: [
      {
        grade: '6',
        note: 'Uppgifter om hörn/vinklar (bl.a. vinkelmätning med gradskiva) förekommer i nationella provet.',
      },
    ],
    build: () => {
      const state = createDefaultState();
      state.sheetType = 'geometry';
      state.geometry.shapes = ['angle'];
      state.geometry.measures = ['angle'];
      state.document.answerStyle = 'line';
      state.document.header.title = 'Mät vinklar';
      state.document.header.instructions = computeDefaultInstructions(state);
      return state;
    },
  },
  {
    id: 'geometry-angle-sum',
    grades: ['4-6'],
    description: 'Räkna ut triangelns tredje vinkel.',
    sample: ['Den tredje vinkeln = ___ °', 'Den tredje vinkeln = ___ °'],
    label: 'Vinkelsumma i triangel',
    build: () => {
      const state = createDefaultState();
      state.sheetType = 'geometry';
      state.geometry.shapes = ['triangle'];
      state.geometry.measures = ['angleSum'];
      state.document.answerStyle = 'line';
      state.document.header.title = 'Vinkelsumma i triangel';
      state.document.header.instructions = computeDefaultInstructions(state);
      return state;
    },
  },
  {
    id: 'pattern-ascending',
    grades: ['F-1', '2-3'],
    description: 'Fyll i talen som saknas i följden.',
    sample: ['2, 4, 6, ___, 10', '5, 10, ___, 20'],
    label: 'Talföljder uppåt',
    nationalTest: [
      { grade: '3', note: 'Talmönster och talföljder förekommer i nationella provet.' },
    ],
    build: () => {
      const state = createDefaultState();
      state.sheetType = 'pattern';
      state.pattern.steps = [1, 2, 5, 10];
      state.pattern.allowDescending = false;
      state.document.header.title = 'Talföljder — uppåt';
      state.document.header.instructions = computeDefaultInstructions(state);
      return state;
    },
  },
  {
    id: 'pattern-mixed',
    grades: ['2-3', '4-6'],
    description: 'Talföljder uppåt och nedåt.',
    sample: ['30, 27, ___, 21', '3, 8, 13, ___'],
    label: 'Talföljder blandat',
    nationalTest: [
      { grade: '3', note: 'Talmönster och talföljder förekommer i nationella provet.' },
      { grade: '6', note: 'Talmönster/talföljder förekommer i nationella provet.' },
    ],
    build: () => {
      const state = createDefaultState();
      state.sheetType = 'pattern';
      state.pattern.steps = [1, 2, 3, 5, 10];
      state.pattern.allowDescending = true;
      state.document.header.title = 'Talföljder — blandat';
      state.document.header.instructions = computeDefaultInstructions(state);
      return state;
    },
  },
  {
    id: 'equation-add-sub',
    grades: ['4-6'],
    description: 'Hitta x i enkla ekvationer.',
    sample: ['x + 5 = 12', '18 − x = 11'],
    label: 'Ekvationer – plus och minus',
    nationalTest: [
      {
        grade: '3',
        note: 'Ekvationer med lucka ("hitta talet") i addition/subtraktion förekommer återkommande i nationella provet, om än med mindre tal.',
      },
      { grade: '6', note: 'Ekvationer ("hitta x") förekommer återkommande i nationella provet.' },
    ],
    build: () => {
      const state = createDefaultState();
      state.sheetType = 'equation';
      state.equation.operations = { add: true, sub: true, mul: false, div: false };
      state.equation.operandRange = { min: 1, max: 20 };
      state.document.answerStyle = 'line';
      state.document.header.title = 'Ekvationer — plus och minus';
      state.document.header.instructions = computeDefaultInstructions(state);
      return state;
    },
  },
  {
    id: 'equation-word-easy',
    grades: ['4-6'],
    description: 'Enkla textuppgifter med en obekant, utan "x".',
    sample: ['Edit och hennes pappa är 46 år...', 'Det finns 13 vita och 29 röda bollar...'],
    label: 'Textuppgifter – lätt',
    nationalTest: [
      {
        grade: '3',
        note: 'Enstegs textuppgifter med en obekant summa/del (t.ex. två personers sammanlagda ålder, eller hur mycket fler/färre en grupp är) förekommer i nationella provet.',
      },
    ],
    build: () => {
      const state = createDefaultState();
      state.sheetType = 'equation';
      state.equation.operations = { add: true, sub: true, mul: false, div: false };
      state.equation.operandRange = { min: 5, max: 50 };
      state.equation.directions = ['word'];
      state.document.answerStyle = 'line';
      state.document.header.title = 'Ekvationer — textuppgifter, lätt';
      state.document.header.instructions = computeDefaultInstructions(state);
      return state;
    },
  },
  {
    id: 'equation-division-remainder',
    grades: ['2-3', '4-6'],
    description: 'Textuppgifter om division som inte går jämnt upp.',
    sample: [
      '17 godisar i påsar med 5 i varje...',
      'Hur många hela påsar, och hur många blir över?',
    ],
    label: 'Division med rest',
    nationalTest: [
      {
        grade: '3',
        note: 'Division med rest i en textuppgift förekommer i nationella provet, men saknade tidigare ett eget blad i appen.',
      },
    ],
    build: () => {
      const state = createDefaultState();
      state.sheetType = 'equation';
      state.equation.operations = { add: false, sub: false, mul: false, div: true };
      state.equation.operandRange = { min: 2, max: 10 };
      state.equation.divisionRemainder = true;
      state.equation.directions = ['word'];
      state.document.answerStyle = 'line';
      state.document.header.title = 'Division med rest';
      state.document.header.instructions = computeDefaultInstructions(state);
      return state;
    },
  },
  {
    id: 'equation-all-operations',
    grades: ['4-6'],
    description: 'Ekvationer med alla fyra räknesätten.',
    sample: ['4 · x = 28', 'x ÷ 3 = 6'],
    label: 'Ekvationer – alla räknesätt',
    nationalTest: [
      { grade: '6', note: 'Ekvationer ("hitta x") förekommer återkommande i nationella provet.' },
    ],
    build: () => {
      const state = createDefaultState();
      state.sheetType = 'equation';
      state.equation.operations = { add: true, sub: true, mul: true, div: true };
      state.equation.operandRange = { min: 1, max: 12 };
      state.document.answerStyle = 'line';
      state.document.header.title = 'Ekvationer — alla räknesätt';
      state.document.header.instructions = computeDefaultInstructions(state);
      return state;
    },
  },
  {
    id: 'equation-word-medium',
    grades: ['4-6'],
    description: 'Textuppgifter som löses i två steg.',
    sample: ['Alex hade ett antal kronor…', 'Hur många från början?'],
    label: 'Textuppgifter – medel',
    nationalTest: [
      {
        grade: '3',
        note: 'Flerstegs textuppgifter (bl.a. med pengar) förekommer i nationella provet — delvis matchning, bladets upplägg (lös för x) skiljer sig från provets fria räknesätt.',
      },
      {
        grade: '6',
        note: 'Flerstegs textuppgifter är vanliga i nationella provet, men bladets exakta upplägg (lös för x) är inte identiskt med provens formulering.',
      },
    ],
    build: () => {
      const state = createDefaultState();
      state.sheetType = 'equation';
      state.equation.directions = ['word'];
      state.equation.wordDifficulty = 'medium';
      state.document.answerStyle = 'line';
      state.document.header.title = 'Ekvationer — textuppgifter, medel';
      state.document.header.instructions = computeDefaultInstructions(state);
      return state;
    },
  },
  {
    id: 'equation-word-hard',
    grades: ['4-6'],
    description: 'Textuppgifter där en summa delas med bråk.',
    sample: ['Mira, Leo och Sara delar…', 'Hur mycket får Sara?'],
    label: 'Textuppgifter – svår',
    nationalTest: [
      {
        grade: '6',
        note: 'En av scenarietyperna (tre personer, där en har "x gånger så många" och en annan "x fler/färre" än en tredje) motsvarar Np6 2019 Delprov D, uppgift 33.',
      },
    ],
    build: () => {
      const state = createDefaultState();
      state.sheetType = 'equation';
      state.equation.directions = ['word'];
      state.equation.wordDifficulty = 'hard';
      state.document.answerStyle = 'line';
      state.document.header.title = 'Ekvationer — textuppgifter, svår';
      state.document.header.instructions = computeDefaultInstructions(state);
      return state;
    },
  },
  {
    id: 'measurement-length',
    grades: ['4-6'],
    description: 'Byt mellan mm, cm, dm, m och km.',
    sample: ['3,5 m = ___ cm', '40 mm = ___ cm'],
    label: 'Enhetsbyten – längd',
    nationalTest: [
      {
        grade: '3',
        note: 'Mätning och enhetsbyten (bl.a. cm, dl och liter) förekommer i nationella provet — delvis matchning, bladet har fler enheter än provet.',
      },
      {
        grade: '6',
        note: 'Enhetsomvandling (längd, vikt, volym eller tid) förekommer återkommande i nationella provet.',
      },
    ],
    build: () => {
      const state = createDefaultState();
      state.sheetType = 'measurement';
      state.measurement.quantities = ['length'];
      state.document.answerStyle = 'line';
      state.document.header.title = 'Enhetsbyten — längd';
      state.document.header.instructions = computeDefaultInstructions(state);
      return state;
    },
  },
  {
    id: 'measurement-mixed',
    grades: ['4-6'],
    description: 'Längd, vikt, volym och tid blandat.',
    sample: ['2 kg = ___ hg', '3 dl = ___ cl'],
    label: 'Enhetsbyten – blandat',
    nationalTest: [
      {
        grade: '6',
        note: 'Enhetsomvandling (längd, vikt, volym eller tid) förekommer återkommande i nationella provet.',
      },
    ],
    build: () => {
      const state = createDefaultState();
      state.sheetType = 'measurement';
      state.measurement.quantities = ['length', 'mass', 'volume', 'time'];
      state.document.answerStyle = 'line';
      state.document.header.title = 'Enhetsbyten — blandat';
      state.document.header.instructions = computeDefaultInstructions(state);
      return state;
    },
  },
  {
    id: 'numberline-ten-crossing',
    grades: ['F-1'],
    description: 'Räkna med tiotalsövergång med hjälp av en tallinje 0–20.',
    sample: ['8 + 5 = ___', '13 − 6 = ___'],
    label: 'Tallinje – tiotalsövergång',
    nationalTest: [
      {
        grade: '3',
        note: 'Addition och subtraktion med tiotalsövergång (skriftlig räknemetod) förekommer återkommande i nationella provet.',
      },
    ],
    build: () => {
      const state = createDefaultState();
      state.sheetType = 'numberline';
      state.numberline.figures = ['line'];
      state.numberline.lineMax = 20;
      state.numberline.operandRange = { min: 1, max: 9 };
      state.document.header.title = 'Tallinje — tiotalsövergång';
      state.document.header.instructions = computeDefaultInstructions(state);
      return state;
    },
  },
  {
    id: 'hundred-chart-ten-crossing',
    grades: ['2-3'],
    description: 'Räkna med tiotalsövergång med hjälp av hundrutan.',
    sample: ['36 + 7 = ___', '52 − 8 = ___'],
    label: 'Hundraruta – tiotalsövergång',
    nationalTest: [
      {
        grade: '3',
        note: 'Addition och subtraktion med tiotalsövergång (skriftlig räknemetod) förekommer återkommande i nationella provet.',
      },
    ],
    build: () => {
      const state = createDefaultState();
      state.sheetType = 'numberline';
      state.numberline.figures = ['chart'];
      state.numberline.operandRange = { min: 1, max: 90 };
      state.document.header.title = 'Hundraruta — tiotalsövergång';
      state.document.header.instructions = computeDefaultInstructions(state);
      return state;
    },
  },
  {
    id: 'coordinate-first-quadrant',
    grades: ['4-6'],
    description: 'Läs av och sätt ut punkter i ett rutnät 0–10.',
    sample: ['A(3, 5)', 'Punkt B: (7, 2)'],
    label: 'Koordinatsystem — positiva tal',
    nationalTest: [
      {
        grade: '6',
        note: 'Koordinatuppgifter förekommer i nationella provet, men ofta kombinerat med att tolka en graf/lutning som appen inte stödjer — delvis matchning.',
      },
    ],
    build: () => {
      const state = createDefaultState();
      state.sheetType = 'coordinate';
      state.coordinate.quadrants = 'first';
      state.coordinate.gridMax = 10;
      state.coordinate.directions = ['read', 'plot'];
      state.document.header.title = 'Koordinatsystem';
      state.document.header.instructions = computeDefaultInstructions(state);
      return state;
    },
  },
  {
    id: 'coordinate-four-quadrants',
    grades: ['4-6'],
    description: 'Koordinatsystem med alla fyra kvadranterna och negativa tal.',
    sample: ['A(−4, 6)', 'Punkt B: (3, −2)'],
    label: 'Koordinatsystem — fyra kvadranter',
    nationalTest: [
      {
        grade: '6',
        note: 'Koordinatuppgifter förekommer i nationella provet, men ofta kombinerat med att tolka en graf/lutning som appen inte stödjer — delvis matchning.',
      },
    ],
    build: () => {
      const state = createDefaultState();
      state.sheetType = 'coordinate';
      state.coordinate.quadrants = 'four';
      state.coordinate.gridMax = 10;
      state.coordinate.directions = ['read', 'plot'];
      state.document.header.title = 'Koordinatsystem — fyra kvadranter';
      state.document.header.instructions = computeDefaultInstructions(state);
      return state;
    },
  },
  {
    id: 'statistics-mean-mode',
    grades: ['4-6'],
    description: 'Räkna ut medelvärde, median och typvärde från en lista med tal.',
    sample: ['14, 16, 14, 18, 15', 'Vad är typvärdet?'],
    label: 'Statistik — medelvärde, median, typvärde',
    build: () => {
      const state = createDefaultState();
      state.sheetType = 'statistics';
      state.statistics.directions = ['mean', 'median', 'mode'];
      state.document.header.title = 'Statistik — medelvärde, median och typvärde';
      state.document.header.instructions = computeDefaultInstructions(state);
      return state;
    },
  },
  {
    id: 'statistics-table-diagram',
    grades: ['4-6'],
    description: 'Läs av tabeller och stapeldiagram och svara på frågor om dem.',
    sample: ['Vilken kategori har flest?', 'Hur många är det totalt?'],
    label: 'Statistik — tabell och diagram',
    nationalTest: [
      {
        grade: '3',
        note: 'Att läsa av och fylla i tabeller och diagram (stapel- och cirkeldiagram) förekommer i nationella provet.',
      },
    ],
    build: () => {
      const state = createDefaultState();
      state.sheetType = 'statistics';
      state.statistics.directions = ['table', 'diagram'];
      state.document.header.title = 'Statistik — tabell och diagram';
      state.document.header.instructions = computeDefaultInstructions(state);
      return state;
    },
  },
  {
    id: 'probability-dice-bag',
    grades: ['4-6'],
    description: 'Räkna ut sannolikheten vid tärningskast och dragning ur en påse.',
    sample: ['Vad är sannolikheten att få en sexa?', 'Dra en röd kula ur påsen?'],
    label: 'Sannolikhet — tärning och påse',
    nationalTest: [
      {
        grade: '3',
        note: 'Att jämföra chanser utifrån antal föremål förekommer i nationella provet — delvis matchning, provets tal är ofta enklare.',
      },
      {
        grade: '6',
        note: 'Sannolikhet (chansen för en viss händelse, uttryckt som bråk) förekommer återkommande i nationella provet.',
      },
    ],
    build: () => {
      const state = createDefaultState();
      state.sheetType = 'probability';
      state.probability.directions = ['dice', 'bag'];
      state.document.header.title = 'Sannolikhet — tärning och påse';
      state.document.header.instructions = computeDefaultInstructions(state);
      return state;
    },
  },
  {
    id: 'probability-combinatorics',
    grades: ['4-6'],
    description: 'Räkna ut sannolikheten med lyckohjul och hur många kombinationer det finns.',
    sample: ['Hur många kombinationer av tröja och byxor?', 'Var stannar pilen?'],
    label: 'Sannolikhet — lyckohjul och kombinatorik',
    nationalTest: [
      {
        grade: '6',
        note: 'Sannolikhet och enkel kombinatorik (hur många olika kombinationer två oberoende val ger) förekommer i nationella provet.',
      },
    ],
    build: () => {
      const state = createDefaultState();
      state.sheetType = 'probability';
      state.probability.directions = ['spinner', 'combinatorics'];
      state.document.header.title = 'Sannolikhet — lyckohjul och kombinatorik';
      state.document.header.instructions = computeDefaultInstructions(state);
      return state;
    },
  },
  {
    id: 'graphs-single-line',
    grades: ['4-6'],
    description: 'Läs av en rät linje — pris, sträcka, volym eller sparande.',
    sample: ['Vad kostar 3 kg äpplen?', 'Svar: ___ kr'],
    label: 'Grafer — läs av en linje',
    nationalTest: [
      {
        grade: '6',
        note: 'Att tolka en graf (t.ex. en sambandsgraf mellan två storheter) förekommer återkommande i nationella provet.',
      },
    ],
    build: () => {
      const state = createDefaultState();
      state.sheetType = 'graphs';
      state.graphs.kinds = ['single'];
      state.graphs.directions = ['forward', 'inverse', 'rate'];
      state.document.answerStyle = 'line';
      state.document.header.title = 'Grafer — läs av en linje';
      state.document.header.instructions = computeDefaultInstructions(state);
      return state;
    },
  },
  {
    id: 'graphs-compare-pause',
    grades: ['4-6'],
    description: 'Jämför två linjer i samma graf, eller läs av en paus i resan.',
    sample: ['Vem har cyklat längst efter 3 timmar?', 'Hur länge stod cykeln still?'],
    label: 'Grafer — jämför och paus',
    nationalTest: [
      {
        grade: '6',
        note: 'Att tolka och jämföra grafer förekommer återkommande i nationella provet.',
      },
    ],
    build: () => {
      const state = createDefaultState();
      state.sheetType = 'graphs';
      state.graphs.kinds = ['compare', 'pause'];
      state.document.answerStyle = 'line';
      state.document.header.title = 'Grafer — jämför och paus';
      state.document.header.instructions = computeDefaultInstructions(state);
      return state;
    },
  },
  {
    id: 'decimal-mul-div',
    grades: ['4-6'],
    description: 'Gånger och delat med decimaltal som 0,5 och 0,25.',
    sample: ['8 × 0,25 = ___', '3 ÷ 0,5 = ___'],
    label: 'Decimaltal gånger och delat',
    nationalTest: [
      {
        grade: '6',
        note: 'Decimaltal (beräkningar och storleksordning) förekommer återkommande i nationella provet.',
      },
    ],
    build: () => {
      const state = createDefaultState();
      state.sheetType = 'decimal';
      state.document.answerStyle = 'line';
      state.document.header.title = 'Decimaltal — gånger och delat';
      state.document.header.instructions = computeDefaultInstructions(state);
      return state;
    },
  },
];
