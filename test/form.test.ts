import { describe, expect, it } from 'vitest';
import { generateEquationProblems } from '../src/core/equations';
import { mountForm } from '../src/ui/form';
import { createDefaultState } from '../src/ui/state';
import { validateEquationConfig } from '../src/core/validate';

function mount() {
  const container = document.createElement('div');
  const state = createDefaultState();
  state.sheetType = 'equation';
  const form = mountForm(container, state);
  return { container, form };
}

describe('ekvationer: val av svårighetsgrad i formuläret', () => {
  it('visar svårighetsgrad-väljaren med "Lätt" som standard', () => {
    const { container } = mount();
    const select = container.querySelector<HTMLSelectElement>('#equation-wordDifficulty');
    expect(select).not.toBeNull();
    expect(select?.value).toBe('easy');
  });

  it('uppdaterar state.equation.wordDifficulty när eleven väljer en annan nivå', () => {
    const { container, form } = mount();
    const select = container.querySelector<HTMLSelectElement>('#equation-wordDifficulty')!;

    select.value = 'hard';
    select.dispatchEvent(new Event('change'));

    expect(form.getState().equation.wordDifficulty).toBe('hard');
  });

  it('tvingar "Visa som" till textuppgift och döljer fältet för Medel/Svår', () => {
    const { container, form } = mount();
    const select = container.querySelector<HTMLSelectElement>('#equation-wordDifficulty')!;
    const directionField = container.querySelector<HTMLElement>('#equation-direction-field')!;

    expect(directionField.hidden).toBe(false);

    select.value = 'medium';
    select.dispatchEvent(new Event('change'));

    expect(form.getState().equation.direction).toBe('word');
    expect(directionField.hidden).toBe(true);
  });

  it('visar fältet igen när eleven växlar tillbaka till Lätt', () => {
    const { container, form } = mount();
    const select = container.querySelector<HTMLSelectElement>('#equation-wordDifficulty')!;
    const directionField = container.querySelector<HTMLElement>('#equation-direction-field')!;

    select.value = 'hard';
    select.dispatchEvent(new Event('change'));
    expect(directionField.hidden).toBe(true);

    select.value = 'easy';
    select.dispatchEvent(new Event('change'));
    expect(directionField.hidden).toBe(false);
    expect(form.getState().equation.wordDifficulty).toBe('easy');
  });

  it('notifierar lyssnare (onChange) när svårighetsgraden ändras', () => {
    const { container, form } = mount();
    const select = container.querySelector<HTMLSelectElement>('#equation-wordDifficulty')!;

    let notified: string | undefined;
    form.onChange((state) => {
      notified = state.equation.wordDifficulty;
    });

    select.value = 'medium';
    select.dispatchEvent(new Event('change'));

    expect(notified).toBe('medium');
  });
});

describe('ekvationer: eleven får uppgifter från den valda nivån', () => {
  it('ger enkla symboluppgifter för "Lätt" med standardinställningarna', () => {
    const { form } = mount();
    const { config } = validateEquationConfig(form.getState().equation);
    const problems = generateEquationProblems({ ...config, count: 5, seed: 1 });

    expect(problems).toHaveLength(5);
    for (const problem of problems) {
      expect(['add', 'sub']).toContain(problem.op);
    }
  });

  it('ger tvåstegs-textuppgifter för "Medel"', () => {
    const { container, form } = mount();
    const select = container.querySelector<HTMLSelectElement>('#equation-wordDifficulty')!;
    select.value = 'medium';
    select.dispatchEvent(new Event('change'));

    const { config } = validateEquationConfig(form.getState().equation);
    expect(config.direction).toBe('word');
    expect(config.wordDifficulty).toBe('medium');

    const problems = generateEquationProblems({ ...config, count: 5, seed: 1 });
    expect(problems).toHaveLength(5);
    for (const problem of problems) {
      expect(problem.word.question).toMatch(/och därefter/);
    }
  });

  it('ger tre-personers-textuppgifter för "Svår"', () => {
    const { container, form } = mount();
    const select = container.querySelector<HTMLSelectElement>('#equation-wordDifficulty')!;
    select.value = 'hard';
    select.dispatchEvent(new Event('change'));

    const { config } = validateEquationConfig(form.getState().equation);
    expect(config.direction).toBe('word');
    expect(config.wordDifficulty).toBe('hard');

    const problems = generateEquationProblems({ ...config, count: 5, seed: 1 });
    expect(problems).toHaveLength(5);
    for (const problem of problems) {
      expect(problem.word.answerLine).toMatch(/\d+\/\d+ av pengarna/);
    }
  });
});
