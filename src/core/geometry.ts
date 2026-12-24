import type {
  GeometryGeneratorConfig,
  GeometryMeasure,
  GeometryProblem,
  GeometryShape,
  Range,
} from '../types';
import { formatDecimal1 } from './numberFormat';
import { mulberry32, orderedSelection, pick, pickChoice, randomInt, type Rng } from './rng';

/** Tak på omdragningsförsök innan generatorn ger upp och accepterar kandidaten den har. */
const MAX_ATTEMPTS = 500;

/**
 * Pi som ELEVEN räknar med, inte Math.PI. Facit måste stämma med det en elev
 * får när den räknar för hand med 3,14 — hade vi räknat med Math.PI skulle
 * facit avvika från elevens svar i sista decimalen och se ut som ett fel.
 *
 * Själva tecknet π (U+03C0) skrivs ALDRIG ut i PDF:en: jsPDF:s inbyggda
 * Helvetica stöder bara WinAnsi, där π saknas och renderas som rappakalja —
 * samma fälla som redan gällt − (U+2212) i pdf/format.ts och ≈ (U+2248) i
 * formatFractionPercent. Skriv "3,14" i stället.
 */
export const PI_APPROX = 3.14;

/**
 * Primitiva pythagoreiska tripplar (a² + b² = c²), sorterade med kortaste
 * katet först. Används för OMKRETS-trianglar, där alla tre sidorna måste vara
 * kända och gärna heltal — se GeometryProblem i types.ts. Multiplar av dessa
 * (2×, 3×, ...) ger fler storlekar utan att lämna heltalen.
 *
 * Att arean också alltid blir ett heltal är ingen slump: i varje pythagoreisk
 * trippel är minst en katet jämn, så a×b/2 går alltid jämnt ut.
 */
export const PYTHAGOREAN_TRIPLES: readonly (readonly [number, number, number])[] = [
  [3, 4, 5],
  [5, 12, 13],
  [8, 15, 17],
  [7, 24, 25],
  [20, 21, 29],
];

export const GEOMETRY_SHAPES: readonly GeometryShape[] = [
  'rectangle',
  'triangle',
  'circle',
  'angle',
];
export const GEOMETRY_MEASURES: readonly GeometryMeasure[] = [
  'area',
  'perimeter',
  'angle',
  'angleSum',
];

/** Vilka mått som är MENINGSFULLA för varje figur — 'angle' (mät en
 * fristående vinkel) hör bara till shape 'angle', och 'angleSum' (triangelns
 * tredje vinkel) bara till 'triangle'. Styr både vilken (figur, mått)-
 * kombination createProblem kan slumpa fram och geometryPoolSize. */
const VALID_MEASURES_FOR_SHAPE: Readonly<Record<GeometryShape, readonly GeometryMeasure[]>> = {
  rectangle: ['area', 'perimeter'],
  circle: ['area', 'perimeter'],
  triangle: ['area', 'perimeter', 'angleSum'],
  angle: ['angle'],
};

/** Talområde (grader) för den fristående vinkelfiguren och triangelns två
 * kända vinklar — fast, till skillnad från sideRange, eftersom grader inte
 * är ett mått man väljer skala på (en 170°-vinkel är lika läsbar som en
 * 10°-vinkel, bara öppningen skiljer). Under 10° blir de två benen svåra att
 * skilja från varandra i en liten figur. */
const ANGLE_MIN_DEGREES = 10;
const ANGLE_MAX_DEGREES = 170;

/** Minsta vinkel för triangelns två KÄNDA vinklar — under 20° blir triangeln
 * i praktiken en smal spets som är svår att rita läsbart, och den tredje
 * (uträknade) vinkeln ska själv alltid bli minst 10°, se pickTriangleAngleSum. */
const TRIANGLE_KNOWN_ANGLE_MIN = 20;
const TRIANGLE_KNOWN_ANGLE1_MAX = 120;

export function generateGeometryProblems(config: GeometryGeneratorConfig): GeometryProblem[] {
  if (config.count <= 0) {
    return [];
  }

  const range = normalizeSideRange(config.sideRange);
  const rng = mulberry32(config.seed);
  const seen = config.avoidDuplicates ? new Set<string>() : undefined;

  const problems: GeometryProblem[] = [];
  for (let i = 0; i < config.count; i++) {
    let problem = createProblem(config, range, rng);

    if (seen) {
      let attempt = 0;
      // Samma "fyll på med upprepningar i stället för att hänga"-princip som
      // core/fractions.ts och core/clock.ts.
      while (seen.has(geometryKey(problem)) && attempt < MAX_ATTEMPTS) {
        problem = createProblem(config, range, rng);
        attempt++;
      }
      seen.add(geometryKey(problem));
    }

    problems.push(problem);
  }

  return problems;
}

/** Alla (figur, mått)-par som BÅDE är valda i config OCH meningsfulla
 * tillsammans — se VALID_MEASURES_FOR_SHAPE. Om det blir tomt (t.ex. bara
 * 'cirkel' och 'vinkelsumma' ikryssade, en kombination som aldrig går ihop)
 * faller den tillbaka på alla giltiga par för de valda figurerna, samma
 * "hellre något än inget"-princip som orderedSelection. */
function shapeMeasurePairs(
  config: GeometryGeneratorConfig,
): { shape: GeometryShape; measure: GeometryMeasure }[] {
  const shapes = orderedSelection(config.shapes, GEOMETRY_SHAPES);
  const selectedMeasures = orderedSelection(config.measures, GEOMETRY_MEASURES);

  const pairs = shapes.flatMap((shape) =>
    VALID_MEASURES_FOR_SHAPE[shape]
      .filter((measure) => selectedMeasures.includes(measure))
      .map((measure) => ({ shape, measure })),
  );
  if (pairs.length > 0) {
    return pairs;
  }
  return shapes.flatMap((shape) =>
    VALID_MEASURES_FOR_SHAPE[shape].map((measure) => ({ shape, measure })),
  );
}

function createProblem(config: GeometryGeneratorConfig, range: Range, rng: Rng): GeometryProblem {
  const { shape, measure } = pickChoice(rng, shapeMeasurePairs(config));

  switch (shape) {
    case 'rectangle':
      return {
        shape,
        measure,
        widthCm: randomInt(rng, range.min, range.max),
        heightCm: randomInt(rng, range.min, range.max),
      };
    case 'circle':
      return { shape, measure, radiusCm: randomInt(rng, range.min, range.max) };
    case 'triangle':
      if (measure === 'perimeter') {
        return { shape, measure, sidesCm: pickTriangleSides(range, rng) };
      }
      if (measure === 'angleSum') {
        return pickTriangleAngleSum(rng);
      }
      return pickAreaTriangle(range, rng);
    case 'angle':
      return {
        shape,
        measure: 'angle',
        degrees: randomInt(rng, ANGLE_MIN_DEGREES, ANGLE_MAX_DEGREES),
      };
  }
}

/**
 * De två KÄNDA vinklarna i en angleSum-triangel. angle1 slumpas fritt inom
 * sitt område, och angle2 begränsas så att den tredje (180 - angle1 -
 * angle2, svaret) aldrig blir mindre än TRIANGLE_KNOWN_ANGLE_MIN — annars
 * skulle triangeln bli en orimligt smal spets.
 */
function pickTriangleAngleSum(
  rng: Rng,
): Extract<GeometryProblem, { shape: 'triangle'; measure: 'angleSum' }> {
  const angle1Degrees = randomInt(rng, TRIANGLE_KNOWN_ANGLE_MIN, TRIANGLE_KNOWN_ANGLE1_MAX);
  const maxAngle2 = 180 - TRIANGLE_KNOWN_ANGLE_MIN - angle1Degrees;
  const angle2Degrees = randomInt(rng, TRIANGLE_KNOWN_ANGLE_MIN, maxAngle2);
  return { shape: 'triangle', measure: 'angleSum', angle1Degrees, angle2Degrees };
}

/**
 * En pythagoreisk trippel skalad så att den största sidan får plats inom
 * talområdet — annars skulle ett litet område (t.ex. 2–10) bara kunna ge
 * 3-4-5 och alla omkretstrianglar bli identiska. Skalan klamras till minst 1
 * så att ett riktigt smalt område fortfarande ger en giltig triangel, även om
 * den då sticker utanför området.
 */
function pickTriangleSides(range: Range, rng: Rng): [number, number, number] {
  const triple = pick(rng, PYTHAGOREAN_TRIPLES);
  const maxScale = Math.max(1, Math.floor(range.max / triple[2]));
  const scale = randomInt(rng, 1, maxScale);
  return [triple[0] * scale, triple[1] * scale, triple[2] * scale];
}

/**
 * Bas och höjd med produkten JÄMN, så att bas×höjd/2 blir ett heltal —
 * annars skulle areasvaret bli ett halvtal (t.ex. 7×5/2 = 17,5) mitt bland
 * de andra figurernas heltalssvar. Om båda råkar bli udda justeras höjden ett
 * steg, inom området.
 */
function pickAreaTriangle(range: Range, rng: Rng): GeometryProblem {
  const baseCm = randomInt(rng, range.min, range.max);
  let heightCm = randomInt(rng, range.min, range.max);
  if ((baseCm * heightCm) % 2 !== 0) {
    heightCm = heightCm < range.max ? heightCm + 1 : heightCm - 1;
  }
  return { shape: 'triangle', measure: 'area', baseCm, heightCm: Math.max(1, heightCm) };
}

/** Måtten måste vara positiva heltal — en sida på 0 cm ger en figur utan
 * utsträckning. validateGeometryConfig varnar; här rätas det bara ut så att
 * generatorn aldrig kan producera något orimligt. */
function normalizeSideRange(range: Range): Range {
  const min = Math.max(1, Math.floor(Math.min(range.min, range.max)));
  const max = Math.max(min, Math.floor(Math.max(range.min, range.max)));
  return { min, max };
}

function geometryKey(problem: GeometryProblem): string {
  switch (problem.shape) {
    case 'rectangle':
      return `rect:${problem.measure}:${problem.widthCm}x${problem.heightCm}`;
    case 'circle':
      return `circle:${problem.measure}:${problem.radiusCm}`;
    case 'triangle':
      if (problem.measure === 'area') {
        return `tri:area:${problem.baseCm}x${problem.heightCm}`;
      }
      if (problem.measure === 'angleSum') {
        return `tri:angleSum:${problem.angle1Degrees}-${problem.angle2Degrees}`;
      }
      return `tri:perimeter:${problem.sidesCm.join('-')}`;
    case 'angle':
      return `angle:${problem.degrees}`;
  }
}

/**
 * Grov uppskattning av hur många unika uppgifter de valda inställningarna
 * rymmer, för varningen i validateGeometryConfig — samma roll som
 * fractionPoolSize/clockPoolSize.
 */
export function geometryPoolSize(config: GeometryGeneratorConfig): number {
  const { min, max } = normalizeSideRange(config.sideRange);
  const size = max - min + 1;

  let total = 0;
  for (const { shape, measure } of shapeMeasurePairs(config)) {
    switch (shape) {
      case 'rectangle':
        // Bredd × höjd, men w×h och h×w räknas som samma figur vriden.
        total += Math.ceil((size * size) / 2);
        break;
      case 'circle':
        total += size;
        break;
      case 'triangle':
        if (measure === 'perimeter') {
          total += PYTHAGOREAN_TRIPLES.reduce(
            (sum, triple) => sum + Math.max(1, Math.floor(max / triple[2])),
            0,
          );
        } else if (measure === 'angleSum') {
          total += triangleAngleSumPoolSize();
        } else {
          total += Math.ceil((size * size) / 2);
        }
        break;
      case 'angle':
        total += ANGLE_MAX_DEGREES - ANGLE_MIN_DEGREES + 1;
        break;
    }
  }
  return total;
}

/** Hur många (angle1, angle2)-par pickTriangleAngleSum kan slumpa fram — för
 * geometryPoolSize. Grader är ett fast, litet talområde (till skillnad från
 * sideRange), så en enkel summering vid behov är billig nog, framför en
 * sluten formel som bara skulle upprepa samma gräns-logik i annan form. */
function triangleAngleSumPoolSize(): number {
  let total = 0;
  for (let angle1 = TRIANGLE_KNOWN_ANGLE_MIN; angle1 <= TRIANGLE_KNOWN_ANGLE1_MAX; angle1++) {
    const maxAngle2 = 180 - TRIANGLE_KNOWN_ANGLE_MIN - angle1;
    total += maxAngle2 - TRIANGLE_KNOWN_ANGLE_MIN + 1;
  }
  return total;
}

/** Det EXAKTA svaret (räknat med PI_APPROX för cirklar), oavrundat — se
 * formatGeometryValue för hur det skrivs ut. */
export function geometryAnswer(problem: GeometryProblem): number {
  switch (problem.shape) {
    case 'rectangle':
      return problem.measure === 'area'
        ? problem.widthCm * problem.heightCm
        : 2 * (problem.widthCm + problem.heightCm);
    case 'circle':
      return problem.measure === 'area'
        ? PI_APPROX * problem.radiusCm * problem.radiusCm
        : 2 * PI_APPROX * problem.radiusCm;
    case 'triangle':
      if (problem.measure === 'area') {
        return (problem.baseCm * problem.heightCm) / 2;
      }
      if (problem.measure === 'angleSum') {
        return 180 - problem.angle1Degrees - problem.angle2Degrees;
      }
      return problem.sidesCm[0] + problem.sidesCm[1] + problem.sidesCm[2];
    case 'angle':
      return problem.degrees;
  }
}

/** T.ex. "24" (heltal) eller "28,3" (avrundat, med ~ eftersom avrundningen
 * tappar information) — se formatDecimal1 för den delade implementationen. */
export function formatGeometryValue(value: number): string {
  return formatDecimal1(value);
}

/** Enheten svaret ska ha: cm för omkrets (en längd), cm² för area (en yta),
 * ° för de två vinkelmåtten. */
export function geometryUnit(measure: GeometryMeasure): string {
  switch (measure) {
    case 'area':
      return 'cm²';
    case 'perimeter':
      return 'cm';
    case 'angle':
    case 'angleSum':
      return '°';
  }
}

/** Etiketten framför svarsfältet, t.ex. "Area = " — behövs särskilt när
 * flera mått är valda och uppgifterna växlar mellan dem. */
export function geometryMeasureLabel(measure: GeometryMeasure): string {
  switch (measure) {
    case 'area':
      return 'Area';
    case 'perimeter':
      return 'Omkrets';
    case 'angle':
      return 'Vinkeln';
    case 'angleSum':
      return 'Den tredje vinkeln';
  }
}
