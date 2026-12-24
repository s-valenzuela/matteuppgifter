import type {
  CoordinateDirection,
  CoordinateGeneratorConfig,
  CoordinateProblem,
  CoordinateQuadrants,
  Range,
} from '../types';
import { mulberry32, pick, randomInt, type Rng } from './rng';

/** Tak på omdragningsförsök innan generatorn ger upp och accepterar kandidaten den har. */
const MAX_ATTEMPTS = 500;

/** Tillåtna rutnätsstorlekar, se CoordinateGeneratorConfig.gridMax. */
export const GRID_MAX_OPTIONS = [5, 10];

export const COORDINATE_DIRECTIONS: readonly CoordinateDirection[] = ['read', 'plot'];

/** Bokstäverna som märker ut punkterna, i ordning — cyklar om fler än 26
 * punkter begärs (orimligt i praktiken, men ska aldrig krascha). */
const POINT_LABELS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';

export function generateCoordinateProblems(config: CoordinateGeneratorConfig): CoordinateProblem[] {
  const directions: CoordinateDirection[] =
    config.directions.length > 0 ? config.directions : ['read'];
  if (config.count <= 0) {
    return [];
  }

  const gridMax = normalizeGridMax(config.gridMax);
  const range = pointRange(config.quadrants, gridMax);
  const rng = mulberry32(config.seed);
  const seen = config.avoidDuplicates ? new Set<string>() : undefined;

  const problems: CoordinateProblem[] = [];
  for (let i = 0; i < config.count; i++) {
    let point = createPoint(range, rng);

    if (seen) {
      let attempt = 0;
      // Samma "fyll på med upprepningar i stället för att hänga"-princip som
      // core/geometry.ts och core/numberline.ts.
      while (seen.has(pointKey(point)) && attempt < MAX_ATTEMPTS) {
        point = createPoint(range, rng);
        attempt++;
      }
      seen.add(pointKey(point));
    }

    const direction = pick(rng, directions);
    const label = POINT_LABELS[i % POINT_LABELS.length];
    problems.push({ direction, x: point.x, y: point.y, label });
  }

  return problems;
}

function createPoint(range: Range, rng: Rng): { x: number; y: number } {
  return { x: randomInt(rng, range.min, range.max), y: randomInt(rng, range.min, range.max) };
}

function pointKey(point: { x: number; y: number }): string {
  return `${point.x}:${point.y}`;
}

/** Talområdet x och y får röra sig inom — 0 till gridMax för 'first', eller
 * −gridMax till gridMax för 'four'. Exporterad så att pdf/coordinateFigure.ts
 * och render.ts ritar rutnätet utifrån exakt samma gränser. */
export function pointRange(quadrants: CoordinateQuadrants, gridMax: number): Range {
  return quadrants === 'four' ? { min: -gridMax, max: gridMax } : { min: 0, max: gridMax };
}

function normalizeGridMax(gridMax: number): number {
  return GRID_MAX_OPTIONS.includes(gridMax) ? gridMax : 10;
}

/**
 * Grov uppskattning av hur många unika punkter de valda inställningarna
 * rymmer, för varningen i validateCoordinateConfig — samma roll som
 * numberLinePoolSize.
 */
export function coordinatePoolSize(config: CoordinateGeneratorConfig): number {
  const gridMax = normalizeGridMax(config.gridMax);
  const range = pointRange(config.quadrants, gridMax);
  const size = range.max - range.min + 1;
  return size * size;
}
