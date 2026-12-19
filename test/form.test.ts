import { describe, expect, it } from 'vitest';
import { generateEquationProblems } from '../src/core/equations';
import { validateEquationConfig } from '../src/core/validate';
import { mountForm } from '../src/ui/form';
import { createDefaultState, type AppState } from '../src/ui/state';
import type { SheetType } from '../src/types';

function mount(sheetType: SheetType = 'arithmetic', tweak?: (state: AppState) => void) {
  const container = document.createElement('div');
  const state = createDefaultState();
  state.sheetType = sheetType;
  tweak?.(state);
  const form = mountForm(container, state);
  const $ = <T extends Element>(selector: string) => container.querySelector<T>(selector)!;
  return { container, form, $ };
}

describe('formulärets grundval', () => {
  it('visar bara grundvalen för den valda bladtypen', () => {
    const { $ } = mount('clock');
    expect($<HTMLElement>('#basic-clock').hidden).toBe(false);
    expect($<HTMLElement>('#basic-arithmetic').hidden).toBe(true);
    expect($<HTMLElement>('#more-type-summary').textContent).toBe('Fler val för klockan');
  });

  it('byter bladtyp via väljaren "Vad ska eleven öva på?"', () => {
    const { $, form } = mount();
    const select = $<HTMLSelectElement>('#sheet-type');
    select.value = 'fraction';
    select.dispatchEvent(new Event('change'));
    expect(form.getState().sheetType).toBe('fraction');
    expect($<HTMLElement>('#basic-fraction').hidden).toBe(false);
  });

  it('markerar nivån som motsvarar inställningarna', () => {
    const { $ } = mount();
    expect($('#level-medium').getAttribute('aria-checked')).toBe('true');
    expect($('#level-easy').getAttribute('aria-checked')).toBe('false');
    expect($('#level-hint').textContent).toBe('Tal upp till 20');
  });

  it('sätter talområdet när man väljer en nivå', () => {
    const { $, form } = mount();
    $<HTMLButtonElement>('#level-hard').click();
    expect(form.getState().generator.operations.add.operandRange).toEqual({ min: 0, max: 100 });
    expect($('#level-hard').getAttribute('aria-checked')).toBe('true');
  });

  it('visar "egna inställningar" när ingen nivå passar', () => {
    const { $ } = mount('arithmetic', (state) => {
      state.generator.operations.add.operandRange = { min: 3, max: 7 };
    });
    for (const level of ['easy', 'medium', 'hard']) {
      expect($(`#level-${level}`).getAttribute('aria-checked')).toBe('false');
    }
    expect($('#level-hint').textContent).toContain('Egna inställningar');
  });

  it('slår av och på räknesätt med knapparna', () => {
    const { $, form } = mount();
    const mul = $<HTMLButtonElement>('#basic-op-mul');
    expect(mul.getAttribute('aria-pressed')).toBe('false');
    expect($<HTMLElement>('#op-mul-card').hidden).toBe(true);

    mul.click();

    expect(form.getState().generator.operations.mul.enabled).toBe(true);
    expect(mul.getAttribute('aria-pressed')).toBe('true');
    expect($<HTMLElement>('#op-mul-card').hidden).toBe(false);
  });

  it('"Utan tiotalsövergång" gäller både plus och minus', () => {
    const { $, form } = mount();
    const toggle = $<HTMLInputElement>('#avoidTenCrossing');
    toggle.checked = true;
    toggle.dispatchEvent(new Event('change'));
    const { add, sub } = form.getState().generator.operations;
    expect(add.avoidTenCrossing).toBe(true);
    expect(sub.avoidTenCrossing).toBe(true);
  });

  it('döljer "Utan tiotalsövergång" när varken plus eller minus är valt', () => {
    const { $ } = mount('arithmetic', (state) => {
      state.generator.operations.add.enabled = false;
      state.generator.operations.sub.enabled = false;
      state.generator.operations.mul.enabled = true;
    });
    expect($<HTMLElement>('#tenCrossing-field').hidden).toBe(true);
  });

  it('ändrar antalet uppgifter med plus- och minusknapparna', () => {
    const { $, form } = mount();
    expect(form.getState().generator.count).toBe(30);
    $<HTMLButtonElement>('#count-inc').click();
    expect(form.getState().generator.count).toBe(35);
    expect($<HTMLInputElement>('#count').value).toBe('35');
    $<HTMLButtonElement>('#count-dec').click();
    $<HTMLButtonElement>('#count-dec').click();
    expect(form.getState().generator.count).toBe(25);
  });

  it('räknar aldrig ner under en uppgift', () => {
    const { $, form } = mount('clock', (state) => {
      state.clock.count = 1;
    });
    $<HTMLButtonElement>('#count-dec').click();
    expect(form.getState().clock.count).toBe(1);
  });
});

describe('ekvationer: nivåerna Lätt, Medel och Svår', () => {
  it('startar på Lätt med "Visa som" synligt', () => {
    const { $ } = mount('equation');
    expect($('#level-easy').getAttribute('aria-checked')).toBe('true');
    expect($<HTMLElement>('#equation-direction-field').hidden).toBe(false);
  });

  it('tvingar textuppgift och döljer "Visa som" för Medel och Svår', () => {
    const { $, form } = mount('equation');
    $<HTMLButtonElement>('#level-medium').click();
    expect(form.getState().equation.wordDifficulty).toBe('medium');
    expect(form.getState().equation.direction).toBe('word');
    expect($<HTMLElement>('#equation-direction-field').hidden).toBe(true);

    $<HTMLButtonElement>('#level-easy').click();
    expect($<HTMLElement>('#equation-direction-field').hidden).toBe(false);
  });

  it('notifierar lyssnare när nivån ändras', () => {
    const { $, form } = mount('equation');
    let notified: string | undefined;
    form.onChange((state) => {
      notified = state.equation.wordDifficulty;
    });
    $<HTMLButtonElement>('#level-hard').click();
    expect(notified).toBe('hard');
  });

  it('ger tvåstegs-textuppgifter för Medel och bråkuppgifter för Svår', () => {
    const { $, form } = mount('equation');

    $<HTMLButtonElement>('#level-medium').click();
    const medium = validateEquationConfig(form.getState().equation).config;
    for (const problem of generateEquationProblems({ ...medium, count: 5, seed: 1 })) {
      expect(problem.word.question).toMatch(/och därefter/);
    }

    $<HTMLButtonElement>('#level-hard').click();
    const hard = validateEquationConfig(form.getState().equation).config;
    for (const problem of generateEquationProblems({ ...hard, count: 5, seed: 1 })) {
      expect(problem.word.answerLine).toMatch(/\d+\/\d+ av pengarna/);
    }
  });
});
