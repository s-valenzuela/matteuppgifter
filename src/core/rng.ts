export type Rng = () => number;

/**
 * mulberry32 — liten, snabb och deterministisk PRNG. Samma seed ger alltid
 * samma sekvens, vilket gör genererade blad reproducerbara och testbara.
 */
export function mulberry32(seed: number): Rng {
  let state = seed >>> 0;
  return function rng(): number {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Slumpat heltal i det slutna intervallet [min, max]. */
export function randomInt(rng: Rng, min: number, max: number): number {
  return min + Math.floor(rng() * (max - min + 1));
}

/** Slumpat element ur en icke-tom array. */
export function pick<T>(rng: Rng, values: readonly T[]): T {
  return values[randomInt(rng, 0, values.length - 1)];
}

/**
 * Som pick, men drar inget slumptal när det bara finns ett val. Det håller
 * slumpföljden identisk med när uppgiftstypen var ett enkelval, så att gamla
 * länkar och seeds fortsätter ge exakt samma blad.
 */
export function pickChoice<T>(rng: Rng, values: readonly T[]): T {
  return values.length === 1 ? values[0] : pick(rng, values);
}

/** De valda värdena i `all`:s ordning, eller hela `all` om inget är valt. */
export function orderedSelection<T>(selected: readonly T[], all: readonly T[]): T[] {
  const result = all.filter((value) => selected.includes(value));
  return result.length > 0 ? result : [...all];
}
