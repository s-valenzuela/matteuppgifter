import { describe, expect, it, vi } from 'vitest';
import { filterEntries, mountGallery, toGalleryEntries } from '../src/ui/gallery';
import { PRESETS } from '../src/ui/presets';

describe('galleriets filter', () => {
  const entries = toGalleryEntries(PRESETS);

  it('visar alla blad utan filter', () => {
    expect(
      filterEntries(entries, { grade: 'all', sheetType: 'all', nationalTestYear: 'all' }),
    ).toHaveLength(PRESETS.length);
  });

  it('filtrerar på årskurs', () => {
    const result = filterEntries(entries, {
      grade: 'F-1',
      sheetType: 'all',
      nationalTestYear: 'all',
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
      nationalTestYear: 'all',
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
      nationalTestYear: 'all',
    });
    expect(result.map((e) => e.preset.id)).toContain('equation-word-hard');
    expect(result.map((e) => e.preset.id)).not.toContain('clock-hour-half');
  });

  it('filtrerar på blad taggade för ett visst års nationella prov', () => {
    const result = filterEntries(entries, {
      grade: 'all',
      sheetType: 'all',
      nationalTestYear: 2019,
    });
    expect(result.length).toBeGreaterThan(0);
    for (const entry of result) {
      expect(entry.preset.nationalTest?.some((t) => t.year === 2019)).toBe(true);
    }
    // ett blad taggat för ett annat år men inte 2019 ska inte vara med
    const only2015 = PRESETS.find(
      (p) =>
        p.nationalTest?.some((t) => t.year === 2015) &&
        !p.nationalTest.some((t) => t.year === 2019),
    );
    if (only2015) {
      expect(result.map((e) => e.preset.id)).not.toContain(only2015.id);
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
    mountGallery(container, PRESETS, { onSelect, onCustom });
    const cards = () => Array.from(container.querySelectorAll<HTMLButtonElement>('.gallery-card'));
    return { container, onSelect, onCustom, cards };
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

  it('visar en NP-pill per taggat år på blad som är taggade som nationella provet', () => {
    const { container } = setup();
    const tagged = PRESETS.find((p) => p.nationalTest && p.nationalTest.length > 0)!;
    const card = Array.from(container.querySelectorAll<HTMLButtonElement>('.gallery-card')).find(
      (c) => c.querySelector('.gallery-card-title')?.textContent === tagged.label,
    )!;
    const pills = card.querySelectorAll('.gallery-card-np-pill');
    expect(pills).toHaveLength(tagged.nationalTest!.length);
    expect(pills[0].textContent).toBe(`NP ${tagged.nationalTest![0].year}`);
  });

  it('visar inga NP-pills på blad som inte är taggade', () => {
    const { container } = setup();
    const untagged = PRESETS.find((p) => !p.nationalTest)!;
    const card = Array.from(container.querySelectorAll<HTMLButtonElement>('.gallery-card')).find(
      (c) => c.querySelector('.gallery-card-title')?.textContent === untagged.label,
    )!;
    expect(card.querySelector('.gallery-card-np')).toBeNull();
  });

  it('filtrerar korten när man väljer ett års nationella prov', () => {
    const { container, cards } = setup();
    const chip = Array.from(
      container.querySelectorAll<HTMLButtonElement>('#np-filter button'),
    ).find((b) => b.textContent === 'NP 2019')!;
    chip.click();

    const expected = PRESETS.filter((p) => p.nationalTest?.some((t) => t.year === 2019)).length;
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
