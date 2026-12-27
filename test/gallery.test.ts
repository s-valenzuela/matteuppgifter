import { describe, expect, it, vi } from 'vitest';
import { filterEntries, mountGallery, toGalleryEntries } from '../src/ui/gallery';
import { PRESETS } from '../src/ui/presets';

describe('galleriets filter', () => {
  const entries = toGalleryEntries(PRESETS);

  it('visar alla blad utan filter', () => {
    expect(
      filterEntries(entries, { grade: 'all', sheetType: 'all', nationalTestGrade: 'all' }),
    ).toHaveLength(PRESETS.length);
  });

  it('filtrerar på årskurs', () => {
    const result = filterEntries(entries, {
      grade: 'F-1',
      sheetType: 'all',
      nationalTestGrade: 'all',
    });
    expect(result.length).toBeGreaterThan(0);
    for (const entry of result) {
      expect(entry.preset.grades).toContain('F-1');
    }
  });

  it('filtrerar på område', () => {
    const result = filterEntries(entries, {
      grade: 'all',
      sheetType: 'clock',
      nationalTestGrade: 'all',
    });
    expect(result.length).toBeGreaterThan(0);
    for (const entry of result) {
      expect(entry.sheetType).toBe('clock');
    }
  });

  it('kombinerar årskurs och område', () => {
    const result = filterEntries(entries, {
      grade: '4-6',
      sheetType: 'equation',
      nationalTestGrade: 'all',
    });
    expect(result.map((e) => e.preset.id)).toContain('equation-word-hard');
    expect(result.map((e) => e.preset.id)).not.toContain('clock-hour-half');
  });

  it('filtrerar på bara blad som tränar nationella provet åk 6', () => {
    const result = filterEntries(entries, {
      grade: 'all',
      sheetType: 'all',
      nationalTestGrade: '6',
    });
    expect(result.length).toBeGreaterThan(0);
    for (const entry of result) {
      expect(entry.preset.nationalTest?.some((t) => t.grade === '6')).toBe(true);
    }
  });

  it('filtrerar på bara blad som tränar nationella provet åk 3', () => {
    const result = filterEntries(entries, {
      grade: 'all',
      sheetType: 'all',
      nationalTestGrade: '3',
    });
    expect(result.length).toBeGreaterThan(0);
    for (const entry of result) {
      expect(entry.preset.nationalTest?.some((t) => t.grade === '3')).toBe(true);
    }
  });

  it('varje blad har årskurs, beskrivning och två exempelrader', () => {
    for (const preset of PRESETS) {
      expect(preset.grades.length).toBeGreaterThan(0);
      expect(preset.description).not.toBe('');
      expect(preset.sample).toHaveLength(2);
    }
  });
});

describe('mountGallery', () => {
  function setup() {
    const container = document.createElement('div');
    const onSelect = vi.fn();
    const onCustom = vi.fn();
    const onExam = vi.fn();
    mountGallery(container, PRESETS, { onSelect, onCustom, onExam });
    const cards = () => Array.from(container.querySelectorAll<HTMLButtonElement>('.gallery-card'));
    return { container, onSelect, onCustom, onExam, cards };
  }

  it('visar "Bygg ett eget blad" först och sedan ett kort per blad', () => {
    const { cards } = setup();
    expect(cards()[0].textContent).toContain('Bygg ett eget blad');
    expect(cards()).toHaveLength(PRESETS.length + 1);
  });

  it('anropar onSelect med bladet man klickar på', () => {
    const { cards, onSelect } = setup();
    cards()[1].click();
    expect(onSelect).toHaveBeenCalledWith(PRESETS[0]);
  });

  it('anropar onCustom för "Bygg ett eget blad"', () => {
    const { cards, onCustom } = setup();
    cards()[0].click();
    expect(onCustom).toHaveBeenCalled();
  });

  it('anropar onExam med rätt årskurs för övningsprovsknapparna', () => {
    const { container, onExam } = setup();
    const grade3 = container.querySelector<HTMLButtonElement>('[data-exam-grade="3"]')!;
    const grade6 = container.querySelector<HTMLButtonElement>('[data-exam-grade="6"]')!;
    grade3.click();
    grade6.click();
    expect(onExam).toHaveBeenCalledWith('3');
    expect(onExam).toHaveBeenCalledWith('6');
  });

  it('visar en NP-badge på blad som är taggade som nationella provet', () => {
    const { container } = setup();
    const tagged = PRESETS.find((p) => p.nationalTest)!;
    const card = Array.from(container.querySelectorAll<HTMLButtonElement>('.gallery-card')).find(
      (c) => c.querySelector('.gallery-card-title')?.textContent === tagged.label,
    )!;
    expect(card.querySelector('.gallery-card-badge')).not.toBeNull();
  });

  it('visar ingen NP-badge på blad som inte är taggade', () => {
    const { container } = setup();
    const untagged = PRESETS.find((p) => !p.nationalTest)!;
    const card = Array.from(container.querySelectorAll<HTMLButtonElement>('.gallery-card')).find(
      (c) => c.querySelector('.gallery-card-title')?.textContent === untagged.label,
    )!;
    expect(card.querySelector('.gallery-card-badge')).toBeNull();
  });

  it('filtrerar korten när man trycker på "Tränar NP åk 6"', () => {
    const { container, cards } = setup();
    const chip = Array.from(
      container.querySelectorAll<HTMLButtonElement>('#np-filter button'),
    ).find((b) => b.textContent === 'Tränar NP åk 6')!;
    chip.click();

    const expected = PRESETS.filter((p) => p.nationalTest?.some((t) => t.grade === '6')).length;
    expect(cards()).toHaveLength(expected + 1);
  });

  it('filtrerar korten när man trycker på "Tränar NP åk 3"', () => {
    const { container, cards } = setup();
    const chip = Array.from(
      container.querySelectorAll<HTMLButtonElement>('#np-filter button'),
    ).find((b) => b.textContent === 'Tränar NP åk 3')!;
    chip.click();

    const expected = PRESETS.filter((p) => p.nationalTest?.some((t) => t.grade === '3')).length;
    expect(cards()).toHaveLength(expected + 1);
  });

  it('filtrerar korten när man trycker på en årskurs', () => {
    const { container, cards } = setup();
    const chip = Array.from(
      container.querySelectorAll<HTMLButtonElement>('#grade-filter button'),
    ).find((b) => b.textContent === 'F–1')!;
    chip.click();

    const expected = PRESETS.filter((p) => p.grades.includes('F-1')).length;
    expect(cards()).toHaveLength(expected + 1);
    const pressed = container.querySelector('#grade-filter [aria-pressed="true"]');
    expect(pressed?.textContent).toBe('F–1');
  });
});
