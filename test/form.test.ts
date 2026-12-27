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

  it('uppdaterar rubriken till bladtypens standardrubrik när man byter bladtyp', () => {
    const { $, form } = mount();
    const select = $<HTMLSelectElement>('#sheet-type');
    select.value = 'fraction';
    select.dispatchEvent(new Event('change'));
    expect(form.getState().document.header.title).toBe('Bråk');
    expect($<HTMLInputElement>('#title').value).toBe('Bråk');
  });

  it('skriver inte över en egen, handskriven rubrik när man byter bladtyp', () => {
    const { $, form } = mount('arithmetic', (state) => {
      state.document.header.title = 'Veckans läxa';
    });
    const select = $<HTMLSelectElement>('#sheet-type');
    select.value = 'fraction';
    select.dispatchEvent(new Event('change'));
    expect(form.getState().document.header.title).toBe('Veckans läxa');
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
    expect(form.getState().equation.directions).toEqual(['word']);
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
    for (const problem of generateEquationProblems({ ...hard, count: 20, seed: 1 })) {
      // De flesta svåra scenarierna delar en summa pengar med bråk — två av
      // dem ('ratioAndDifference', 'iceCreamScoops') gör det inte, se
      // equations.test.ts.
      const isFractionScenario =
        !/gånger så många/.test(problem.word.question) &&
        !problem.word.question.includes('glasstrut');
      if (isFractionScenario) {
        expect(problem.word.answerLine).toMatch(/\d+\/\d+ av pengarna/);
      } else if (problem.word.question.includes('glasstrut')) {
        expect(problem.word.answerLine).toMatch(/^Svar: \d+ kul(?:a|or)$/);
      }
    }
  });
});

describe('flera uppgiftstyper per blad', () => {
  function toggle(el: HTMLInputElement) {
    el.checked = !el.checked;
    el.dispatchEvent(new Event('change'));
  }

  it('bråk: kan kryssa i både "Läs av figuren" och "Färglägg figuren"', () => {
    const { $, form } = mount('fraction', (state) => {
      state.document.header.instructions = 'Skriv bråket.';
    });
    expect($<HTMLInputElement>('#fraction-dir-identify').checked).toBe(true);
    toggle($<HTMLInputElement>('#fraction-dir-shade'));
    expect(form.getState().fraction.directions).toEqual(['identify', 'shade']);
    // Instruktionen följer bara med så länge den är gemensam för de valda typerna.
    expect(form.getState().document.header.instructions).toBe('');
    toggle($<HTMLInputElement>('#fraction-dir-identify'));
    expect(form.getState().document.header.instructions).toBe('Färglägg figuren.');
  });

  it('går inte att kryssa ur den sista uppgiftstypen', () => {
    const { $, form } = mount('clock');
    const read = $<HTMLInputElement>('#clock-dir-read');
    toggle(read);
    expect(read.checked).toBe(true);
    expect(form.getState().clock.directions).toEqual(['read']);
  });

  it('visar enhetsval för alla valda storheter', () => {
    const { $ } = mount('measurement');
    expect($<HTMLElement>('#measurement-units-time').hidden).toBe(true);
    toggle($<HTMLInputElement>('#measurement-quantity-time'));
    expect($<HTMLElement>('#measurement-units-time').hidden).toBe(false);
    expect($<HTMLElement>('#measurement-units-length').hidden).toBe(false);
  });

  it('döljer "Form" bara när ingen vald bråkuppgift har figur', () => {
    const { $ } = mount('fraction', (state) => {
      state.fraction.directions = ['toPercent'];
    });
    expect($<HTMLElement>('#fraction-shape-field').hidden).toBe(true);
    toggle($<HTMLInputElement>('#fraction-dir-shade'));
    expect($<HTMLElement>('#fraction-shape-field').hidden).toBe(false);
  });

  it('ekvationer: döljer negativa tal när textuppgifter ingår', () => {
    const { $ } = mount('equation');
    expect($<HTMLElement>('#equation-allowNegative-field').hidden).toBe(false);
    toggle($<HTMLInputElement>('#equation-dir-word'));
    expect($<HTMLElement>('#equation-allowNegative-field').hidden).toBe(true);
  });
});
