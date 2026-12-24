import { describe, expect, it } from 'vitest';
import type { SheetType } from '../src/types';
import { applyLevel, detectLevel, LEVELS, levelHint } from '../src/ui/levels';
import { createDefaultState } from '../src/ui/state';

const SHEET_TYPES: SheetType[] = [
  'arithmetic',
  'clock',
  'fraction',
  'geometry',
  'pattern',
  'equation',
  'measurement',
  'decimal',
  'numberline',
  'coordinate',
];

describe('nivåer per bladtyp', () => {
  for (const sheetType of SHEET_TYPES) {
    for (const level of LEVELS) {
      it(`${sheetType}: "${level}" känns igen efter att den valts`, () => {
        const state = createDefaultState();
        state.sheetType = sheetType;
        applyLevel(state, level);
        expect(detectLevel(state)).toBe(level);
        expect(levelHint(sheetType, level)).not.toBe('');
      });
    }
  }

  it('standardbladet för räkna motsvarar Medel', () => {
    expect(detectLevel(createDefaultState())).toBe('medium');
  });

  it('räkna: avstängda räknesätt påverkar inte vilken nivå som känns igen', () => {
    const state = createDefaultState();
    applyLevel(state, 'easy');
    state.generator.operations.mul.operandRange = { min: 7, max: 9 };
    expect(detectLevel(state)).toBe('easy');
  });

  it('ger null när inställningarna ändrats för hand', () => {
    const state = createDefaultState();
    state.sheetType = 'clock';
    state.clock.steps = ['five'];
    expect(detectLevel(state)).toBeNull();
  });

  it('ekvationer: Medel och Svår byter till textuppgift, Lätt behåller visningsläget', () => {
    const state = createDefaultState();
    state.sheetType = 'equation';
    applyLevel(state, 'hard');
    expect(state.equation.directions).toEqual(['word']);

    state.equation.directions = ['word'];
    applyLevel(state, 'easy');
    expect(state.equation.directions).toEqual(['word']);
    expect(state.equation.wordDifficulty).toBe('easy');
  });

  it('delar inte objekt mellan nivådefinitionen och tillståndet', () => {
    const a = createDefaultState();
    applyLevel(a, 'easy');
    a.generator.operations.add.operandRange.max = 99;
    const b = createDefaultState();
    applyLevel(b, 'easy');
    expect(b.generator.operations.add.operandRange.max).toBe(10);
  });
});
