import type { EquationGeneratorConfig, EquationProblem, Operation, Range } from '../types';
import { mulberry32, pick, randomInt, type Rng } from './rng';

/** Tak på omdragningsförsök innan generatorn ger upp och accepterar kandidaten den har. */
const MAX_ATTEMPTS = 500;

const ALL_OPERATIONS: readonly Operation[] = ['add', 'sub', 'mul', 'div'];

export function generateEquationProblems(config: EquationGeneratorConfig): EquationProblem[] {
  const enabledOps = ALL_OPERATIONS.filter((op) => config.operations[op]);
  if (enabledOps.length === 0 || config.count <= 0) {
    return [];
  }

  const range = normalizeOperandRange(config.operandRange);
  const rng = mulberry32(config.seed);
  const seen = config.avoidDuplicates ? new Set<string>() : undefined;

  const problems: EquationProblem[] = [];
  for (let i = 0; i < config.count; i++) {
    let problem = createProblem(enabledOps, range, config.allowNegative, rng);

    if (seen) {
      let attempt = 0;
      // Samma "fyll på med upprepningar i stället för att hänga"-princip som
      // core/geometry.ts och core/patterns.ts.
      while (seen.has(equationKey(problem)) && attempt < MAX_ATTEMPTS) {
        problem = createProblem(enabledOps, range, config.allowNegative, rng);
        attempt++;
      }
      seen.add(equationKey(problem));
    }

    problems.push(problem);
  }

  return problems;
}

/**
 * Bygger själva tal-uppgiften (op/a/b/result/unknownSlot), precis som
 * tidigare, och bifogar ALLTID en textuppgiftsformulering (word) — oavsett
 * om bladet faktiskt visar "symbolic" eller "word", se EquationProblem.word.
 * Det kostar bara två extra rng-drag per uppgift och gör att fältet aldrig
 * är odefinierat.
 */
function createProblem(
  enabledOps: readonly Operation[],
  range: Range,
  allowNegative: boolean,
  rng: Rng,
): EquationProblem {
  const op = pick(rng, enabledOps);

  if (op === 'div') {
    // Divisorn får aldrig bli 0. Ingen rest någonsin — en ekvation ska alltid
    // gå att lösa exakt. Det obekanta talet är alltid dividenden (a): att i
    // stället gömma divisorn har samma "inte alltid entydigt lösbart"-problem
    // som chooseMissingSlot undviker för räknesättsbladets "Saknat tal", se
    // core/generate.ts.
    const divisor = randomInt(rng, Math.max(1, range.min), Math.max(1, range.max));
    const quotient = randomInt(rng, range.min, range.max);
    const a = divisor * quotient;
    return withWord({ op, a, b: divisor, result: quotient, unknownSlot: 'a' }, rng);
  }

  if (op === 'mul') {
    let a = randomInt(rng, range.min, range.max);
    let b = randomInt(rng, range.min, range.max);
    // a=0 OCH b=0 samtidigt gör BÅDA platserna olösliga (se guard nedan) —
    // dras om ett begränsat antal gånger, samma "fyll på med upprepningar i
    // stället för att hänga"-princip som resten av filen.
    for (let attempt = 0; attempt < MAX_ATTEMPTS && a === 0 && b === 0; attempt++) {
      a = randomInt(rng, range.min, range.max);
      b = randomInt(rng, range.min, range.max);
    }
    // Ett obekant tal vars motpart är 0 gör "0 × x = 0" olösligt (vilket tal
    // som helst stämmer) — samma guard som chooseMissingSlot i core/generate.ts.
    const candidates: ('a' | 'b')[] = [];
    if (b !== 0) candidates.push('a');
    if (a !== 0) candidates.push('b');
    const unknownSlot = candidates.length > 0 ? pick(rng, candidates) : 'a';
    return withWord({ op, a, b, result: a * b, unknownSlot }, rng);
  }

  let a = randomInt(rng, range.min, range.max);
  let b = randomInt(rng, range.min, range.max);
  if (op === 'sub' && !allowNegative && b > a) {
    [a, b] = [b, a];
  }
  const result = op === 'add' ? a + b : a - b;
  const unknownSlot = pick(rng, ['a', 'b'] as const);
  return withWord({ op, a, b, result, unknownSlot }, rng);
}

/** Det tal eleven ska räkna ut, dvs. värdet på x. */
export function equationAnswer(problem: EquationProblem): number {
  return problem.unknownSlot === 'a' ? problem.a : problem.b;
}

function equationKey(problem: EquationProblem): string {
  return `${problem.op}:${problem.a}:${problem.b}:${problem.unknownSlot}`;
}

/** Talområdet får aldrig sträcka sig under 0 utan allowNegative — men
 * normaliseringen här rätar bara ut ett omvänt intervall, se
 * validateEquationConfig för den faktiska klampningen mot ≥ 1 (division). */
function normalizeOperandRange(range: Range): Range {
  const min = Math.floor(Math.min(range.min, range.max));
  const max = Math.max(min, Math.floor(Math.max(range.min, range.max)));
  return { min, max };
}

/**
 * Grov uppskattning av hur många unika ekvationer de valda inställningarna
 * rymmer, för varningen i validateEquationConfig — samma roll som
 * geometryPoolSize/patternPoolSize.
 */
export function equationPoolSize(config: EquationGeneratorConfig): number {
  const { min, max } = normalizeOperandRange(config.operandRange);
  const size = Math.max(max - min + 1, 1);
  const enabledOps = ALL_OPERATIONS.filter((op) => config.operations[op]);
  // Varje räknesätt: ca size × size kombinationer av a/b, gånger två (vilken
  // operand som är obekant) — en grov men rimlig uppskattning för samtliga
  // fyra räknesätt.
  return Math.max(1, enabledOps.length) * size * size * 2;
}

// ---------------------------------------------------------------------------
// Textuppgifter ("word"-läget) — se EquationProblem.word och
// EquationDirection i types.ts.
// ---------------------------------------------------------------------------

/** Namn som förekommer i textuppgifterna — inga pronomen (han/hon/hen)
 * används någonstans i mallarna nedan (namnet upprepas i stället), så listan
 * kan vara fritt sammansatt utan att behöva hålla reda på genus. */
const WORD_PROBLEM_NAMES: readonly string[] = [
  'Alex',
  'Mira',
  'Leo',
  'Sara',
  'Noah',
  'Elsa',
  'Omar',
  'Lily',
  'Nils',
  'Ayla',
];

/** T.ex. "1 kula" / "5 kulor" — den vanliga svenska böjningsregeln (singular
 * vid exakt 1, annars plural). En del substantiv (t.ex. "barn", "russin",
 * "paket") har samma form i singular och plural — fungerar ändå, sätt bara
 * samma ord på båda. */
function countNoun(n: number, singular: string, plural: string): string {
  return `${n} ${n === 1 ? singular : plural}`;
}

interface WordTemplate {
  /** Bygger själva frågan (utan svaret), med `name` och de KÄNDA talen
   * insatta — funktionen vet själv vilken av a/b/result som är den obekanta
   * (och alltså aldrig nämns som ett tal), se nyckeln i WORD_TEMPLATES. */
  build: (name: string, a: number, b: number, result: number) => string;
  /** Enhetens böjning, för att kunna bygga en korrekt böjd "Svar: ..."-rad
   * till facit utan att behöva gissa vilket ord frågan råkade använda. */
  unit: { singular: string; plural: string };
}

/**
 * En uppsättning färdiga, handskrivna textuppgiftsmallar — INTE en generell
 * grammatikmotor. Nyckeln är "op:unknownSlot" (t.ex. "add:a" = "x + b =
 * result", a är den obekanta). Division har bara "div:a" eftersom
 * generatorn (se createProblem/generateEquationProblems ovan) alltid gömmer
 * dividenden för division. Minst två mallar per nyckel ger lite variation;
 * fler kan läggas till här utan att röra resten av filen.
 */
const WORD_TEMPLATES: Record<string, readonly WordTemplate[]> = {
  'add:a': [
    {
      unit: { singular: 'kula', plural: 'kulor' },
      build: (name, _a, b, result) =>
        `${name} hade några kulor. ${name} fick ${countNoun(b, 'kula', 'kulor')} till och hade sedan ${countNoun(result, 'kula', 'kulor')}. Hur många kulor hade ${name} från början?`,
    },
    {
      unit: { singular: 'äpple', plural: 'äpplen' },
      build: (_name, _a, b, result) =>
        `I en korg låg det några äpplen. Någon lade dit ${countNoun(b, 'äpple', 'äpplen')} till, och sedan låg det ${countNoun(result, 'äpple', 'äpplen')} i korgen. Hur många äpplen låg det i korgen från början?`,
    },
  ],
  'add:b': [
    {
      unit: { singular: 'kula', plural: 'kulor' },
      build: (name, a, _b, result) =>
        `${name} hade ${countNoun(a, 'kula', 'kulor')}. ${name} fick några till och hade sedan ${countNoun(result, 'kula', 'kulor')}. Hur många kulor fick ${name}?`,
    },
    {
      unit: { singular: 'äpple', plural: 'äpplen' },
      build: (_name, a, _b, result) =>
        `I en korg låg det ${countNoun(a, 'äpple', 'äpplen')}. Någon lade dit några till, och sedan låg det ${countNoun(result, 'äpple', 'äpplen')} i korgen. Hur många äpplen lades dit?`,
    },
  ],
  'sub:a': [
    {
      unit: { singular: 'klistermärke', plural: 'klistermärken' },
      build: (name, _a, b, result) =>
        `${name} hade några klistermärken. ${name} gav bort ${countNoun(b, 'klistermärke', 'klistermärken')} och hade ${countNoun(result, 'klistermärke', 'klistermärken')} kvar. Hur många klistermärken hade ${name} från början?`,
    },
    {
      unit: { singular: 'fågel', plural: 'fåglar' },
      build: (_name, _a, b, result) =>
        `Det satt några fåglar på en gren. ${countNoun(b, 'fågel', 'fåglar')} flög sin väg, och då fanns det ${countNoun(result, 'fågel', 'fåglar')} kvar. Hur många fåglar satt på grenen från början?`,
    },
  ],
  'sub:b': [
    {
      unit: { singular: 'klistermärke', plural: 'klistermärken' },
      build: (name, a, _b, result) =>
        `${name} hade ${countNoun(a, 'klistermärke', 'klistermärken')}. ${name} gav bort några och hade ${countNoun(result, 'klistermärke', 'klistermärken')} kvar. Hur många klistermärken gav ${name} bort?`,
    },
    {
      unit: { singular: 'fågel', plural: 'fåglar' },
      build: (_name, a, _b, result) =>
        `Det satt ${countNoun(a, 'fågel', 'fåglar')} på en gren. Några flög sin väg, och då fanns det ${countNoun(result, 'fågel', 'fåglar')} kvar. Hur många fåglar flög sin väg?`,
    },
  ],
  'mul:a': [
    {
      unit: { singular: 'påse', plural: 'påsar' },
      build: (_name, _a, b, result) =>
        `Det finns några påsar med ${countNoun(b, 'bulle', 'bullar')} i varje påse. Totalt finns det ${countNoun(result, 'bulle', 'bullar')}. Hur många påsar är det?`,
    },
    {
      unit: { singular: 'paket', plural: 'paket' },
      build: (name, _a, b, result) =>
        `${name} köpte några paket med ${countNoun(b, 'penna', 'pennor')} i varje paket. Totalt fick ${name} ${countNoun(result, 'penna', 'pennor')}. Hur många paket köpte ${name}?`,
    },
  ],
  'mul:b': [
    {
      unit: { singular: 'bulle', plural: 'bullar' },
      build: (_name, a, _b, result) =>
        `Det finns ${countNoun(a, 'påse', 'påsar')} med lika många bullar i varje påse. Totalt finns det ${countNoun(result, 'bulle', 'bullar')}. Hur många bullar är det i varje påse?`,
    },
    {
      unit: { singular: 'penna', plural: 'pennor' },
      build: (name, a, _b, result) =>
        `${name} köpte ${countNoun(a, 'paket', 'paket')} med lika många pennor i varje paket. Totalt fick ${name} ${countNoun(result, 'penna', 'pennor')}. Hur många pennor var det i varje paket?`,
    },
  ],
  'div:a': [
    {
      unit: { singular: 'bulle', plural: 'bullar' },
      build: (_name, _a, b, result) =>
        `Ett antal bullar delades lika mellan ${countNoun(b, 'barn', 'barn')}. Varje barn fick ${countNoun(result, 'bulle', 'bullar')}. Hur många bullar fanns det totalt?`,
    },
    {
      unit: { singular: 'russin', plural: 'russin' },
      build: (name, _a, b, result) =>
        `${name} delade sina russin lika i ${countNoun(b, 'påse', 'påsar')}. Varje påse fick ${countNoun(result, 'russin', 'russin')}. Hur många russin hade ${name} totalt?`,
    },
  ],
};

/** Bifogar en slumpad (men deterministisk, via rng) textuppgiftsformulering
 * till en redan beräknad tal-uppgift, se createProblem ovan. */
function withWord(base: Omit<EquationProblem, 'word'>, rng: Rng): EquationProblem {
  const templates = WORD_TEMPLATES[`${base.op}:${base.unknownSlot}`];
  const name = pick(rng, WORD_PROBLEM_NAMES);
  const template = pick(rng, templates);
  const question = template.build(name, base.a, base.b, base.result);
  const answerValue = base.unknownSlot === 'a' ? base.a : base.b;
  const answerLine = `Svar: ${countNoun(answerValue, template.unit.singular, template.unit.plural)}`;
  return { ...base, word: { question, answerLine } };
}
