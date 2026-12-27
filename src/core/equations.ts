import { FRACTION_DENOMINATORS } from './fractions';
import type {
  EquationDirection,
  EquationGeneratorConfig,
  EquationProblem,
  EquationWordDifficulty,
  Operation,
  Range,
} from '../types';
import { mulberry32, orderedSelection, pick, pickChoice, randomInt, type Rng } from './rng';

/** En uppgift innan den fått sin visningsform (symboler eller text). */
type BaseProblem = Omit<EquationProblem, 'direction'>;

export const EQUATION_DIRECTIONS: readonly EquationDirection[] = ['symbolic', 'word'];

/** Tak på omdragningsförsök innan generatorn ger upp och accepterar kandidaten den har. */
const MAX_ATTEMPTS = 500;

const ALL_OPERATIONS: readonly Operation[] = ['add', 'sub', 'mul', 'div'];

export function generateEquationProblems(config: EquationGeneratorConfig): EquationProblem[] {
  const enabledOps = ALL_OPERATIONS.filter((op) => config.operations[op]);
  // 'medium'/'hard' struntar helt i operations/operandRange/allowNegative
  // (se createProblem) — bara 'easy' kräver minst ett ikryssat räknesätt.
  if ((config.wordDifficulty === 'easy' && enabledOps.length === 0) || config.count <= 0) {
    return [];
  }

  const range = normalizeOperandRange(config.operandRange);
  const rng = mulberry32(config.seed);
  const seen = config.avoidDuplicates ? new Set<string>() : undefined;

  // Svårare textuppgifter finns bara som text (se validateEquationConfig).
  // Med ett enda valt visningssätt dras inget extra slumptal, så gamla länkar
  // ger exakt samma blad som förut.
  const directions: readonly EquationDirection[] =
    config.wordDifficulty === 'easy'
      ? orderedSelection(config.directions, EQUATION_DIRECTIONS)
      : ['word'];

  const problems: EquationProblem[] = [];
  for (let i = 0; i < config.count; i++) {
    let problem = createProblem(
      enabledOps,
      range,
      config.allowNegative,
      config.wordDifficulty,
      config.divisionRemainder,
      rng,
    );

    if (seen) {
      let attempt = 0;
      // Samma "fyll på med upprepningar i stället för att hänga"-princip som
      // core/geometry.ts och core/patterns.ts.
      while (seen.has(equationKey(problem)) && attempt < MAX_ATTEMPTS) {
        problem = createProblem(
          enabledOps,
          range,
          config.allowNegative,
          config.wordDifficulty,
          config.divisionRemainder,
          rng,
        );
        attempt++;
      }
      seen.add(equationKey(problem));
    }

    // En rest går inte att skriva som "x ÷ b = resultat" — tvinga fram
    // textuppgift för just den uppgiften oavsett valda directions, se
    // EquationGeneratorConfig.divisionRemainder.
    const direction =
      problem.remainder !== undefined && problem.remainder > 0
        ? 'word'
        : pickChoice(rng, directions);
    problems.push({ ...problem, direction });
  }

  return problems;
}

/**
 * Bygger själva uppgiften. För wordDifficulty 'medium'/'hard' (se
 * EquationWordDifficulty i types.ts) har textuppgiften en HELT ANNAN
 * matematisk struktur än en enkel "op(a,b)=result"-ekvation (två steg,
 * respektive en summa delad mellan tre personer) — då genereras uppgiftens
 * tal oberoende av enabledOps/range/allowNegative (se
 * createMediumWordProblem/createHardWordProblem), och op/a/b/result/
 * unknownSlot sätts bara till representativa tal för dubblettkontrollen
 * (equationKey) — de visas aldrig symboliskt, se validateEquationConfig som
 * tvingar direction till 'word' när wordDifficulty inte är 'easy'.
 */
function createProblem(
  enabledOps: readonly Operation[],
  range: Range,
  allowNegative: boolean,
  wordDifficulty: EquationWordDifficulty,
  divisionRemainder: boolean,
  rng: Rng,
): BaseProblem {
  if (wordDifficulty === 'medium') {
    return createMediumWordProblem(rng);
  }
  if (wordDifficulty === 'hard') {
    return createHardWordProblem(rng);
  }

  const op = pick(rng, enabledOps);

  if (op === 'div') {
    // Divisorn får aldrig bli 0. Ingen rest någonsin — en ekvation ska alltid
    // gå att lösa exakt. Det obekanta talet är alltid dividenden (a): att i
    // stället gömma divisorn har samma "inte alltid entydigt lösbart"-problem
    // som chooseMissingSlot undviker för räknesättsbladets "Saknat tal", se
    // core/generate.ts.
    const divisor = randomInt(rng, Math.max(1, range.min), Math.max(1, range.max));
    const quotient = randomInt(rng, range.min, range.max);
    if (divisionRemainder) {
      // Samma idé som generateDivision i core/generate.ts: en rest 0 <= r <
      // divisor, som alltså ibland blir 0 (vanlig jämn division). Bara r > 0
      // byggs som en textuppgift med rest, se withRemainderWord.
      const remainder = randomInt(rng, 0, divisor - 1);
      const dividend = divisor * quotient + remainder;
      if (remainder > 0) {
        return withRemainderWord(
          { op, a: dividend, b: divisor, result: quotient, unknownSlot: 'a' },
          remainder,
          rng,
        );
      }
      return withWord({ op, a: dividend, b: divisor, result: quotient, unknownSlot: 'a' }, rng);
    }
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

function equationKey(problem: BaseProblem): string {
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
 * geometryPoolSize/patternPoolSize. Gäller bara wordDifficulty 'easy' —
 * 'medium'/'hard' genererar sina egna tal oberoende av operandRange/
 * operations, se createProblem.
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
// EquationDirection/EquationWordDifficulty i types.ts.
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

/** Plockar `count` INBÖRDES OLIKA element ur `values` (utan återläggning) —
 * till skillnad från rng.ts:s pick, som kan ge samma element flera gånger.
 * Används för att ge tre olika namn åt den svåra nivåns tre personer. */
function pickDistinct<T>(rng: Rng, values: readonly T[], count: number): T[] {
  const pool = [...values];
  const result: T[] = [];
  for (let i = 0; i < count && pool.length > 0; i++) {
    const index = randomInt(rng, 0, pool.length - 1);
    result.push(pool[index]);
    pool.splice(index, 1);
  }
  return result;
}

function gcd(a: number, b: number): number {
  return b === 0 ? a : gcd(b, a % b);
}

/** Förkortar ett bråk till lägsta termer, t.ex. 70/210 → 1/3. */
function reduceFraction(
  numerator: number,
  denominator: number,
): { numerator: number; denominator: number } {
  const divisor = gcd(numerator, denominator);
  return { numerator: numerator / divisor, denominator: denominator / divisor };
}

interface WordTemplate {
  /** Bygger själva frågan (utan svaret), med `name` och de KÄNDA talen
   * insatta — funktionen vet själv vilken av a/b/result som är den obekanta
   * (och alltså aldrig nämns som ett tal), se nyckeln i WORD_TEMPLATES. */
  build: (name: string, a: number, b: number, result: number) => string;
  /** Enhetens böjning, för att kunna bygga en korrekt böjd "Svar: ..."-rad
   * till facit utan att behöva gissa vilket ord frågan råkade använda. */
  unit: { singular: string; plural: string };
  /** Valfri spärr mot orimliga tal (t.ex. ett barn som är äldre än sin
   * förälder) — får de FAKTISKA a/b/result (inte bara de som visas i
   * frågan), se withWord. Mallar utan isValid accepterar alla tal, precis
   * som innan detta fält fanns. */
  isValid?: (a: number, b: number, result: number) => boolean;
}

/** Barnets ålder ska ligga inom ett rimligt barn/tonårsspann, och föräldern
 * ska vara tillräckligt mycket äldre — annars kan generatorn (som bara ser
 * generiska tal, inte "ålder") råka göra barnet äldre än föräldern. Används
 * av åldersmallarna i add:a/add:b nedan, där `child` alltid är den av a/b
 * som mallen kallar barnet (se respektive mall för vilken det är). */
const CHILD_AGE_RANGE: Range = { min: 1, max: 20 };
const MIN_PARENT_CHILD_AGE_GAP = 20;

function isPlausibleChildParentAge(child: number, parent: number): boolean {
  return (
    child >= CHILD_AGE_RANGE.min &&
    child <= CHILD_AGE_RANGE.max &&
    parent - child >= MIN_PARENT_CHILD_AGE_GAP
  );
}

/**
 * En uppsättning färdiga, handskrivna textuppgiftsmallar för den ENKLA
 * nivån ('easy') — INTE en generell grammatikmotor. Nyckeln är
 * "op:unknownSlot" (t.ex. "add:a" = "x + b = result", a är den obekanta).
 * Division har bara "div:a" eftersom generatorn (se createProblem ovan)
 * alltid gömmer dividenden för division. Minst två mallar per nyckel ger
 * lite variation; fler kan läggas till här utan att röra resten av filen.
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
    {
      // Åldersvariant inspirerad av Np3 2023 Delprov C, uppgift 3 ("Edit och
      // hennes mamma är sammanlagt 46 år. Edit är 9 år.") — samma add:a-form
      // (summan och en av personerna kända), bara med ålderstema i stället
      // för föremål. isValid håller barnet (a) i en rimlig barnålder och
      // föräldern (b) tillräckligt mycket äldre, se AGE_WORD_PROBLEM.
      unit: { singular: 'år', plural: 'år' },
      isValid: (a, b) => isPlausibleChildParentAge(a, b),
      build: (name, _a, b, result) =>
        `${name}s pappa är ${countNoun(b, 'år', 'år')}. Tillsammans är ${name} och pappan ${countNoun(result, 'år', 'år')}. Hur gammal är ${name}?`,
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
    {
      // Åldersvariant, se add:a ovan — samma scenario fast med mamman som
      // den obekanta i stället för barnet.
      unit: { singular: 'år', plural: 'år' },
      isValid: (a, b) => isPlausibleChildParentAge(a, b),
      build: (name, a, _b, result) =>
        `${name} är ${countNoun(a, 'år', 'år')}. Tillsammans med sin mamma är de ${countNoun(result, 'år', 'år')}. Hur gammal är mamman?`,
    },
    {
      // Jämförelsevariant inspirerad av Np3 2023 Delprov C, uppgift 2 ("13
      // vita bollar och 29 röda bollar. Hur många färre vita bollar finns
      // det?"). Matematiskt samma add:b-form (en känd mängd + en känd
      // slutsumma, hitta det som saknas) — här är "slutsumman" den större
      // gruppen och den saknade delen är skillnaden mellan grupperna.
      unit: { singular: 'boll', plural: 'bollar' },
      build: (_name, a, _b, result) =>
        `Det finns ${countNoun(a, 'vit boll', 'vita bollar')} och ${countNoun(result, 'röd boll', 'röda bollar')}. Hur många fler röda bollar än vita bollar är det?`,
    },
    {
      unit: { singular: 'penna', plural: 'pennor' },
      build: (_name, a, _b, result) =>
        `Det finns ${countNoun(a, 'suddgummi', 'suddgummi')} och ${countNoun(result, 'penna', 'pennor')} i pennfodralet. Hur många fler pennor än suddgummi är det?`,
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
 * till en redan beräknad tal-uppgift, se createProblem ovan. Endast för
 * wordDifficulty 'easy' — 'medium'/'hard' har sina egna byggare nedan. */
function withWord(base: Omit<BaseProblem, 'word'>, rng: Rng): BaseProblem {
  const templates = WORD_TEMPLATES[`${base.op}:${base.unknownSlot}`];
  const name = pick(rng, WORD_PROBLEM_NAMES);
  // Mallar med isValid (t.ex. åldersmallarna) ska bara användas när talen
  // faktiskt är rimliga för dem — annars faller vi tillbaka på mallarna utan
  // spärr (t.ex. kulor/äpplen), som alltid finns kvar i poolen.
  const eligible = templates.filter((t) => !t.isValid || t.isValid(base.a, base.b, base.result));
  const pool = eligible.length > 0 ? eligible : templates.filter((t) => !t.isValid);
  const template = pick(rng, pool);
  const question = template.build(name, base.a, base.b, base.result);
  const answerValue = base.unknownSlot === 'a' ? base.a : base.b;
  const answerLine = `Svar: ${countNoun(answerValue, template.unit.singular, template.unit.plural)}`;
  return { ...base, word: { question, answerLine } };
}

/** En textuppgiftsmall för division med rest — till skillnad från
 * WordTemplate ovan visas här BÅDA kända tal (dividend och divisor) i
 * frågan, och svaret är själva divisionsresultatet (kvot OCH rest) i
 * stället för en gömd operand, se withRemainderWord. */
interface RemainderWordTemplate {
  build: (name: string, dividend: number, divisor: number) => string;
  answerLine: (quotient: number, remainder: number) => string;
}

/** Konkreta scenarier för "dela jämnt, vad blir över?" — motsvarar NP åk
 * 3:s "division med rest i en textuppgift" (se national-test-mapping-3.md
 * i projektminnet). Ett litet urval räcker för variation, samma princip
 * som MEDIUM_UNITS. */
const DIVISION_REMAINDER_TEMPLATES: readonly RemainderWordTemplate[] = [
  {
    build: (name, dividend, divisor) =>
      `${name} har ${countNoun(dividend, 'godis', 'godisar')} och delar dem jämnt i påsar med ${countNoun(divisor, 'godis', 'godisar')} i varje. Hur många hela påsar blir det, och hur många godisar blir över?`,
    answerLine: (quotient, remainder) =>
      `Svar: ${countNoun(quotient, 'påse', 'påsar')}, ${countNoun(remainder, 'godis', 'godisar')} blir över`,
  },
  {
    build: (name, dividend, divisor) =>
      `${name} ska dela in ${countNoun(dividend, 'elev', 'elever')} i lag med ${countNoun(divisor, 'elev', 'elever')} i varje lag. Hur många hela lag blir det, och hur många elever blir över?`,
    answerLine: (quotient, remainder) =>
      `Svar: ${countNoun(quotient, 'lag', 'lag')}, ${countNoun(remainder, 'elev', 'elever')} blir över`,
  },
  {
    build: (_name, dividend, divisor) =>
      `Det finns ${countNoun(dividend, 'bulle', 'bullar')} som ska läggas i påsar med ${countNoun(divisor, 'bulle', 'bullar')} i varje påse. Hur många hela påsar blir det, och hur många bullar blir över?`,
    answerLine: (quotient, remainder) =>
      `Svar: ${countNoun(quotient, 'påse', 'påsar')}, ${countNoun(remainder, 'bulle', 'bullar')} blir över`,
  },
];

/** Motsvarigheten till withWord, men för division som inte går jämnt upp —
 * se EquationGeneratorConfig.divisionRemainder. Dividend (a) och divisor
 * (b) är BÅDA kända och nämns i frågan; svaret är kvoten OCH resten, inte
 * en gömd operand (unknownSlot/result används bara för dubblettkontrollen,
 * se equationKey). */
function withRemainderWord(
  base: Omit<BaseProblem, 'word' | 'remainder'>,
  remainder: number,
  rng: Rng,
): BaseProblem {
  const name = pick(rng, WORD_PROBLEM_NAMES);
  const template = pick(rng, DIVISION_REMAINDER_TEMPLATES);
  const question = template.build(name, base.a, base.b);
  const answerLine = template.answerLine(base.result, remainder);
  return { ...base, remainder, word: { question, answerLine } };
}

/**
 * Enheter som används i den medelsvåra nivåns tvåstegsuppgifter (se
 * createMediumWordProblem) — ett litet urval räcker för variation, till
 * skillnad från 'easy'-nivåns per-mall-enhet.
 */
const MEDIUM_UNITS: readonly { singular: string; plural: string }[] = [
  { singular: 'krona', plural: 'kronor' },
  { singular: 'poäng', plural: 'poäng' },
  { singular: 'klistermärke', plural: 'klistermärken' },
  { singular: 'russin', plural: 'russin' },
];

type StepOp = 'add' | 'sub';

/** "fick 6 kronor till" / "gav bort 6 kronor" — frasen för ETT av de två
 * stegen i en tvåstegsuppgift, se createMediumWordProblem. */
function stepPhrase(
  op: StepOp,
  amount: number,
  unit: { singular: string; plural: string },
): string {
  return op === 'add'
    ? `fick ${countNoun(amount, unit.singular, unit.plural)} till`
    : `gav bort ${countNoun(amount, unit.singular, unit.plural)}`;
}

/**
 * Medelsvår textuppgift ('medium') — EN startmängd som INTE nämns, följd av
 * TVÅ på varandra följande kända förändringar (vardera + eller -), och det
 * KÄNDA sluttalet. Eleven måste räkna baklänges i två steg för att hitta
 * starttalet — till skillnad från 'easy', som bara döljer en av två kända
 * operander i en enda operation.
 *
 * Byggs FRAMÅT (start → delta1 → delta2 → slutresultat), aldrig baklänges,
 * så att mellanresultat och sluttal garanterat blir icke-negativa utan någon
 * omdragningslogik: ett '-'-steg drar som mest bort det belopp som redan
 * finns vid det steget.
 */
function createMediumWordProblem(rng: Rng): BaseProblem {
  const name = pick(rng, WORD_PROBLEM_NAMES);
  const unit = pick(rng, MEDIUM_UNITS);
  const start = randomInt(rng, 20, 150);

  const op1 = pick(rng, ['add', 'sub'] as const);
  const d1 = op1 === 'add' ? randomInt(rng, 5, 60) : randomInt(rng, 1, start);
  const afterStep1 = op1 === 'add' ? start + d1 : start - d1;

  const op2 = pick(rng, ['add', 'sub'] as const);
  const d2 = op2 === 'add' ? randomInt(rng, 5, 60) : randomInt(rng, 1, afterStep1);
  const final = op2 === 'add' ? afterStep1 + d2 : afterStep1 - d2;

  const question =
    `${name} hade ett antal ${unit.plural}. Sedan ${stepPhrase(op1, d1, unit)}, och därefter ${stepPhrase(op2, d2, unit)}. ` +
    `Till slut hade ${name} ${countNoun(final, unit.singular, unit.plural)}. ` +
    `Hur många ${unit.plural} hade ${name} från början?`;
  const answerLine = `Svar: ${countNoun(start, unit.singular, unit.plural)}`;

  return {
    op: op2,
    a: afterStep1,
    b: d2,
    result: final,
    unknownSlot: 'a',
    word: { question, answerLine },
  };
}

/**
 * Tak på omdragningsförsök för den svåra nivåns scenarier — se
 * generateFractionPlusFixedScenario/generateTwoFractionsScenario/
 * generateCascadingFractionsScenario. Ett giltigt scenario hittas praktiskt
 * taget alltid på första eller andra försöket givet intervallen där, men en
 * fast reservlösning (konkreta, kända giltiga tal) används om det mot
 * förmodan ändå inte lyckas.
 */
const HARD_SCENARIO_ATTEMPTS = 50;

/** minsta gemensamma multipel — används för att välja en totalsumma som
 * garanterat går jämnt upp i BÅDA de inblandade bråkens nämnare. */
function lcm(a: number, b: number): number {
  return (a / gcd(a, b)) * b;
}

type HardScenarioKind =
  | 'fractionPlusFixed'
  | 'twoFractions'
  | 'cascadingFractions'
  | 'ratioAndDifference'
  | 'iceCreamScoops';

/**
 * De fem sätt en svår textuppgift kan byggas upp på (väljs slumpmässigt, se
 * createHardWordProblem). De tre första delar en summa pengar mellan TRE
 * namngivna personer och ber om den tredjes belopp, men skiljer sig i vilka
 * ledtrådar eleven får; de två sista har en helt annan struktur:
 *
 * 'fractionPlusFixed' — en bråkdel av totalen + ett FAST kronbelopp (den
 * ursprungliga varianten, närmast ett "verkligt" scenario med t.ex. en
 * känd utgift).
 *
 * 'twoFractions' — ENDAST två bråkdelar av SAMMA totalsumma (ingen fast
 * summa alls) — den variant årskurs 5–6 övar mest på: upprepad "hur
 * mycket är bråkdel X av talet Y".
 *
 * 'cascadingFractions' — en bråkdel av totalen, därefter en ANNAN bråkdel
 * av det som blir KVAR (inte av totalen) — samma "bråkdel av bråkdel"-steg
 * som återkommer i många läromedel för mellanstadiet, och en tydlig nivå
 * svårare än 'twoFractions' eftersom den andra bråkdelen inte räknas på
 * hela summan.
 *
 * 'ratioAndDifference' — INGA bråk alls: en person (den obekanta, x) jämförs
 * med en som har ett helt ANTAL gånger så mycket (k · x) och en som har ett
 * FAST antal MER eller MINDRE (x + d). Alla tre känns igen i en enda
 * ekvation x + k·x + (x + d) = totalen. Inspirerad av Np6 2019 Delprov D,
 * uppgift 33 ("Robin har 3 gånger så många [kort] som Elsa. Samira har 3
 * färre än Elsa. De har 137 kort tillsammans.").
 *
 * 'iceCreamScoops' — inget bråk alls: ett GRUNDPRIS plus ett pris PER
 * STYCK (glasstrut + kulor), två personer köper var sin, totalsumman och
 * den enas antal kulor är kända, och eleven räknar ut den andras antal —
 * mönstret från Äp6 2017 delprov D uppgift 29, se
 * generateIceCreamScenario.
 */
const HARD_SCENARIO_KINDS: readonly HardScenarioKind[] = [
  'fractionPlusFixed',
  'twoFractions',
  'cascadingFractions',
  'ratioAndDifference',
  'iceCreamScoops',
];

interface FractionPlusFixedScenario {
  total: number;
  fractionNumerator: number;
  fractionDenominator: number;
  fractionPersonAmount: number;
  fixedPersonAmount: number;
  unknownPersonAmount: number;
}

/**
 * Räknar fram en summa (i kr) som delas mellan tre personer: en person får
 * en bråkdel av totalen, en person får ett fast belopp, och den tredje
 * personens belopp (den obekanta) är resten. Allt byggs så att svaret
 * GARANTERAT blir ett positivt heltal: totalen väljs som en multipel av
 * bråkets nämnare (så att bråkdelen blir ett jämnt kronbelopp), och det
 * fasta beloppet begränsas till vad som finns kvar efter bråkdelen.
 */
function generateFractionPlusFixedScenario(rng: Rng): FractionPlusFixedScenario {
  for (let attempt = 0; attempt < HARD_SCENARIO_ATTEMPTS; attempt++) {
    const denominator = pick(rng, FRACTION_DENOMINATORS);
    const numerator = randomInt(rng, 1, denominator - 1);
    const { numerator: fractionNumerator, denominator: fractionDenominator } = reduceFraction(
      numerator,
      denominator,
    );

    const multiplier = randomInt(rng, 10, 50);
    const total = fractionDenominator * multiplier;
    const fractionPersonAmount = (total * fractionNumerator) / fractionDenominator;
    const remainingAfterFraction = total - fractionPersonAmount;
    if (remainingAfterFraction < 10) continue;

    const maxFixedSteps = Math.floor((remainingAfterFraction - 5) / 5);
    if (maxFixedSteps < 1) continue;
    const fixedPersonAmount = 5 * randomInt(rng, 1, maxFixedSteps);
    const unknownPersonAmount = total - fractionPersonAmount - fixedPersonAmount;
    if (unknownPersonAmount <= 0) continue;

    return {
      total,
      fractionNumerator,
      fractionDenominator,
      fractionPersonAmount,
      fixedPersonAmount,
      unknownPersonAmount,
    };
  }

  // Reservlösning om intervallen ovan mot förmodan inte skulle räcka till —
  // samma "ge upp och acceptera"-princip som MAX_ATTEMPTS, fast med ett känt
  // giltigt scenario (talen i exempeluppgiften) i stället för en halvfärdig
  // kandidat.
  return {
    total: 210,
    fractionNumerator: 1,
    fractionDenominator: 6,
    fractionPersonAmount: 35,
    fixedPersonAmount: 105,
    unknownPersonAmount: 70,
  };
}

/**
 * "Mia, Emma och Lisa har 210 kronor tillsammans. Mia har 1/6, Emma har
 * 105 kronor. Hur mycket har Lisa?" — se generateFractionPlusFixedScenario
 * för talen.
 */
function buildFractionPlusFixedHardWord(rng: Rng): BaseProblem {
  const scenario = generateFractionPlusFixedScenario(rng);
  const [nameA, nameB, nameC] = pickDistinct(rng, WORD_PROBLEM_NAMES, 3);

  const question =
    `${nameA}, ${nameB} och ${nameC} har ${countNoun(scenario.total, 'krona', 'kronor')} tillsammans. ` +
    `${nameA} har ${scenario.fractionNumerator}/${scenario.fractionDenominator} av pengarna, och ${nameB} har ` +
    `${countNoun(scenario.fixedPersonAmount, 'krona', 'kronor')}. Hur mycket har ${nameC}? ` +
    `Svara både i kronor och i bråkform (hur stor del av de ${scenario.total} kronorna ${nameC} har).`;

  const answerFraction = reduceFraction(scenario.unknownPersonAmount, scenario.total);
  const answerLine =
    `Svar: ${countNoun(scenario.unknownPersonAmount, 'krona', 'kronor')} ` +
    `(${answerFraction.numerator}/${answerFraction.denominator} av pengarna)`;

  return {
    op: 'sub',
    a: scenario.total,
    b: scenario.fractionPersonAmount + scenario.fixedPersonAmount,
    result: scenario.unknownPersonAmount,
    unknownSlot: 'a',
    word: { question, answerLine },
  };
}

interface Fraction {
  numerator: number;
  denominator: number;
}

interface TwoFractionsScenario {
  total: number;
  fractionA: Fraction;
  fractionB: Fraction;
  amountA: number;
  amountB: number;
  amountC: number;
}

/**
 * Räknar fram en summa som delas mellan tre personer där TVÅ av dem har en
 * egen, oberoende bråkdel av SAMMA totalsumma (ingen fast summa alls) — den
 * tredjes belopp (den obekanta) är det som blir kvar. Totalen väljs som en
 * multipel av minsta gemensamma nämnaren för de två bråken, så att BÅDA
 * bråkdelarna blir jämna kronbelopp.
 */
function generateTwoFractionsScenario(rng: Rng): TwoFractionsScenario {
  for (let attempt = 0; attempt < HARD_SCENARIO_ATTEMPTS; attempt++) {
    const denominatorA = pick(rng, FRACTION_DENOMINATORS);
    const denominatorB = pick(rng, FRACTION_DENOMINATORS);
    const fractionA = reduceFraction(randomInt(rng, 1, denominatorA - 1), denominatorA);
    const fractionB = reduceFraction(randomInt(rng, 1, denominatorB - 1), denominatorB);

    const commonDenominator = lcm(fractionA.denominator, fractionB.denominator);
    const sumNumerator =
      fractionA.numerator * (commonDenominator / fractionA.denominator) +
      fractionB.numerator * (commonDenominator / fractionB.denominator);
    // Summan av de två bråken måste vara mindre än 1 — annars blir den
    // tredje personens andel 0 eller negativ.
    if (sumNumerator >= commonDenominator) continue;

    const multiplier = randomInt(rng, 2, Math.max(2, Math.floor(600 / commonDenominator)));
    const total = commonDenominator * multiplier;
    const amountA = (total * fractionA.numerator) / fractionA.denominator;
    const amountB = (total * fractionB.numerator) / fractionB.denominator;
    const amountC = total - amountA - amountB;
    if (amountA <= 0 || amountB <= 0 || amountC <= 0) continue;

    return { total, fractionA, fractionB, amountA, amountB, amountC };
  }

  return {
    total: 240,
    fractionA: { numerator: 1, denominator: 4 },
    fractionB: { numerator: 1, denominator: 3 },
    amountA: 60,
    amountB: 80,
    amountC: 100,
  };
}

const TWO_FRACTIONS_TEMPLATES: readonly ((
  names: readonly [string, string, string],
  total: number,
  fractionA: Fraction,
  fractionB: Fraction,
) => string)[] = [
  ([nameA, nameB, nameC], total, fractionA, fractionB) =>
    `${nameA}, ${nameB} och ${nameC} delar ${countNoun(total, 'krona', 'kronor')} mellan sig. ${nameA} får ` +
    `${fractionA.numerator}/${fractionA.denominator} av pengarna och ${nameB} får ` +
    `${fractionB.numerator}/${fractionB.denominator} av pengarna. Hur mycket får ${nameC}? ` +
    `Svara både i kronor och i bråkform (hur stor del av de ${total} kronorna ${nameC} har).`,
  ([nameA, nameB, nameC], total, fractionA, fractionB) =>
    `${nameA}, ${nameB} och ${nameC} ska dela på ${countNoun(total, 'krona', 'kronor')}. ${nameA} ska ha ` +
    `${fractionA.numerator}/${fractionA.denominator} av summan och ${nameB} ska ha ` +
    `${fractionB.numerator}/${fractionB.denominator} av summan. Hur mycket blir kvar till ${nameC}? ` +
    `Svara både i kronor och i bråkform (hur stor del av de ${total} kronorna ${nameC} har).`,
];

/**
 * "Alex, Bea och Cara delar 240 kronor mellan sig. Alex får 1/4 av
 * pengarna och Bea får 1/3 av pengarna. Hur mycket får Cara?" — den enda
 * ledtråden är två bråkdelar av totalen, ingen fast summa, se
 * generateTwoFractionsScenario.
 */
function buildTwoFractionsHardWord(rng: Rng): BaseProblem {
  const scenario = generateTwoFractionsScenario(rng);
  const names = pickDistinct(rng, WORD_PROBLEM_NAMES, 3) as [string, string, string];
  const template = pick(rng, TWO_FRACTIONS_TEMPLATES);
  const question = template(names, scenario.total, scenario.fractionA, scenario.fractionB);

  const answerFraction = reduceFraction(scenario.amountC, scenario.total);
  const answerLine =
    `Svar: ${countNoun(scenario.amountC, 'krona', 'kronor')} ` +
    `(${answerFraction.numerator}/${answerFraction.denominator} av pengarna)`;

  return {
    op: 'sub',
    a: scenario.total,
    b: scenario.amountA + scenario.amountB,
    result: scenario.amountC,
    unknownSlot: 'a',
    word: { question, answerLine },
  };
}

interface CascadingFractionsScenario {
  total: number;
  fractionA: Fraction;
  fractionB: Fraction;
  amountA: number;
  remainderAfterA: number;
  amountB: number;
  amountC: number;
}

/**
 * Räknar fram en summa där en person FÖRST tar en bråkdel av HELA totalen,
 * och en andra person sedan tar en bråkdel av det som blir KVAR (inte av
 * totalen) — den tredjes belopp (den obekanta) är vad som återstår. Totalen
 * väljs som fractionA.denominator × fractionB.denominator × en multipel,
 * vilket garanterar att BÅDA stegen landar på jämna kronbelopp (se
 * uträkningen i kommentaren vid returen).
 */
function generateCascadingFractionsScenario(rng: Rng): CascadingFractionsScenario {
  for (let attempt = 0; attempt < HARD_SCENARIO_ATTEMPTS; attempt++) {
    const denominatorA = pick(rng, FRACTION_DENOMINATORS);
    const denominatorB = pick(rng, FRACTION_DENOMINATORS);
    const fractionA = reduceFraction(randomInt(rng, 1, denominatorA - 1), denominatorA);
    const fractionB = reduceFraction(randomInt(rng, 1, denominatorB - 1), denominatorB);

    // total = d1 × d2 × m (med d1/d2 de FÖRKORTADE nämnarna) garanterar att
    // amountA, remainderAfterA och amountB alla blir heltal — se
    // uträkningen: amountA = d2·m·n1, remainderAfterA = d2·m·(d1-n1)
    // (delbart med d2), amountB = m·(d1-n1)·n2, amountC = m·(d1-n1)·(d2-n2).
    const denominatorProduct = fractionA.denominator * fractionB.denominator;
    const multiplier = randomInt(rng, 2, Math.max(2, Math.floor(600 / denominatorProduct)));
    const total = denominatorProduct * multiplier;

    const amountA = (total * fractionA.numerator) / fractionA.denominator;
    const remainderAfterA = total - amountA;
    const amountB = (remainderAfterA * fractionB.numerator) / fractionB.denominator;
    const amountC = remainderAfterA - amountB;
    if (amountA <= 0 || amountB <= 0 || amountC <= 0) continue;

    return { total, fractionA, fractionB, amountA, remainderAfterA, amountB, amountC };
  }

  return {
    total: 360,
    fractionA: { numerator: 1, denominator: 3 },
    amountA: 120,
    remainderAfterA: 240,
    fractionB: { numerator: 1, denominator: 4 },
    amountB: 60,
    amountC: 180,
  };
}

const CASCADING_FRACTIONS_TEMPLATES: readonly ((
  names: readonly [string, string, string],
  total: number,
  fractionA: Fraction,
  fractionB: Fraction,
) => string)[] = [
  ([nameA, nameB, nameC], total, fractionA, fractionB) =>
    `${nameA}, ${nameB} och ${nameC} delar ${countNoun(total, 'krona', 'kronor')}. Först får ${nameA} ` +
    `${fractionA.numerator}/${fractionA.denominator} av pengarna. Av det som blir kvar får ${nameB} ` +
    `${fractionB.numerator}/${fractionB.denominator}. Hur mycket får ${nameC}? ` +
    `Svara både i kronor och i bråkform (hur stor del av de ${total} kronorna ${nameC} har).`,
  ([nameA, nameB, nameC], total, fractionA, fractionB) =>
    `${nameA}, ${nameB} och ${nameC} ska dela på ${countNoun(total, 'krona', 'kronor')}. ${nameA} tar ` +
    `${fractionA.numerator}/${fractionA.denominator} av pengarna. Av resten tar ${nameB} ` +
    `${fractionB.numerator}/${fractionB.denominator}. Hur mycket återstår till ${nameC}? ` +
    `Svara både i kronor och i bråkform (hur stor del av de ${total} kronorna ${nameC} har).`,
];

/**
 * "Alex, Bea och Cara delar 360 kronor. Först får Alex 1/3 av pengarna. Av
 * det som blir kvar får Bea 1/4. Hur mycket får Cara?" — den andra
 * bråkdelen räknas på RESTEN, inte på totalen, se
 * generateCascadingFractionsScenario.
 */
function buildCascadingFractionsHardWord(rng: Rng): BaseProblem {
  const scenario = generateCascadingFractionsScenario(rng);
  const names = pickDistinct(rng, WORD_PROBLEM_NAMES, 3) as [string, string, string];
  const template = pick(rng, CASCADING_FRACTIONS_TEMPLATES);
  const question = template(names, scenario.total, scenario.fractionA, scenario.fractionB);

  const answerFraction = reduceFraction(scenario.amountC, scenario.total);
  const answerLine =
    `Svar: ${countNoun(scenario.amountC, 'krona', 'kronor')} ` +
    `(${answerFraction.numerator}/${answerFraction.denominator} av pengarna)`;

  return {
    op: 'sub',
    a: scenario.remainderAfterA,
    b: scenario.amountB,
    result: scenario.amountC,
    unknownSlot: 'a',
    word: { question, answerLine },
  };
}

interface IceCreamScenario {
  basePrice: number;
  scoopPrice: number;
  knownScoops: number;
  unknownScoops: number;
  total: number;
}

/**
 * Räknar fram priser/antal för glasskulsscenariot (se HardScenarioKind
 * 'iceCreamScoops'): ett grundpris för struten (samma för båda), ett pris
 * per kula, och två OLIKA antal kulor (så svaret inte råkar bli samma tal
 * som det givna) — totalsumman är då 2×grundpris + pris per kula×(summan av
 * kulorna), vilket garanterat blir ett positivt heltal eftersom alla tre
 * ingående tal redan är heltal.
 */
function generateIceCreamScenario(rng: Rng): IceCreamScenario {
  for (let attempt = 0; attempt < HARD_SCENARIO_ATTEMPTS; attempt++) {
    const basePrice = 5 * randomInt(rng, 2, 6); // 10, 15, ..., 30 kr
    const scoopPrice = 5 * randomInt(rng, 1, 4); // 5, 10, 15, 20 kr
    const knownScoops = randomInt(rng, 1, 5);
    const unknownScoops = randomInt(rng, 1, 5);
    if (knownScoops === unknownScoops) continue;

    return {
      basePrice,
      scoopPrice,
      knownScoops,
      unknownScoops,
      total: 2 * basePrice + scoopPrice * (knownScoops + unknownScoops),
    };
  }

  // Reservlösning, samma princip som generateFractionPlusFixedScenario.
  return { basePrice: 10, scoopPrice: 6, knownScoops: 2, unknownScoops: 3, total: 50 };
}

/**
 * "En glasstrut kostar 10 kronor, och varje kula kostar 6 kronor extra.
 * Alex och Mira köper varsin glasstrut. Tillsammans betalar de 50 kronor.
 * Alex har 2 kulor. Hur många kulor har Mira?" — mönstret från Äp6 2017
 * delprov D uppgift 29, se generateIceCreamScenario för talen.
 */
function buildIceCreamHardWord(rng: Rng): BaseProblem {
  const scenario = generateIceCreamScenario(rng);
  const [nameA, nameB] = pickDistinct(rng, WORD_PROBLEM_NAMES, 2);

  const question =
    `En glasstrut kostar ${countNoun(scenario.basePrice, 'krona', 'kronor')}, och varje kula kostar ` +
    `${countNoun(scenario.scoopPrice, 'krona', 'kronor')} extra. ${nameA} och ${nameB} köper varsin glasstrut. ` +
    `Tillsammans betalar de ${countNoun(scenario.total, 'krona', 'kronor')}. ${nameA} har ` +
    `${countNoun(scenario.knownScoops, 'kula', 'kulor')}. Hur många kulor har ${nameB}?`;

  const answerLine = `Svar: ${countNoun(scenario.unknownScoops, 'kula', 'kulor')}`;

  return {
    op: 'div',
    a: scenario.total - 2 * scenario.basePrice - scenario.scoopPrice * scenario.knownScoops,
    b: scenario.scoopPrice,
    result: scenario.unknownScoops,
    unknownSlot: 'a',
    word: { question, answerLine },
  };
}

/**
 * Svår textuppgift ('hard') — fem möjliga scenarier (se HardScenarioKind):
 * tre som delar en summa pengar mellan TRE namngivna personer, där den
 * tredjes belopp (den obekanta) ska räknas ut och anges BÅDE i kronor och
 * som bråkdel av totalen, och två (ratioAndDifference/glasskulor) utan
 * bråk alls. Vilket scenario som används slumpas fram för variation.
 */
function createHardWordProblem(rng: Rng): BaseProblem {
  const kind = pick(rng, HARD_SCENARIO_KINDS);
  if (kind === 'twoFractions') return buildTwoFractionsHardWord(rng);
  if (kind === 'cascadingFractions') return buildCascadingFractionsHardWord(rng);
  if (kind === 'ratioAndDifference') return buildRatioAndDifferenceHardWord(rng);
  if (kind === 'iceCreamScoops') return buildIceCreamHardWord(rng);
  return buildFractionPlusFixedHardWord(rng);
}

interface RatioDifferenceScenario {
  total: number;
  base: number;
  ratio: number;
  ratioPersonAmount: number;
  difference: number;
  differencePersonAmount: number;
}

const RATIO_DIFFERENCE_UNITS: readonly { singular: string; plural: string }[] = [
  { singular: 'kort', plural: 'kort' },
  { singular: 'poäng', plural: 'poäng' },
  { singular: 'klistermärke', plural: 'klistermärken' },
  { singular: 'kula', plural: 'kulor' },
];

/**
 * Räknar fram tre personers antal (i samma enhet) som bygger på EN obekant
 * bastal x: en person har x, en annan har ratio·x (t.ex. "3 gånger så
 * många"), och en tredje har x±difference (t.ex. "3 färre"). Allt summerar
 * till total, dvs. x + ratio·x + (x + difference) = total — se
 * buildRatioAndDifferenceHardWord för hur den visas. Talen väljs så att alla
 * tre personers antal garanterat blir positiva heltal.
 */
function generateRatioDifferenceScenario(rng: Rng): RatioDifferenceScenario {
  for (let attempt = 0; attempt < HARD_SCENARIO_ATTEMPTS; attempt++) {
    const base = randomInt(rng, 10, 60);
    const ratio = randomInt(rng, 2, 4);
    const differenceMagnitude = randomInt(rng, 1, 10);
    const difference = pick(rng, [1, -1] as const) * differenceMagnitude;
    const differencePersonAmount = base + difference;
    if (differencePersonAmount <= 0) continue;

    const ratioPersonAmount = base * ratio;
    const total = base + ratioPersonAmount + differencePersonAmount;

    return { total, base, ratio, ratioPersonAmount, difference, differencePersonAmount };
  }

  // Reservlösning — de exakta talen från Np6 2019 Delprov D, uppgift 33
  // (Elsa=28, Robin=3×28=84, Samira=28−3=25, summa 137).
  return {
    total: 137,
    base: 28,
    ratio: 3,
    ratioPersonAmount: 84,
    difference: -3,
    differencePersonAmount: 25,
  };
}

/**
 * "Elsa, Robin och Samira har 137 kort tillsammans. Robin har 3 gånger så
 * många kort som Elsa. Samira har 3 färre kort än Elsa. Hur många kort har
 * Elsa?" — se generateRatioDifferenceScenario för talen.
 */
function buildRatioAndDifferenceHardWord(rng: Rng): BaseProblem {
  const scenario = generateRatioDifferenceScenario(rng);
  const [nameBase, nameRatio, nameDifference] = pickDistinct(rng, WORD_PROBLEM_NAMES, 3);
  const unit = pick(rng, RATIO_DIFFERENCE_UNITS);

  const differenceMagnitude = Math.abs(scenario.difference);
  const differencePhrase =
    scenario.difference >= 0 ? `${differenceMagnitude} fler` : `${differenceMagnitude} färre`;

  const question =
    `${nameBase}, ${nameRatio} och ${nameDifference} har ${countNoun(scenario.total, unit.singular, unit.plural)} tillsammans. ` +
    `${nameRatio} har ${scenario.ratio} gånger så många ${unit.plural} som ${nameBase}. ` +
    `${nameDifference} har ${differencePhrase} ${unit.plural} än ${nameBase}. Hur många ${unit.plural} har ${nameBase}?`;
  const answerLine = `Svar: ${countNoun(scenario.base, unit.singular, unit.plural)}`;

  return {
    op: 'add',
    a: scenario.base,
    b: scenario.ratioPersonAmount + scenario.differencePersonAmount,
    result: scenario.total,
    unknownSlot: 'a',
    word: { question, answerLine },
  };
}
