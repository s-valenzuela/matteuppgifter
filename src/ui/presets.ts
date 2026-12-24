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
   * Nationella provet i matematik åk 6 (PRIM-gruppens frisläppta delprov,
   * su.se/enheter/prim-gruppen/nationella-prov/arskurs-6) — vilka ÅR:s prov
   * vi har läst uppgifter i som tränar samma färdighet som bladet. Ett
   * element per år (inte per delprov B–E — se note för vilket/vilka
   * delprov det gäller det året). 23 av 24 delprov 2014–2019 har lästs
   * igenom (2016 Delprov C gick inte att hämta — se national-test-mapping.md
   * i projektminnet), så avsaknad av taggning betyder normalt att
   * färdigheten inte sågs i NP, inte att genomgången missade den.
   */
  nationalTest?: { year: number; note: string }[];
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
    nationalTest: [2014, 2015, 2016, 2017, 2018, 2019].map((year) => ({
      year,
      note: 'Grundläggande huvudräkning och uppställning med de fyra räknesätten förekommer i minst ett delprov varje år.',
    })),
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
    nationalTest: [
      { year: 2014, note: 'Delprov C 2014 hade en tidsberäkning.' },
      { year: 2015, note: 'Delprov C 2015 hade en tidsberäkning.' },
      { year: 2017, note: 'Delprov B 2017 hade en tidsberäkning.' },
    ],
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
    nationalTest: [2014, 2015, 2016, 2017, 2018, 2019].map((year) => ({
      year,
      note: 'Bråkuppgifter utan figur (bråkdel av ett tal, eller bråk till procent) förekommer i minst ett delprov varje år — exakt form (bråkdel av mängd/tid, likvärdighet) varierar mellan åren.',
    })),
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
    nationalTest: [2014, 2015, 2016, 2017, 2018, 2019].map((year) => ({
      year,
      note: 'Bråkuppgifter utan figur (bråkdel av ett tal, eller bråk till procent) förekommer i minst ett delprov varje år — exakt form (bråkdel av mängd/tid, likvärdighet) varierar mellan åren.',
    })),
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
    id: 'geometry-area',
    grades: ['4-6'],
    description: 'Räkna ut arean av rektanglar.',
    sample: ['6 cm × 4 cm', 'Area = ___ cm²'],
    label: 'Area – rektangel',
    nationalTest: [
      {
        year: 2014,
        note: 'Delprov E 2014 hade en areauppgift kopplad till ett mönster/en formel.',
      },
      { year: 2017, note: 'Delprov E 2017 hade en areauppgift kopplad till en formel.' },
      {
        year: 2018,
        note: 'Delprov C 2018 hade en uppgift där arean är given och en sida ska räknas ut; Delprov E 2018 kombinerade area/omkrets med algebra.',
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
      { year: 2015, note: 'Delprov B 2015 hade en uppgift om omkretsen av en kvadrat.' },
      {
        year: 2018,
        note: 'Delprov E 2018 kombinerade area/omkrets med algebra.',
      },
      {
        year: 2019,
        note: 'Delprov E 2019 hade en omkretsuppgift kopplad till ett mönster/en formel.',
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
      { year: 2017, note: 'Delprov B 2017 hade en uppgift om hörn/vinklar i en figur.' },
      { year: 2019, note: 'Delprov B 2019 hade en uppgift om vinkelmätning med gradskiva.' },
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
    nationalTest: [2014, 2015, 2017, 2018, 2019].map((year) => ({
      year,
      note: 'Delprov med talmönster/talföljder förekommer det året (t.ex. Delprov C/D/E).',
    })),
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
    nationalTest: [2014, 2015, 2016, 2017, 2018, 2019].map((year) => ({
      year,
      note: 'Ekvationer ("hitta x") förekommer i minst ett delprov varje år.',
    })),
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
    id: 'equation-all-operations',
    grades: ['4-6'],
    description: 'Ekvationer med alla fyra räknesätten.',
    sample: ['4 · x = 28', 'x ÷ 3 = 6'],
    label: 'Ekvationer – alla räknesätt',
    nationalTest: [2014, 2015, 2016, 2017, 2018, 2019].map((year) => ({
      year,
      note: 'Ekvationer ("hitta x") förekommer i minst ett delprov varje år.',
    })),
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
    nationalTest: [2014, 2015, 2016, 2017, 2018, 2019].map((year) => ({
      year,
      note: 'Flerstegs textuppgifter är vanliga i NP varje år, men bladets exakta upplägg (lös för x) är inte identiskt med provens formulering.',
    })),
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
    nationalTest: [2014, 2015, 2016, 2017, 2018, 2019].map((year) => ({
      year,
      note: 'Enhetsomvandling (längd, vikt, volym eller tid) förekommer i minst ett delprov varje år.',
    })),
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
    nationalTest: [2014, 2015, 2016, 2017, 2018, 2019].map((year) => ({
      year,
      note: 'Enhetsomvandling (längd, vikt, volym eller tid) förekommer i minst ett delprov varje år.',
    })),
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
        year: 2016,
        note: 'Delprov E 2016 hade koordinater, men kombinerat med att tolka en graf/lutning som appen inte stödjer.',
      },
      { year: 2017, note: 'Delprov D 2017 hade en koordinatuppgift.' },
      { year: 2018, note: 'Delprov B 2018 hade en koordinatuppgift.' },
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
        year: 2016,
        note: 'Delprov E 2016 hade koordinater, men kombinerat med att tolka en graf/lutning som appen inte stödjer.',
      },
      { year: 2017, note: 'Delprov D 2017 hade en koordinatuppgift.' },
      { year: 2018, note: 'Delprov B 2018 hade en koordinatuppgift.' },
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
    id: 'decimal-mul-div',
    grades: ['4-6'],
    description: 'Gånger och delat med decimaltal som 0,5 och 0,25.',
    sample: ['8 × 0,25 = ___', '3 ÷ 0,5 = ___'],
    label: 'Decimaltal gånger och delat',
    nationalTest: [2014, 2015, 2016, 2017, 2018, 2019].map((year) => ({
      year,
      note: 'Decimaltal (beräkningar och storleksordning) förekommer i minst ett delprov varje år.',
    })),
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
