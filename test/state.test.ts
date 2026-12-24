import { describe, expect, it } from 'vitest';
import { computeDefaultInstructions, createDefaultState } from '../src/ui/state';

describe('createDefaultState', () => {
  it('startar utan instruktionstext och med exampleFirst avstängt', () => {
    const state = createDefaultState();
    expect(state.document.header.instructions).toBe('');
    expect(state.document.exampleFirst).toBe(false);
  });
});

describe('computeDefaultInstructions', () => {
  it('räknesätt: tom sträng normalt, en instruktion när "Saknat tal" är påslaget', () => {
    const state = createDefaultState();
    expect(computeDefaultInstructions(state)).toBe('');

    state.generator.missingNumber = true;
    expect(computeDefaultInstructions(state)).not.toBe('');
  });

  it('klocka: en icke-tom instruktion per riktning, tom när valen kräver olika', () => {
    const state = createDefaultState();
    state.sheetType = 'clock';

    for (const direction of ['read', 'draw', 'digital', 'digitalDraw'] as const) {
      state.clock.directions = [direction];
      expect(computeDefaultInstructions(state)).not.toBe('');
    }

    state.clock.directions = ['read', 'draw', 'digital', 'digitalDraw'];
    expect(computeDefaultInstructions(state)).toBe('');

    // Båda ritvarianterna har samma instruktion, så den behålls.
    state.clock.directions = ['draw', 'digitalDraw'];
    expect(computeDefaultInstructions(state)).toBe('Rita visarna.');
  });

  it('klocka: "draw" och "digitalDraw" ger samma instruktion ("Rita visarna.")', () => {
    const state = createDefaultState();
    state.sheetType = 'clock';

    state.clock.directions = ['draw'];
    const drawInstruction = computeDefaultInstructions(state);
    state.clock.directions = ['digitalDraw'];
    expect(computeDefaultInstructions(state)).toBe(drawInstruction);
  });

  it('bråk: en icke-tom instruktion per riktning, tom när flera är valda', () => {
    const state = createDefaultState();
    state.sheetType = 'fraction';

    for (const direction of [
      'identify',
      'shade',
      'identifyPercent',
      'toPercent',
      'ofNumber',
      'percentOfNumber',
    ] as const) {
      state.fraction.directions = [direction];
      expect(computeDefaultInstructions(state)).not.toBe('');
    }

    state.fraction.directions = ['identify', 'shade'];
    expect(computeDefaultInstructions(state)).toBe('');
  });

  it('olika riktningar ger olika instruktioner (ingen råkar dela samma standardtext av misstag)', () => {
    const state = createDefaultState();
    state.sheetType = 'fraction';

    const byDirection = (
      ['identify', 'shade', 'identifyPercent', 'toPercent', 'ofNumber', 'percentOfNumber'] as const
    ).map((direction) => {
      state.fraction.directions = [direction];
      return computeDefaultInstructions(state);
    });
    expect(new Set(byDirection).size).toBe(byDirection.length);
  });
});
